// Ordem do combate: cada combatente (celular) e as entradas da mesa do computador, em que inimigos
// iguais com a mesma iniciativa contam como um só e jogam juntos. Só regras, sem desenhar nada.

import { M, combPorUid } from './estado.js';

/** Ordem da mesa: maior iniciativa primeiro; sem número vai para o fim; empate fica na ordem em que entrou. */
export function ordenados() {
  return [...M.camp.combate.lista].sort((a, b) => {
    const sa = a.ini === '' ? -Infinity : a.ini;
    const sb = b.ini === '' ? -Infinity : b.ini;
    return sb - sa || (b.desIni - a.desIni) || a.ordem - b.ordem;
  });
}
export const fora = (x) => x.tipo === 'mon' && x.pvMax > 0 && x.pv <= 0;

/** "Goblin 3" → "Goblin". */
export const baseDoNome = (nome) => nome.replace(/ \d+$/, '');
const chaveDoGrupo = (x) => (x.tipo === 'mon' ? `${x.srd}|${baseDoNome(x.nome)}|${x.ini}|${x.aliado ? 'a' : ''}` : x.uid);

/** [{nome, ini, membros}] na ordem da mesa. Um inimigo só, ou um personagem, é uma entrada de um membro. */
export function entradas() {
  const mapa = new Map();
  for (const x of ordenados()) {
    const k = chaveDoGrupo(x);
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
  for (const uid of uids) { const x = combPorUid(uid); if (x) x.ini = ini; }
}
