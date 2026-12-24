// Conjurar magias: escolha do espaço e do alvo, gasto do espaço, concentração, efeito ativo
// e o aviso com o botão de rolar o ataque ou o dano (com o dano no círculo usado).
import { EFEITOS_MAGIA, ehInstantanea, resumoEfeito } from '../efeitos.js';
import { toast, confirmar } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { srdDaMagia } from '../nucleo/catalogo.js';
import { $, esc } from '../nucleo/utilidades.js';
import { get, calc, expressaoDano, companheiroPorUid } from '../nucleo/calculos.js';
import { catEfeito, nomeAlvo, valeParaMim, criarEfeito, encerrarEfeito } from '../combate/efeitos-ativos.js';
import { abrirRolagem } from '../dados-rolagem/rolagem.js';

/** Truques só têm botão de conjurar se exigirem concentração. */
// Truque ganha o ✦ quando tem algo a fazer: concentração, duração para contar ou um ataque para rolar.
export const podeConjurar = (m) => {
  if (!(m?.nome || '').trim()) return false;
  if (Number(m.nivel) > 0) return true;
  const s = srdDaMagia(m);
  return Boolean(s && (s.conc || !ehInstantanea(s.duracao) || ficha.ataques.some((a) => a.origem === `magia:${s.id}`)));
};

/** Abre a escolha de espaço para conjurar a magia i da lista. */
export function abrirConjurar(i) {
  const m = ficha.magia.lista[i];
  if (!m) return;
  const s = srdDaMagia(m);
  const nivel = Number(m.nivel) || 0;
  const durar = s && !ehInstantanea(s.duracao);
  const cat = s && EFEITOS_MAGIA[s.id];
  const pessoal = /pessoal/i.test(s?.alcance || '');
  const outroPadrao = cat?.padrao === 'outro' && !pessoal;
  conjAlvo = { eu: !outroPadrao, comps: new Set(), outro: outroPadrao };
  if (nivel === 0 && (!durar || pessoal)) return conjurar(i, 'livre');
  const chipAlvo = (id, rotulo, ligado) => `<button type="button" class="tag todas" data-acao="cj-alvo" data-alvo="${esc(id)}" aria-pressed="${ligado}">${esc(rotulo)}</button>`;
  const blocoAlvo = !durar ? '' : pessoal ? '<p class="dica cj-alvo-fixo">Alvo: você (alcance pessoal).</p>' : `
    <div class="cj-alvos">
      <b>Em quem?</b>
      <div class="tags">
        ${chipAlvo('eu', 'Você', conjAlvo.eu)}
        ${ficha.companheiros.map((cp) => chipAlvo(cp.uid, cp.nome || 'Companheiro', false)).join('')}
        ${chipAlvo('outro', 'Outra criatura', conjAlvo.outro)}
      </div>
      <input id="cj-outro" placeholder="Quem? (opcional)" autocomplete="off" ${conjAlvo.outro ? '' : 'hidden'}>
      <p class="dica">${cat?.paraConjurador ? 'O dano extra entra nos seus ataques; marque em quem você lançou.' : cat ? 'Os bônus entram na sua ficha e na dos companheiros marcados. Em outra criatura, o app só conta a duração.' : 'O app conta a duração para você acompanhar.'}</p>
    </div>`;
  const opcoes = [];
  for (let n = nivel - 1; nivel > 0 && n < 9; n++) {
    const total = calc.espaco(n);
    if (!total) continue;
    const livres = total - Math.min(ficha.magia.espacos[n].usados, total);
    opcoes.push({ fonte: `e${n}`, rotulo: `Espaço de ${n + 1}º nível`, livres, sobe: n + 1 > nivel });
  }
  const pacto = calc.pacto();
  if (nivel > 0 && pacto.total > 0 && pacto.circulo >= nivel) {
    const livres = pacto.total - Math.min(ficha.magia.pactoUsados, pacto.total);
    opcoes.push({ fonte: 'pacto', rotulo: `Espaço de pacto (${pacto.circulo}º)`, livres, sobe: pacto.circulo > nivel });
  }
  const botoes = opcoes.map((o) => `
    <button type="button" class="cj-opcao" data-acao="conjurar-com" data-i="${i}" data-fonte="${o.fonte}" ${o.livres ? '' : 'disabled'}>
      <b>${o.rotulo}</b><small>${o.livres ? `${o.livres} livre${o.livres > 1 ? 's' : ''}` : 'sem espaços livres'}${o.sobe && o.livres ? ' · nível superior' : ''}</small>
    </button>`).join('');
  $('#cj-titulo').textContent = `Conjurar ${m.nome.trim()}`;
  $('#cj-corpo').innerHTML = `
    <p class="dica">${nivel ? `${nivel}º nível` : 'Truque'}${s?.conc ? ' · <b>Concentração</b>: começa a contar ao conjurar' : ''}${s?.ritual ? ' · Ritual' : ''}</p>
    ${blocoAlvo}
    ${nivel === 0 ? '' : botoes || '<p class="dica">Você não tem espaços deste nível ou maiores.</p>'}
    <button type="button" class="cj-opcao ${nivel === 0 ? '' : 'fantasma'}" data-acao="conjurar-com" data-i="${i}" data-fonte="livre">
      <b>${nivel === 0 ? 'Conjurar' : s?.ritual ? 'Como ritual, sem gastar espaço' : 'Sem gastar espaço'}</b><small>${nivel === 0 ? 'truque, sem espaço' : s?.ritual ? '+10 minutos de conjuração' : 'por um item, talento ou característica'}</small>
    </button>`;
  const dlg = $('#conjurar');
  if (!dlg.open) dlg.showModal();
}

let ouvinte = () => {};
/** fn({ nome, srd, circulo, ataque, expr }) depois de cada magia conjurada (a sessão ao vivo pergunta os alvos). */
export const aoConjurar = (fn) => { ouvinte = fn; };

/** Gasta o espaço escolhido e, se for de concentração, inicia a concentração. */
// Dano extra ao conjurar magias do SRD 5.1 com espaço acima do círculo delas.
// dado: o que soma por passo; cada: quantos círculos por passo; fixo: valor somado por passo; raios: ataques extras.
const DANO_ACIMA = {
  'acid-arrow': { dado: '1d4' }, 'burning-hands': { dado: '1d6' }, 'thunderwave': { dado: '1d8' },
  'magic-missile': { dado: '1d4', fixo: 1 }, 'guiding-bolt': { dado: '1d6' }, 'inflict-wounds': { dado: '1d10' },
  'hellish-rebuke': { dado: '1d10' }, 'sleep': { dado: '2d8' }, 'shatter': { dado: '1d8' },
  'scorching-ray': { raios: 1 }, 'flaming-sphere': { dado: '1d6' }, 'spiritual-weapon': { dado: '1d8', cada: 2 },
  'flame-blade': { dado: '1d6', cada: 2 }, 'heat-metal': { dado: '1d8' }, 'moonbeam': { dado: '1d10' },
  'branding-smite': { dado: '1d6' }, 'fireball': { dado: '1d6' }, 'lightning-bolt': { dado: '1d6' },
  'call-lightning': { dado: '1d10' }, 'vampiric-touch': { dado: '1d6' }, 'blight': { dado: '1d8' },
  'ice-storm': { dado: '1d8' }, 'wall-of-fire': { dado: '1d8' }, 'phantasmal-killer': { dado: '1d10' },
  'cone-of-cold': { dado: '1d8' }, 'flame-strike': { dado: '1d6' }, 'cloudkill': { dado: '1d8' },
  'insect-plague': { dado: '1d10' }, 'freezing-sphere': { dado: '1d6' }, 'circle-of-death': { dado: '2d6' },
  'disintegrate': { dado: '3d6' }, 'wall-of-ice': { dado: '2d6' }, 'wall-of-thorns': { dado: '1d8' },
  'delayed-blast-fireball': { dado: '1d6' },
};

/** Texto do dano de um ataque de magia conjurada num círculo acima do dela, ou null se não muda. */
export function danoNoCirculo(at, s, circulo) {
  const sobe = DANO_ACIMA[s?.id] || s?.sobe;
  const base = Number(s?.nivel) || 0;
  if (!sobe || !base || !at || circulo <= base) return null;
  const passos = Math.floor((circulo - base) / (sobe.cada || 1));
  if (passos < 1) return null;
  let texto = String(get('dano', at.uid));
  if (sobe.raios) {
    const m = texto.match(/^(\d+)×\s*/);
    return `${(m ? Number(m[1]) : 1) + passos * sobe.raios}× ${m ? texto.slice(m[0].length) : texto}`;
  }
  const [, q, f] = sobe.dado.match(/^(\d+)d(\d+)$/);
  const extra = Number(q) * passos;
  let feito = false;
  texto = texto.replace(/(\d*)d(\d+)/, (todo, qq, ff) => {
    feito = true;
    return ff === f ? `${(Number(qq) || 1) + extra}d${ff}` : `${todo}+${extra}d${f}`;
  });
  if (!feito) texto = `${extra}d${f} ${texto}`;
  if (sobe.fixo) texto = texto.replace(/\d+d\d+(?:\s*[+\-−]\s*\d+(?!d))*/, (t) => `${t}+${sobe.fixo * passos}`);
  return texto;
}

export async function conjurar(i, fonte) {
  const m = ficha.magia.lista[i];
  if (!m) return;
  // Na Forma Selvagem o druida só conjura a partir do nível 18 (Conjuração Bestial).
  if (ficha.forma && !ficha.classes.some((c) => c.classe === 'druida' && Number(c.nivel) >= 18)
    && !(await confirmar({ titulo: 'Você está em outra forma', texto: 'Na Forma Selvagem não se conjura magias. Conjurar mesmo assim?', botao: 'Conjurar', perigo: false }))) return;
  const s = srdDaMagia(m);
  const nome = m.nome.trim();
  let espaco = '';
  let nivelUsado = Number(m.nivel) || 0;
  if (fonte === 'pacto') {
    const pacto = calc.pacto();
    const usados = Math.min(ficha.magia.pactoUsados, pacto.total);
    if (usados >= pacto.total) return toast('Sem espaços de pacto livres', 'aviso');
    ficha.magia.pactoUsados = usados + 1;
    nivelUsado = pacto.circulo;
    espaco = ` com espaço de pacto (${pacto.circulo}º)`;
  } else if (fonte.startsWith('e')) {
    const n = Number(fonte.slice(1));
    const e = ficha.magia.espacos[n];
    const total = calc.espaco(n);
    const usados = Math.min(e.usados, total);
    if (usados >= total) return toast(`Sem espaços de ${n + 1}º livres`, 'aviso');
    e.usados = usados + 1;
    nivelUsado = n + 1;
    espaco = ` com espaço de ${n + 1}º`;
  }
  let extra = '';
  if (s?.conc) {
    const antes = ficha.concentracao.trim();
    for (const ef of ficha.efeitos.filter((e) => e.conc && e.proprio && e.nome.toLowerCase() !== nome.toLowerCase())) encerrarEfeito(ef, { manterConc: true });
    ficha.concentracao = nome;
    ficha.concRodada = 1;
    extra = antes && antes.toLowerCase() !== nome.toLowerCase()
      ? ` ${antes} encerrada; concentração agora em ${nome}.`
      : ' Concentração iniciada.';
  }
  if (s && !ehInstantanea(s.duracao)) {
    const pessoal = /pessoal/i.test(s.alcance || '');
    const sel = conjAlvo || { eu: true, comps: new Set(), outro: false };
    const alvos = [];
    if (pessoal || sel.eu) alvos.push({ tipo: 'eu' });
    if (!pessoal) {
      for (const uid of sel.comps) if (companheiroPorUid(uid)) alvos.push({ tipo: 'comp', uid });
      if (sel.outro || !alvos.length) alvos.push({ tipo: 'outro', nome: ($('#cj-outro')?.value || '').trim() });
    }
    const ef = criarEfeito({ nome, srd: s.id, alvos, nivel: nivelUsado, conc: s.conc, proprio: true, duracao: s.duracao });
    const partes = resumoEfeito(catEfeito(ef), ef.aplicado.pvMax);
    const aplica = valeParaMim(ef) || alvos.some((a) => a.tipo === 'comp');
    extra += ` Em ${alvos.map(nomeAlvo).join(', ')}${partes.length && aplica ? `: ${partes.join(', ')}` : ''}.`;
    if (ef.aplicado.temp) extra += ` +${ef.aplicado.temp} PV temporários.`;
  }
  conjAlvo = null;
  $('#conjurar')?.open && $('#conjurar').close();
  $('#info-magia')?.open && $('#info-magia').close();
  salvarAgora(ficha);
  desenhar();
  const at = s && ficha.ataques.find((a) => a.origem === `magia:${s.id}`);
  const acima = at && danoNoCirculo(at, s, nivelUsado);
  const noCirculo = acima ? ` (${nivelUsado}º círculo)` : '';
  if (acima) extra += ` Dano no ${nivelUsado}º círculo: ${acima}.`;
  const rolar = at && { texto: at.modo === 'resist' || at.modo === 'auto' ? 'Rolar dano' : 'Rolar ataque', aoClicar: () => (at.modo === 'resist' || at.modo === 'auto'
    ? abrirRolagem({ tipo: 'dano', titulo: `Dano: ${at.nome}${noCirculo}`, uid: at.uid, ...(acima ? { expr: acima } : {}) })
    : abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: `Ataque: ${at.nome}${noCirculo}`, bonus: get('acerto', at.uid), uid: at.uid, vezes: acima ? Number(acima.match(/^(\d+)×/)?.[1] || 1) : expressaoDano(at).vezes, ...(acima ? { danoExpr: acima, danoTitulo: `Dano: ${at.nome}${noCirculo}` } : {}) })) };
  toast(`${nome} conjurada${espaco}.${extra}`, 'sucesso', rolar ? { acao: rolar, duracao: 9000 } : undefined);
  ouvinte({ nome, srd: s, circulo: nivelUsado, ataque: at, expr: acima || '' });
}

let conjAlvo = null; // alvos marcados no diálogo de conjurar: { eu, comps: Set, outro }

// ---------- ações ----------

registrar('conjurar', (alvo) => abrirConjurar(Number(alvo.dataset.i)));
registrar('conjurar-com', (alvo) => conjurar(Number(alvo.dataset.i), alvo.dataset.fonte));
registrar('cj-alvo', (alvo) => {
  if (!conjAlvo) return;
  const a = alvo.dataset.alvo;
  if (a === 'eu') conjAlvo.eu = !conjAlvo.eu;
  else if (a === 'outro') conjAlvo.outro = !conjAlvo.outro;
  else if (conjAlvo.comps.has(a)) conjAlvo.comps.delete(a); else conjAlvo.comps.add(a);
  const ligado = a === 'eu' ? conjAlvo.eu : a === 'outro' ? conjAlvo.outro : conjAlvo.comps.has(a);
  alvo.setAttribute('aria-pressed', String(ligado));
  if (a === 'outro') { $('#cj-outro').hidden = !ligado; if (ligado) $('#cj-outro').focus(); }
});
