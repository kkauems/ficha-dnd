// Trocas de ordem no combate (ação preparada, adiar o turno), por cima da iniciativa. Só contas.
// Cada troca é { uids, depois, rodada }: o bloco `uids` age depois de `depois` ('' = começo da ordem),
// só na `rodada` indicada ou em todas (0). Valem na sequência em que o mestre as fez.

const vale = (m, rodada) => !m.rodada || m.rodada === rodada;

export function aplicarMovimentos(ordem, movidos = [], rodada = 1) {
  let atual = ordem;
  for (const m of movidos) {
    if (!vale(m, rodada) || m.uids.includes(m.depois)) continue;
    const bloco = atual.filter((x) => m.uids.includes(x.uid));
    const resto = atual.filter((x) => !m.uids.includes(x.uid));
    const i = m.depois ? resto.findIndex((x) => x.uid === m.depois) + 1 : 0;
    if (!bloco.length || (m.depois && !i)) continue;
    atual = [...resto.slice(0, i), ...bloco, ...resto.slice(i)];
  }
  return atual;
}

/** A última troca que vale para este combatente nesta rodada, com a posição dela, ou null. */
export function trocaDe(movidos = [], uid, rodada) {
  for (let i = movidos.length - 1; i >= 0; i--) {
    if (vale(movidos[i], rodada) && movidos[i].uids.includes(uid)) return { ...movidos[i], i };
  }
  return null;
}

/** Tira os combatentes das trocas em que `quando(troca)` é verdade; troca sem ninguém some. */
export function semTrocas(movidos = [], uids, quando = () => true) {
  return movidos
    .map((m) => (quando(m) ? { ...m, uids: m.uids.filter((u) => !uids.includes(u)) } : m))
    .filter((m) => m.uids.length);
}

/** Lista com a troca nova: a permanente substitui as anteriores do bloco; a de uma rodada, só as daquela. */
export function comTroca(movidos = [], nova, rodadaAtual) {
  const recentes = movidos.filter((m) => !m.rodada || m.rodada >= rodadaAtual - 1); // "Voltar" ainda alcança a anterior
  return [...semTrocas(recentes, nova.uids, (m) => !nova.rodada || m.rodada === nova.rodada), nova];
}

/** Quem sai do combate deixa o lugar de referência para quem vinha antes dele. */
export function esquecer(movidos = [], uid, anterior = '') {
  return semTrocas(movidos, [uid]).map((m) => (m.depois === uid ? { ...m, depois: anterior } : m));
}
