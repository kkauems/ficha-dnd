// Contas das cenas preparadas: ordem, cena atual, mapa guardado em cada cena e imagens em uso. Sem DOM.

import { normalizarMapa } from '../mapa/regras.js';
import { naNevoa } from '../sessao/mapa.js';

const copia = (m) => normalizarMapa(structuredClone(m));

export const cenasDe = (camp) => camp.sessoes.flatMap((x) => x.cenas);
export const cenaPorUid = (camp, uid) => cenasDe(camp).find((c) => c.uid === uid) || null;
/** A primeira cena ainda não feita. */
export const cenaAtual = (sessao) => sessao?.cenas.find((c) => !c.feita) || null;

export function moverCena(sessao, uid, passo) {
  const i = sessao.cenas.findIndex((c) => c.uid === uid);
  const j = i + passo;
  if (i < 0 || j < 0 || j >= sessao.cenas.length) return false;
  [sessao.cenas[i], sessao.cenas[j]] = [sessao.cenas[j], sessao.cenas[i]];
  return true;
}

/** O mapa da mesa que veio de uma cena volta para ela, com a névoa e as peças como estão. */
export function guardarMapaDaCena(camp) {
  const mapa = camp.combate.mapa;
  const cena = mapa?.cena && cenaPorUid(camp, mapa.cena);
  if (cena) cena.mapa = copia(mapa);
}
/** No meio do combate, quem estava na névoa do mapa que sai continua escondido dos jogadores no próximo. */
function esconderOsDaNevoa({ mapa, vez, lista }) {
  if (!mapa || !vez) return;
  for (const x of lista) if (naNevoa(mapa, x)) x.oculto = true;
}

/** Põe na mesa o mapa de uma cena. O que estava lá e era de outra cena já ficou guardado nela. */
export function abrirMapaDaCena(camp, cena) {
  if (!cena?.mapa || camp.combate.mapa?.cena === cena.uid) return Boolean(cena?.mapa);
  guardarMapaDaCena(camp);
  esconderOsDaNevoa(camp.combate);
  if (camp.combate.publicado) esconderOsDaNevoa({ ...camp.combate, mapa: camp.combate.publicado }); // o que os jogadores ainda veem
  camp.combate.mapa = { ...copia(cena.mapa), cena: cena.uid };
  return true;
}

/** Ids das imagens de mapa que a campanha usa: a da mesa e as das cenas. */
export const imagensDe = (camp) => [...new Set([camp.combate.mapa, camp.combate.publicado, ...cenasDe(camp).map((c) => c.mapa)].map((m) => m?.fundo).filter(Boolean))];
