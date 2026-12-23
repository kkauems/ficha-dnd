// O que os efeitos ativos somam nas rolagens: dados extras, vantagem e bônus que valem uma vez.
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { valeNoAtaque, ehNumero, ehDeMagia } from '../nucleo/calculos.js';
import { rolarExpressao } from '../dados-rolagem/sorteio.js';
import { catEfeito, efeitosDe, encerrarEfeito } from './efeitos-ativos.js';

export const sinalExpr = (e) => (String(e).trim().startsWith('-') ? `−${String(e).trim().slice(1)}` : `+${String(e).trim()}`);

/** Dados e bônus que os efeitos somam nesta rolagem. */
export function extrasDaRolagem(r) {
  if (r.tipo === 'livre' || r.tipo === 'morte') return [];
  if (r.tipo === 'dano' && !r.uid && !r.expr) return [];
  const campo = r.tipo === 'dano' ? 'dano' : r.categoria;
  if (!campo) return [];
  return efeitosDe(r.compUid).flatMap((ef) => {
    const cat = catEfeito(ef);
    if ((campo === 'ataque' || campo === 'dano') && !valeNoAtaque(ef, r.uid)) return [];
    if (ef.item && ehNumero(cat?.[campo]) && (campo === 'resist' || r.uid)) return []; // já está no número
    if (campo === 'dano' && cat?.soArma && ehDeMagia(r.uid)) return []; // Marca do Caçador, Favor Divino
    return cat?.[campo] ? [{ uid: ef.uid, nome: ef.nome, expr: cat[campo], umaVez: Boolean(cat.umaVez) }] : [];
  });
}

/** Vantagem que algum efeito dá nesta rolagem. */
export function vantagemPorEfeito(r) {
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
    if (r.extrasOff?.has(x.uid)) continue;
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
  if (r.consumido) return;
  const usados = (r.extras || []).filter((x) => x.umaVez && !r.extrasOff.has(x.uid)).map((x) => x.uid);
  if (r.vantEf && r.modo === 'van' && catEfeito(ficha.efeitos.find((e) => e.uid === r.vantEf))?.umaVez) usados.push(r.vantEf);
  if (!usados.length) return;
  r.consumido = true;
  const fim = [...new Set(usados)].map((u) => ficha.efeitos.find((e) => e.uid === u)).filter(Boolean).map((ef) => encerrarEfeito(ef));
  salvarAgora(ficha);
  desenhar();
  if (fim.length) toast(fim.join(' '), 'info', { essencial: true });
}
