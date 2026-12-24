// O que o mestre manda, no aparelho do jogador: o teste espera ser rolado; dano, cura, condição e entrega entram
// direto na ficha e a resposta vai sozinha. Também as cartas e pistas que ele mostrou. As telas ficam em js/abas/sessao-pedidos.js e sessao-pistas.js.
import { ficha, quandoTrocarFicha } from '../nucleo/estado.js';
import { rolarTeste } from '../dados-rolagem/rolagem.js';
import { receberResultados } from './acoes-jogador.js';
import { entrarNaFicha } from './do-mestre.js';
import { lerImagem } from './mapa.js';
import { lerPedidos } from './pedidos.js';
import { receberLidos, esquecerRecados } from './recados-jogador.js';
import { minhas } from './rolagens-jogador.js';

let recebidos = [];
let pistas = [];
let buscar = null; // (id da pista) → texto da imagem publicada
let daSessao = () => ''; // id da ficha que está na sessão
const imagens = new Map(); // id da pista → data URL já baixada
let conhecidos = null; // ids já avisados; null antes da primeira leitura
let ouvinte = () => {};
/** fn(pedidos novos, pistas novas, resultados novos das ações), a cada um que chega, é respondido ou é tirado pelo mestre. */
export const aoMudarPedidos = (fn) => { ouvinte = fn; };

/** Os que esperam resposta, do mais antigo para o mais novo. */
export const pendentes = () => recebidos.filter((p) => !minhas.respondeu(p.id));

/** As cartas e pistas, da mais nova para a mais antiga, com `nova` nas que a pessoa ainda não abriu. */
export const pistasRecebidas = () => pistas.map((p) => ({ ...p, nova: !minhas.respondeu(p.id) })).reverse();

export function abrirPedidos(imagemDaPista, fichaDaSessao) {
  buscar = imagemDaPista;
  daSessao = fichaDaSessao;
}
export function receberPedidos(texto) {
  let resultados;
  let lidos;
  ({ pedidos: recebidos, pistas, resultados, lidos } = lerPedidos(texto));
  const respondidas = receberResultados(resultados);
  if (receberLidos(lidos) && conhecidos) respondidas.push('O mestre leu o seu recado');
  const nova = (p) => !conhecidos?.has(p.id);
  const novos = [pendentes().filter(nova), pistasRecebidas().filter((p) => p.nova && nova(p))];
  conhecidos = new Set([...(conhecidos || []), ...recebidos.map((p) => p.id), ...pistas.map((p) => p.id)]);
  aplicarDoMestre();
  ouvinte(...novos, respondidas);
}
export function esquecerPedidos() {
  recebidos = [];
  pistas = [];
  imagens.clear();
  esquecerRecados();
  conhecidos = null;
}

const achar = (id) => pendentes().find((p) => p.id === id);
export function rolarPedido(id) {
  const p = achar(id);
  if (!p) return;
  if (p.q === 'acerto' || p.q === 'dano') return; // precisa escolher o ataque: botão no cartão
  const [tipo, arg] = p.q.split(':');
  // Com os próprios dados, a resposta só sai depois de digitar: o cartão se atualiza aí.
  rolarTeste(tipo, arg, { pedido: p.id, doMestre: p.modo, segredo: p.seg, depois: () => ouvinte([], [], []) });
  ouvinte([], [], []);
}
/** O resultado do dado da mesa, no lugar de rolar no app. */
export function responderTeste(id, valor, natural = 0) {
  if (!achar(id)) return;
  minhas.responder(id, 'sim', { v: valor, n: natural });
  ouvinte([], [], []);
}

/** Tudo o que não é teste entra na ficha da sessão assim que ela está aberta. Devolve quantos entraram. */
export function aplicarDoMestre() {
  if (ficha.id !== daSessao()) return 0;
  const lista = pendentes().filter((p) => p.tipo !== 'teste');
  for (const p of lista) {
    const { f, v } = entrarNaFicha(p);
    minhas.responder(p.id, f, { v });
  }
  return lista.length;
}
quandoTrocarFicha(() => { if (aplicarDoMestre()) ouvinte([], [], []); });

/** Marca a pista como vista (o mestre fica sabendo). */
export function verPista(id) {
  if (minhas.respondeu(id)) return;
  minhas.responder(id, 'sim');
  ouvinte([], [], []);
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
