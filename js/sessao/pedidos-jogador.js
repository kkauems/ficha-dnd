// Pedidos do mestre no aparelho do jogador: guarda os que chegaram e responde. Nada muda na ficha até a pessoa
// tocar no botão. Também as cartas e pistas que ele mostrou. As telas ficam em js/abas/sessao-pedidos.js e sessao-pistas.js.
import { ficha, salvarAgora } from '../nucleo/estado.js';
import { mudarPV } from '../combate/vida.js';
import { rolarTeste } from '../dados-rolagem/rolagem.js';
import { receberEntrega } from './entregas.js';
import { lerImagem } from './mapa.js';
import { lerPedidos } from './pedidos.js';
import { minhas } from './rolagens-jogador.js';

let recebidos = [];
let pistas = [];
let buscar = null; // (id da pista) → texto da imagem publicada
const imagens = new Map(); // id da pista → data URL já baixada
let conhecidos = null; // ids já avisados; null antes da primeira leitura
let ouvinte = () => {};
/** fn(pedidos novos, pistas novas), a cada um que chega, é respondido ou é tirado pelo mestre. */
export const aoMudarPedidos = (fn) => { ouvinte = fn; };

/** Os que esperam resposta, do mais antigo para o mais novo. */
export const pendentes = () => recebidos.filter((p) => !minhas.respondeu(p.id));

/** As cartas e pistas, da mais nova para a mais antiga, com `nova` nas que a pessoa ainda não abriu. */
export const pistasRecebidas = () => pistas.map((p) => ({ ...p, nova: !minhas.respondeu(p.id) })).reverse();

export function abrirPedidos(imagemDaPista) { buscar = imagemDaPista; }
export function receberPedidos(texto) {
  ({ pedidos: recebidos, pistas } = lerPedidos(texto));
  const nova = (p) => !conhecidos?.has(p.id);
  const novos = [pendentes().filter(nova), pistasRecebidas().filter((p) => p.nova && nova(p))];
  conhecidos = new Set([...(conhecidos || []), ...recebidos.map((p) => p.id), ...pistas.map((p) => p.id)]);
  ouvinte(...novos);
}
export function esquecerPedidos() {
  recebidos = [];
  pistas = [];
  imagens.clear();
  conhecidos = null;
}

const achar = (id) => pendentes().find((p) => p.id === id);
export function rolarPedido(id) {
  const p = achar(id);
  if (!p) return;
  const [tipo, arg] = p.q.split(':');
  rolarTeste(tipo, arg, { pedido: p.id, doMestre: p.modo, segredo: p.seg });
  ouvinte([], []);
}
/** Aplica o valor inteiro ou a metade, na ficha aberta. */
export function aplicarPedido(id, metade) {
  const p = achar(id);
  if (!p) return;
  const antes = Number(ficha.pv.atual) || 0;
  const qtd = metade ? Math.floor(p.qtd / 2) : p.qtd;
  if (qtd && !mudarPV(p.tipo, qtd)) return; // morto não recebe cura: o pedido continua esperando
  const valor = p.tipo === 'cura' ? (Number(ficha.pv.atual) || 0) - antes : qtd;
  minhas.responder(id, 'sim', { v: valor });
  ouvinte([], []);
}
/** Põe as moedas e os itens na ficha aberta. Devolve o pedido, ou null se ele já saiu. */
export function pegarEntrega(id) {
  const p = achar(id);
  if (!p) return null;
  receberEntrega(ficha, p);
  salvarAgora(ficha);
  minhas.responder(id, 'sim');
  ouvinte([], []);
  return p;
}
export function recusarPedido(id) {
  if (!achar(id)) return;
  minhas.responder(id, 'nao');
  ouvinte([], []);
}

/** Marca a pista como vista (o mestre fica sabendo). */
export function verPista(id) {
  if (minhas.respondeu(id)) return;
  minhas.responder(id, 'sim');
  ouvinte([], []);
}
/** A imagem da pista em data URL, ou '' se o mestre já tirou. Sem internet, dá erro. */
export async function imagemDaPista(id) {
  if (!imagens.has(id)) {
    const dados = lerImagem(await buscar(id));
    if (!dados) return '';
    imagens.set(id, dados);
  }
  return imagens.get(id);
}
