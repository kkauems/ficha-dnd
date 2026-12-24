// O mestre mexe num rascunho (combate.mapa); os jogadores veem combate.publicado até ele confirmar.
// Só contas, sem rede nem tela.
import { mapaPublico } from './regras.js';

/** O mapa que os jogadores veem. Dado antigo, sem `publicado`, mostra o da mesa. */
export const mapaVisto = (combate) => (combate.publicado === undefined ? combate.mapa : combate.publicado);
export const copiarMapa = (mapa) => (mapa ? structuredClone(mapa) : null);
/** O mesmo terreno: dá para levar a mesma jogada aos dois. */
export const mesmoTerreno = (a, b) => Boolean(a && b) && a.fundo === b.fundo && a.col === b.col && a.lin === b.lin;

/** O que apareceria para os jogadores, em texto, para comparar. */
function visao(mapa, lista) {
  const p = mapaPublico(mapa, lista);
  if (!p) return '';
  return JSON.stringify([mapa.fundo, p.col, p.lin, p.nevoa, p.desenhos, Object.keys(p.pecas).sort().map((uid) => [uid, ...p.pecas[uid]])]);
}
export const temPendencia = (combate) => visao(combate.mapa, combate.lista) !== visao(mapaVisto(combate), combate.lista);

/**
 * Chamado a cada gravação. Sem diferença visível (peça escondida que andou, por exemplo), ou com o envio
 * na hora, o que os jogadores veem acompanha a mesa. Mapa apagado some para eles também.
 */
export function acompanhar(combate, naHora) {
  if (naHora || !combate.mapa || !temPendencia(combate)) combate.publicado = copiarMapa(combate.mapa);
}
