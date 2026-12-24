// O que os efeitos ativos somam nas rolagens: dados extras, vantagem e bônus que valem uma vez.
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { get, valeNoAtaque, ehNumero, ehDeMagia, UM_RAIO } from '../nucleo/calculos.js';
import { rolarExpressao } from '../dados-rolagem/sorteio.js';
import { catEfeito, efeitosDe, encerrarEfeito } from './efeitos-ativos.js';

export const sinalExpr = (e) => (String(e).trim().startsWith('-') ? `−${String(e).trim().slice(1)}` : `+${String(e).trim()}`);

/** Dados e bônus que os efeitos somam nesta rolagem. */
export function extrasDaRolagem(r) {
  if (r.tipo === 'livre') return [];
  if (r.tipo === 'dano' && !r.uid && !r.expr) return [];
  const um = r.tipo === 'dano' ? UM_RAIO.exec(String(r.expr ?? (r.uid ? get('dano', r.uid) : ''))) : null;
  const doRaio = um ? [{ uid: 'um-raio', nome: 'em um raio', expr: um[1], soPrimeiro: true }] : [];
  const campo = r.tipo === 'dano' ? 'dano' : r.tipo === 'morte' ? 'resist' : r.categoria; // teste contra a morte é resistência
  if (!campo) return [];
  return [...doRaio, ...efeitosDe(r.compUid).flatMap((ef) => {
    const cat = catEfeito(ef);
    if ((campo === 'ataque' || campo === 'dano') && !valeNoAtaque(ef, r.uid)) return [];
    if (ef.item && ehNumero(cat?.[campo]) && r.tipo !== 'morte' && (campo === 'resist' || r.uid)) return []; // já está no número
    if (r.daForma && ef.item && (campo === 'ataque' || campo === 'dano')) return []; // a fera não usa a arma do druida
    if (r.tipo === 'morte' && cat?.umaVez) return []; // o resultado já foi marcado: não daria para ligar depois
    if (campo === 'dano' && cat?.soArma && ehDeMagia(r.uid)) return []; // Marca do Caçador, Favor Divino
    return cat?.[campo] ? [{ uid: ef.uid, nome: ef.nome, expr: cat[campo], umaVez: Boolean(cat.umaVez) }] : [];
  })];
}

/** Vantagem que algum efeito dá nesta rolagem. */
export function vantagemPorEfeito(r) {
  if (r.tipo === 'morte' && ficha.racaId === 'renascido') return { texto: 'Natureza Imortal: vantagem.' };
  for (const ef of efeitosDe(r.compUid)) {
    const v = catEfeito(ef)?.vant;
    if (!v) continue;
    const ok = (r.categoria === 'ataque' && v.ataque) || (r.categoria === 'teste' && v.teste)
      || (r.categoria === 'resist' && (v.resist === 'todas' || (Array.isArray(v.resist) && v.resist.includes(r.atr))));
    if (ok) return { uid: ef.uid, texto: `${ef.nome}: vantagem.` };
  }
  return null;
}

/** Rola os extras ligados. Devolve o total e o texto para a linha da rolagem. */
export function rolarExtras(r, critico, digitados = null, vez = 0) {
  let total = 0;
  let texto = '';
  for (const x of r.extras || []) {
    if (r.extrasOff?.has(x.uid) || (x.soPrimeiro && vez > 0)) continue;
    const neg = String(x.expr).trim().startsWith('-');
    const rolar = () => rolarExpressao(String(x.expr).trim().replace(/^-/, ''), critico, false, digitados?.grupo(` (${x.nome})`));
    const res = digitados || !r.guardados ? rolar() : (r.guardados[`${x.uid}:${vez}`] ??= rolar());
    total += neg ? -res.total : res.total;
    texto += ` ${neg ? '−' : '+'} ${res.detalhe} (${x.nome})`;
  }
  return { total, texto };
}

/** Orientação, Resistência e Ataque Certeiro valem uma vez: acabam depois da rolagem. */
export function consumirUmaVez(r) {
  r.consumidos ||= new Set();
  const usados = (r.extras || []).filter((x) => x.umaVez && !r.extrasOff.has(x.uid)).map((x) => x.uid);
  if (r.vantEf && r.modo === 'van' && catEfeito(ficha.efeitos.find((e) => e.uid === r.vantEf))?.umaVez) usados.push(r.vantEf);
  const novos = [...new Set(usados)].filter((u) => !r.consumidos.has(u));
  if (!novos.length) return;
  novos.forEach((u) => r.consumidos.add(u));
  const fim = novos.map((u) => ficha.efeitos.find((e) => e.uid === u)).filter(Boolean).map((ef) => encerrarEfeito(ef));
  salvarAgora(ficha);
  desenhar();
  if (fim.length) toast(fim.join(' '), 'info', { essencial: true });
}
