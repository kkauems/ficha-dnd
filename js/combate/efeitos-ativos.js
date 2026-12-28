// Efeitos ativos (magias conjuradas, bônus recebidos e itens): criar, encerrar, passar o tempo,
// e o que eles mudam na CA e no deslocamento.
import { modificador, novoUid } from '../regras.js';
import { EFEITOS_MAGIA, rodadasDe, tempoRestante, resumoEfeito, caComEfeitos, deslocComEfeitos } from '../efeitos.js';
import { toast } from '../interface.js';
import { ic } from '../icones.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { magiaPorId } from '../nucleo/catalogo.js';
import { urlSegura } from '../nucleo/ids.js';
import { get, efeitosItens, defesaAtiva, companheiroPorUid } from '../nucleo/calculos.js';
import { comDado } from '../dados-rolagem/manual.js';
import { ajustarQueda, estadoVida } from './vida.js';

/** O que o efeito faz: do item, da magia do catálogo e/ou do que foi digitado ao receber. */
export const catEfeito = (ef) => ef?.cat || (ef?.custom ? { ...(EFEITOS_MAGIA[ef.srd] || {}), ...ef.custom } : EFEITOS_MAGIA[ef?.srd] || null);

export const nomeAlvo = (a) => (a.tipo === 'eu' ? 'você' : a.tipo === 'comp' ? (companheiroPorUid(a.uid)?.nome || 'companheiro') : (a.nome || 'outra criatura'));
/** O efeito vale para você: você é alvo, ou o bônus é de quem conjurou (Bruxaria, Marca do Caçador). */
export const valeParaMim = (ef) => ef.alvos.some((a) => a.tipo === 'eu') || (ef.proprio && Boolean(catEfeito(ef)?.paraConjurador));
const valeParaComp = (ef, uid) => ef.alvos.some((a) => a.tipo === 'comp' && a.uid === uid);
// A mesma magia não soma consigo (a própria e a recebida valem uma vez).
const semRepetidos = (lista) => lista.filter((ef, i) => lista.findIndex((x) => (x.srd || x.nome.toLowerCase()) === (ef.srd || ef.nome.toLowerCase())) === i);
export const efeitosDe = (compUid) => [
  ...semRepetidos((ficha.efeitos || []).filter((ef) => (compUid ? valeParaComp(ef, compUid) : valeParaMim(ef)))),
  ...(compUid ? [] : efeitosItens()),
];
/** Efeitos no corpo do alvo (CA, deslocamento): só quem foi alvo de verdade. */
const catsCorpo = (compUid) => [
  ...semRepetidos((ficha.efeitos || []).filter((ef) => (compUid ? valeParaComp(ef, compUid) : ef.alvos.some((a) => a.tipo === 'eu')))),
  ...(compUid ? [] : efeitosItens()),
].map(catEfeito).filter(Boolean);

/** CA escolhida agora: a base (campo CA) ou uma alternativa, como "Com escudo". */
export function caBase() {
  const alt = (ficha.caAlt || []).find((x) => x.uid === ficha.caAtiva);
  return alt ? Number(alt.valor) || 0 : Number(ficha.ca) || 0;
}

/** Botões para trocar de CA com um toque. */
export function chipsCA() {
  if (!ficha.caAlt?.length) return '';
  const ativa = (ficha.caAlt || []).some((x) => x.uid === ficha.caAtiva) ? ficha.caAtiva : '';
  const chip = (uid, nome, v) => `<button type="button" class="tag todas" data-acao="ca-alt" data-uid="${uid}" aria-pressed="${ativa === uid}">${esc(nome)} <b>${esc(v)}</b></button>`;
  return `<div class="tags ca-alt" role="group" aria-label="Escolher a CA">${chip('', 'Base', ficha.ca)}${ficha.caAlt.map((x) => chip(x.uid, x.nome || 'Alternativa', x.valor)).join('')}</div>`;
}

// Condições e exaustão que mexem no deslocamento do personagem.
const PARADO = ['agarrado', 'contido', 'paralisado', 'atordoado', 'inconsciente', 'petrificado'];
function catsEstado() {
  if (ficha.exaustao >= 5 || ficha.condicoes.some((c) => PARADO.includes(c))) return [{ deslocX: 0 }];
  return ficha.exaustao >= 2 ? [{ deslocX: 0.5 }] : [];
}

export function caEfetiva(compUid) {
  const cp = compUid && companheiroPorUid(compUid);
  const fera = !cp && ficha.forma; // na Forma Selvagem valem a CA e o deslocamento da fera
  if (cp || fera) return caComEfeitos((cp || fera).ca, catsCorpo(compUid), modificador(Number((cp || fera).atr.des) || 10));
  return caComEfeitos(caBase() + (defesaAtiva() ? 1 : 0), catsCorpo(compUid), get('mod', 'des'));
}
export function deslocEfetivo(compUid) {
  const cp = compUid && companheiroPorUid(compUid);
  return deslocComEfeitos(cp ? cp.desloc : ficha.forma?.desloc || ficha.deslocamento, [...catsCorpo(compUid), ...(cp ? [] : catsEstado())]);
}

const mesmaMagia = (ef) => (ficha.efeitos || []).filter((e) => e !== ef && (e.srd || e.nome.toLowerCase()) === (ef.srd || ef.nome.toLowerCase()));

/** Cria o efeito e aplica o que muda a ficha na hora (PV máximo, PV temporários, condição). */
export function criarEfeito({ nome, srd = '', alvos, nivel = 0, conc = false, proprio = true, duracao = '', rodadas = null, custom = null }) {
  ficha.efeitos ||= [];
  for (const velho of ficha.efeitos.filter((e) => e.proprio === proprio && e.nome.toLowerCase() === nome.toLowerCase())) encerrarEfeito(velho, { manterConc: true });
  const cat = catEfeito({ srd, custom });
  const total = rodadas ?? rodadasDe(duracao);
  const ef = { uid: novoUid(), nome, srd, alvos, nivel, conc: Boolean(conc), proprio, total, restam: total, aplicado: { pvMax: 0, comp: {}, cond: '', temp: 0 } };
  if (custom) ef.custom = custom;
  const euAlvo = alvos.some((a) => a.tipo === 'eu');
  if (cat?.pvMax) {
    const n = cat.pvMax(nivel);
    if (euAlvo) {
      const ja = mesmaMagia(ef).reduce((t, e) => t + (e.aplicado?.pvMax || 0), 0);
      const soma = Math.max(0, n - ja);
      const antes = Number(ficha.pv.atual) || 0;
      const morto = estadoVida() === 'morto';
      ficha.pv.max += soma;
      if (!morto && soma) { ficha.pv.atual += soma; ajustarQueda(antes); } // a 0 PV, o bônus acorda
      ef.aplicado.pvMax = soma;
    }
    for (const a of alvos) {
      const cp = a.tipo === 'comp' && companheiroPorUid(a.uid);
      if (cp) { cp.pvMax += n; cp.pv += n; ef.aplicado.comp[cp.uid] = n; }
    }
  }
  if (cat?.pvTemp && euAlvo) {
    const expr = String(typeof cat.pvTemp === 'function' ? cat.pvTemp(nivel) : Number(cat.pvTemp) || 0);
    let agora = true;
    comDado(`PV temporários: ${nome}`, expr, (t) => {
      if (t > (Number(ficha.pv.temp) || 0)) ficha.pv.temp = t;
      ef.aplicado.temp = t;
      if (!agora) { salvarAgora(ficha); desenhar(); } // digitado depois: quem conjurou já salvou
    });
    agora = false;
  }
  if (cat?.cond && euAlvo && !ficha.condicoes.includes(cat.cond)) {
    ficha.condicoes.push(cat.cond);
    ef.aplicado.cond = cat.cond;
  }
  ficha.efeitos.push(ef);
  return ef;
}

/** Tira o efeito, desfaz o que ele mudou e devolve o aviso. */
export function encerrarEfeito(ef, { manterConc = false } = {}) {
  const i = ficha.efeitos.indexOf(ef);
  if (i < 0) return '';
  ficha.efeitos.splice(i, 1);
  const ap = ef.aplicado || {};
  const outras = mesmaMagia(ef).filter((e) => e.alvos.some((a) => a.tipo === 'eu'));
  const total = (ap.pvMax || 0) + outras.reduce((t, e) => t + (e.aplicado?.pvMax || 0), 0);
  if (total) {
    // Se a mesma magia continua em outro efeito, o maior dos que sobram segue valendo.
    const fica = Math.min(total, Math.max(0, ...outras.map((e) => catEfeito(e)?.pvMax?.(e.nivel) || 0)));
    outras.forEach((e, k) => { e.aplicado = { ...e.aplicado, pvMax: k ? 0 : fica }; });
    ficha.pv.max = Math.max(1, ficha.pv.max - (total - fica));
    ficha.pv.atual = Math.min(ficha.pv.atual, ficha.pv.max);
  }
  for (const [uid, n] of Object.entries(ap.comp || {})) {
    const cp = companheiroPorUid(uid);
    if (cp) { cp.pvMax = Math.max(1, cp.pvMax - n); cp.pv = Math.min(cp.pv, cp.pvMax); }
  }
  if (ap.cond && !ficha.efeitos.some((e) => e.aplicado?.cond === ap.cond)) {
    ficha.condicoes = ficha.condicoes.filter((c) => c !== ap.cond);
  }
  if (!manterConc && ef.conc && ef.proprio && ficha.concentracao.trim().toLowerCase() === ef.nome.toLowerCase()) {
    ficha.concentracao = '';
  }
  const cat = catEfeito(ef);
  const sentido = valeParaMim(ef) || ef.alvos.some((a) => a.tipo === 'comp');
  return `${ef.nome} terminou.${cat?.aoAcabar && sentido ? ` ${cat.aoAcabar}` : ''}`;
}

/** Concentração mudou ou acabou: os efeitos que dependiam dela terminam. */
export function sincronizarEfeitos() {
  ficha.efeitos ||= [];
  const conc = ficha.concentracao.trim().toLowerCase();
  const fim = ficha.efeitos.filter((ef) => ef.conc && ef.proprio && ef.nome.toLowerCase() !== conc).map((ef) => encerrarEfeito(ef));
  if (fim.length) {
    salvarAgora(ficha);
    toast(fim.join(' '), 'info', { duracao: 7000, essencial: true });
  }
}

/** Passa (ou volta) rodadas: 10 = 1 minuto, 600 = 1 hora. Devolve os avisos do que terminou. */
export function avancarTempo(rodadas) {
  const fim = [];
  for (const ef of [...(ficha.efeitos || [])]) {
    if (!ef.total) continue;
    ef.restam = Math.min(ef.total, ef.restam - rodadas);
    if (ef.restam <= 0) fim.push(encerrarEfeito(ef));
  }
  return fim;
}

/** O que a pessoa escreveu ao receber o bônus, o link que guardou e a descrição da magia. */
function escritoNoEfeito(ef) {
  const { texto = '', link = '' } = ef.custom || {};
  const url = urlSegura(link);
  const acoes = [
    !ef.proprio && magiaPorId.has(ef.srd) ? `<button type="button" class="link" data-acao="info-srd" data-id="${esc(ef.srd)}">Ver descrição</button>` : '',
    url ? `<a class="link" href="${esc(url)}" target="_blank" rel="noopener">Abrir link ↗</a>` : '',
  ].join('');
  return `${texto ? `<p class="leitura ef-texto" data-sem-traducao>${esc(texto)}</p>` : ''}${acoes ? `<div class="ef-links">${acoes}</div>` : ''}`;
}

/** O bônus veio de outro jogador e está em você: ganha destaque na Mesa, como a concentração. */
const recebidoEmMim = (ef) => !ef.proprio && ef.alvos.some((a) => a.tipo === 'eu');
const encurtar = (t, max = 60) => (t.length > max ? `${t.slice(0, max).trimEnd()}…` : t);

/** Etiquetas dos bônus recebidos, junto da concentração e das condições: nome, o que muda (ou o texto escrito) e X. */
export function etiquetasRecebidas() {
  return (ficha.efeitos || []).filter(recebidoEmMim).map((ef) => {
    const cat = catEfeito(ef);
    const partes = resumoEfeito(cat, ef.aplicado?.pvMax || 0).join(', ');
    const texto = partes ? '' : (ef.custom?.texto || '').replace(/\s+/g, ' ');
    const apoio = texto ? `<small data-sem-traducao>${esc(encurtar(texto))}</small>` : partes || cat?.nota ? `<small>${esc(partes || cat.nota)}</small>` : '';
    return `<span class="tag todas com-x mesa-recebido"><span>Bônus: <b>${esc(ef.nome)}</b> ${apoio}</span><button type="button" data-acao="encerrar-efeito" data-uid="${ef.uid}" aria-label="Encerrar ${esc(ef.nome)}">${ic('fechar')}</button></span>`;
  }).join('');
}

export function cartaoEfeitos(mesa = false) {
  const efs = ficha.efeitos || [];
  const linhas = efs.map((ef) => {
    const cat = catEfeito(ef);
    const partes = resumoEfeito(cat, ef.aplicado?.pvMax || 0);
    const aplica = valeParaMim(ef) || ef.alvos.some((a) => a.tipo === 'comp');
    const soOutro = !aplica;
    return `
      <li class="efeito${recebidoEmMim(ef) ? ' recebido' : ''}">
        <div class="ef-topo">
          <b>${esc(ef.nome)}</b>${ef.conc ? '<span class="selo destaque" title="Concentração">C</span>' : ''}
          <span class="ef-tempo">${esc(tempoRestante(ef.restam))}</span>
          <button type="button" class="icone" data-acao="encerrar-efeito" data-uid="${ef.uid}" aria-label="Encerrar ${esc(ef.nome)}">${ic('fechar')}</button>
        </div>
        <small class="ef-alvos">${ef.proprio ? 'Em' : 'Recebido, em'} ${esc(ef.alvos.map(nomeAlvo).join(', '))}${soOutro ? ' · só a duração' : ''}</small>
        ${partes.length && aplica ? `<div class="ef-partes">${partes.map((x) => `<span class="selo">${esc(x)}</span>`).join('')}</div>` : ''}
        ${cat?.nota && aplica ? `<p class="dica">${esc(cat.nota)}</p>` : ''}
        ${escritoNoEfeito(ef)}
      </li>`;
  }).join('');
  const itensAtivos = efeitosItens();
  return `
    <section class="cartao efeitos-cartao">
      <h2>Efeitos ativos ${efs.some((e) => e.total) ? '<button class="link" data-acao="conc-rodada" data-d="1">Passar rodada</button>' : ''}</h2>
      ${linhas ? `<ul class="lista-efeitos">${linhas}</ul>` : '<p class="dica">Nenhum efeito agora.</p>'}
      ${itensAtivos.length ? `<p class="dica ef-itens">De itens: ${itensAtivos.map((ef) => `<b>${esc(ef.nome)}</b> (${esc(resumoEfeito(ef.cat).join(', '))})`).join(' · ')}</p>` : ''}
      <button type="button" class="botao largo" data-acao="abrir-bonus">+ Receber bônus de outro jogador</button>
    </section>`;
}

// ---------- ações ----------

registrar('ca-alt', (alvo) => {
  ficha.caAtiva = alvo.dataset.uid;
  const alt = ficha.caAlt.find((x) => x.uid === ficha.caAtiva);
  toast(`CA ${alt ? `${alt.nome || 'alternativa'} (${alt.valor})` : `base (${ficha.ca})`}${caEfetiva() !== caBase() ? `, ${caEfetiva()} com efeitos` : ''}`, 'info');
  salvarAgora(ficha);
  desenhar();
});

registrar('encerrar-efeito', (alvo) => {
  const ef = ficha.efeitos.find((x) => x.uid === alvo.dataset.uid);
  if (!ef) return;
  const msg = encerrarEfeito(ef);
  salvarAgora(ficha);
  desenhar();
  toast(msg, 'info', { duracao: 6000, essencial: true });
});
