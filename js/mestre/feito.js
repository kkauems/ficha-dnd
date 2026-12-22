// "Última ação" no lado do mestre: anota o que acontece (ações dos jogadores, dano, cura e condições) na
// campanha. O que envolve criatura escondida ou na névoa fica só na tela do mestre.
import { mapaVisto } from '../mapa/rascunho.js';
import { htmlFeito, GUARDADAS_FEITO } from '../sessao/feito.js';
import { naNevoa } from '../sessao/mapa.js';
import { M, acao, combPorUid } from './estado.js';
import { salvarCamp } from './dados.js';

let todas = false;

/** O jogador pode saber deste combatente? Personagem e aliado sempre; inimigo, só à vista. */
function aVista(uid) {
  const x = combPorUid(uid);
  if (!x || x.tipo === 'pj' || x.aliado) return true;
  const { combate } = M.camp;
  if (x.oculto || (!combate.vez && !combate.aVista)) return false;
  const mapa = mapaVisto(combate);
  return !(mapa && naNevoa(mapa, x));
}

/** O nome que os jogadores veem. */
export const nomeNaMesa = (uid) => {
  const x = combPorUid(uid);
  return x ? x.apelido || x.nome : '';
};

/** `uids`: quem está envolvido. Devolve uma função que tira a entrada (para o Desfazer). */
export function anotar({ q = '', o = '', a = '', r }, uids = []) {
  if (!M.camp) return () => {};
  const entrada = { q, o, a, r, em: Date.now(), p: uids.every(aVista) };
  M.camp.feito = [...(M.camp.feito || []), entrada].slice(-GUARDADAS_FEITO);
  salvarCamp();
  return () => {
    M.camp.feito = (M.camp.feito || []).filter((x) => x !== entrada);
    salvarCamp();
  };
}

export const cartaoFeito = () => htmlFeito(M.camp?.feito || [], todas, 'data-m="feito-todas"');

acao('feito-todas', () => { todas = !todas; M.ctx.render(); });
