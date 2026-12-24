// O que o mestre faz entra direto na ficha do jogador: dano, cura, PV temporários, condição, entrega e o
// desfazer. Também o descanso que ele pede. Cada um fica anotado em `ficha.doMestre`, junto da própria ficha: o mesmo pedido nunca entra
// duas vezes, nem depois de sair da sessão e voltar, e o mestre pode desfazer.
import { CONDICOES } from '../regras.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { mudarPV, ajustarQueda, pvMaxEfetivo, INCAPACITAM } from '../combate/vida.js';
import { aplicarDescansoLongo, semDescansoLongo } from '../combate/descansos.js';
import { foto, mudancas, voltar } from '../combate/descanso-volta.js';
import { receberEntrega } from './entregas.js';
import { fraseDoPedido } from './pedidos.js';

const GUARDADOS = 60;
const num = (v) => Number(v) || 0;
export const registros = () => ficha.doMestre || [];
export const jaEntrou = (id) => registros().some((r) => r.id === id);

function anotar(r) {
  ficha.doMestre = [r, ...registros().filter((x) => x.id !== r.id)].slice(0, GUARDADOS);
  salvarAgora(ficha);
  desenhar();
}

function mudarCondicao(id, ligada) {
  const tem = ficha.condicoes.includes(id);
  if (tem === ligada) return false;
  ficha.condicoes = ligada ? [...ficha.condicoes, id] : ficha.condicoes.filter((c) => c !== id);
  return true;
}

function desfazer(ref) {
  const r = registros().find((x) => x.id === ref);
  // Ainda não tinha chegado: fica anotado para nunca entrar.
  if (!r) return { id: ref, desfeito: true, frase: '' };
  if (r.desfeito) return null;
  if (r.tipo === 'cond') {
    if (r.mudou) mudarCondicao(r.cond, !r.on);
    if (r.conc && !ficha.concentracao) ficha.concentracao = r.conc;
    if (r.forma && !ficha.forma) ficha.forma = { ...r.forma };
  }
  else if (r.tipo === 'desc') voltar(ficha, r.volta);
  else if (r.tipo === 'item') {
    for (const [m, v] of Object.entries(r.moedas || {})) ficha.moedas[m] = Math.max(0, num(ficha.moedas[m]) - v);
    ficha.inventario = ficha.inventario.filter((x) => !r.itens.includes(x.uid));
  } else {
    const antes = num(ficha.pv.atual);
    ficha.pv.atual = Math.max(0, Math.min(Math.max(pvMaxEfetivo(), antes), antes - r.pv));
    ficha.pv.temp = Math.max(0, num(ficha.pv.temp) - r.temp);
    desfazerNaForma(r);
    ajustarQueda(antes);
    if (num(ficha.pv.atual) <= 0 && r.morte) ficha.morte = { ...r.morte };
    if (r.pv < 0) for (const c of r.postas) mudarCondicao(c, false);
    if (r.conc && !ficha.concentracao) ficha.concentracao = r.conc;
  }
  r.desfeito = true;
  toast(`O mestre desfez: ${r.frase}`, 'info', { duracao: 6000, essencial: true });
  return r;
}

/** Devolve só o que este pedido mudou na fera: o que veio depois dele continua valendo. */
function desfazerNaForma(r) {
  if (!r.forma) return;
  if (r.caiuForma) { if (!ficha.forma && ficha.pv.atual > 0) ficha.forma = { ...r.forma }; return; }
  const f = ficha.forma;
  if (f?.id === r.forma.id && r.naForma) f.pv = Math.max(1, Math.min(f.pvMax, f.pv - r.naForma));
}

/** Anota o descanso que o mestre pediu, já feito: `antes` é a foto() tirada antes dele. */
export function anotarDescanso(p, antes, v = '') {
  anotar({ id: p.id, tipo: 'desc', frase: fraseDoPedido(p), em: Date.now(), v, volta: mudancas(ficha, antes) });
}

/** O jogador desfaz o próprio descanso pedido pelo mestre; o pedido não volta a entrar. */
export function desfazerDescanso(id) {
  const r = registros().find((x) => x.id === id);
  if (!r || r.desfeito) return false;
  voltar(ficha, r.volta);
  r.desfeito = true;
  anotar(r);
  return true;
}

/** Aplica um pedido que não espera a pessoa. Devolve o que responder ao mestre: { f: 'sim' | 'nao', v }. */
export function entrarNaFicha(p) {
  if (jaEntrou(p.id)) return { f: 'sim', v: registros().find((r) => r.id === p.id).v || '' };
  if (p.tipo === 'desfaz') {
    const r = desfazer(p.ref);
    if (r) anotar(r);
    anotar({ id: p.id, frase: '' });
    return { f: 'sim', v: '' };
  }
  const base = { id: p.id, tipo: p.tipo, frase: fraseDoPedido(p), em: Date.now() };
  if (p.tipo === 'cond') {
    const mudou = mudarCondicao(p.cond, p.on);
    // Condição que incapacita encerra a concentração; inconsciente também encerra a Forma Selvagem.
    let conc = '';
    let forma = null;
    if (mudou && p.on && INCAPACITAM.includes(p.cond) && ficha.concentracao) { conc = ficha.concentracao; ficha.concentracao = ''; }
    if (mudou && p.on && p.cond === 'inconsciente' && ficha.forma) { forma = { ...ficha.forma }; ficha.forma = null; }
    anotar({ ...base, cond: p.cond, on: p.on, mudou, conc, forma });
    const nome = CONDICOES.find((c) => c.id === p.cond)?.nome || p.cond;
    toast(p.on ? `O mestre pôs: ${nome}` : `O mestre tirou: ${nome}`, 'aviso', { duracao: 6000, essencial: true });
    return { f: 'sim', v: '' };
  }
  if (p.tipo === 'desc') { // só o longo chega aqui: o curto a pessoa faz
    const motivo = semDescansoLongo();
    if (motivo) {
      toast(motivo, 'aviso', { duracao: 6000, essencial: true });
      return { f: 'nao', v: '' };
    }
    const antes = foto(ficha);
    aplicarDescansoLongo();
    anotarDescanso(p, antes);
    return { f: 'sim', v: '' };
  }
  if (p.tipo === 'item') {
    const de = ficha.inventario.length;
    receberEntrega(ficha, p);
    anotar({ ...base, moedas: p.moedas, itens: ficha.inventario.slice(de).map((x) => x.uid) });
    toast(`O mestre entregou: ${base.frase}`, 'sucesso', { duracao: 6000, essencial: true });
    return { f: 'sim', v: '' };
  }
  const antes = { pv: num(ficha.pv.atual), temp: num(ficha.pv.temp), conc: ficha.concentracao, morte: { ...ficha.morte }, cond: [...ficha.condicoes], forma: ficha.forma ? { ...ficha.forma } : null };
  if (!mudarPV(p.tipo, p.qtd, { semDesfazer: true })) return { f: 'nao', v: '' }; // morto não recebe cura
  const pv = num(ficha.pv.atual) - antes.pv;
  const naForma = antes.forma ? (ficha.forma?.pv || 0) - antes.forma.pv : 0;
  const v = String(p.tipo === 'cura' ? pv + naForma : p.qtd);
  anotar({
    ...base, v, pv, temp: num(ficha.pv.temp) - antes.temp, conc: antes.conc, morte: antes.morte, forma: antes.forma,
    naForma: p.tipo === 'temp' || !ficha.forma ? 0 : naForma, caiuForma: Boolean(antes.forma && !ficha.forma),
    postas: ficha.condicoes.filter((c) => !antes.cond.includes(c)),
  });
  return { f: 'sim', v };
}
