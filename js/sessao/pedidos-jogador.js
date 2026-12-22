// Pedidos do mestre no aparelho do jogador: guarda os que chegaram e responde. Nada muda na ficha até a pessoa
// tocar no botão. A tela fica em js/abas/sessao-pedidos.js.
import { ficha } from '../nucleo/estado.js';
import { mudarPV } from '../combate/vida.js';
import { rolarTeste } from '../dados-rolagem/rolagem.js';
import { lerPedidos } from './pedidos.js';
import { minhas } from './rolagens-jogador.js';

let recebidos = [];
let conhecidos = null; // ids já avisados; null antes da primeira leitura
let ouvinte = () => {};
/** fn(pedidos novos), a cada pedido que chega, é respondido ou é tirado pelo mestre. */
export const aoMudarPedidos = (fn) => { ouvinte = fn; };

/** Os que esperam resposta, do mais antigo para o mais novo. */
export const pendentes = () => recebidos.filter((p) => !minhas.respondeu(p.id));

export function receberPedidos(texto) {
  recebidos = lerPedidos(texto);
  const novos = pendentes().filter((p) => !conhecidos?.has(p.id));
  conhecidos = new Set([...(conhecidos || []), ...recebidos.map((p) => p.id)]);
  ouvinte(novos);
}
export function esquecerPedidos() {
  recebidos = [];
  conhecidos = null;
}

const achar = (id) => pendentes().find((p) => p.id === id);
export function rolarPedido(id) {
  const p = achar(id);
  if (!p) return;
  const [tipo, arg] = p.q.split(':');
  rolarTeste(tipo, arg, { pedido: p.id, doMestre: p.modo, segredo: p.seg });
  ouvinte([]);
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
  ouvinte([]);
}
export function recusarPedido(id) {
  if (!achar(id)) return;
  minhas.responder(id, 'nao');
  ouvinte([]);
}
