// Ordem do combate: cada combatente (celular) e as entradas da mesa do computador, em que inimigos
// iguais com a mesma iniciativa contam como um só e jogam juntos. Só regras, sem desenhar nada.

import { M, combPorUid } from './estado.js';
import { aplicarMovimentos, trocaDe, semTrocas } from './movimentos.js';

/** Ordem da mesa: maior iniciativa primeiro; sem número vai para o fim; empate fica na ordem em que entrou.
 *  Por cima vêm as trocas de ordem que valem na `rodada`. */
export function ordenados(rodada = M.camp.combate.rodada) {
  const iniciativa = [...M.camp.combate.lista].sort((a, b) => {
    const sa = a.ini === '' ? -Infinity : a.ini;
    const sb = b.ini === '' ? -Infinity : b.ini;
    return sb - sa || (b.desIni - a.desIni) || a.ordem - b.ordem;
  });
  return aplicarMovimentos(iniciativa, M.camp.combate.movidos, rodada);
}
export const fora = (x) => x.tipo === 'mon' && x.pvMax > 0 && x.pv <= 0;

/** "Goblin 3" → "Goblin". */
export const baseDoNome = (nome) => nome.replace(/ \d+$/, '');
const chaveDoGrupo = (x) => (x.tipo === 'mon' ? `${x.srd}|${baseDoNome(x.nome)}|${x.ini}|${x.aliado ? 'a' : ''}` : x.uid);

/** Quem foi movido não se junta aos iguais que ficaram. */
const chave = (x, rodada) => `${chaveDoGrupo(x)}|${trocaDe(M.camp.combate.movidos, x.uid, rodada)?.i ?? ''}`;

/** [{nome, ini, membros}] na ordem da mesa. Um inimigo só, ou um personagem, é uma entrada de um membro. */
export function entradas(rodada = M.camp.combate.rodada) {
  const mapa = new Map();
  for (const x of ordenados(rodada)) {
    const k = chave(x, rodada);
    if (mapa.has(k)) mapa.get(k).membros.push(x);
    else mapa.set(k, { ini: x.ini, membros: [x] });
  }
  return [...mapa.values()].map((e) => ({ ...e, nome: e.membros.length > 1 ? baseDoNome(e.membros[0].nome) : e.membros[0].nome }));
}
export const entradaDe = (uid) => entradas().find((e) => e.membros.some((x) => x.uid === uid)) || null;

/** Quem a mesa mostra na ficha ao lado: o escolhido, quem está na vez ou o primeiro da ordem. */
export const daVez = () => (M.camp.combate.vez && combPorUid(M.camp.combate.vez)) || null;
export const escolhido = () => (M.sel && combPorUid(M.sel)) || daVez() || entradas()[0]?.membros[0] || null;

/** Escreve a iniciativa (texto do campo) em um ou vários combatentes; vazio ou inválido apaga. */
export function definirIniciativa(uids, texto) {
  const t = String(texto).trim();
  const ini = t === '' || !Number.isFinite(Number(t)) ? '' : Math.round(Number(t));
  const cb = M.camp.combate;
  const mudaram = uids.filter((uid) => combPorUid(uid) && combPorUid(uid).ini !== ini);
  for (const uid of mudaram) combPorUid(uid).ini = ini;
  // Número novo vale mais que as trocas de ordem em que ele entrava, movido ou como referência.
  if (mudaram.length && cb.movidos?.length) cb.movidos = semTrocas(cb.movidos, mudaram).filter((m) => !mudaram.includes(m.depois));
}
