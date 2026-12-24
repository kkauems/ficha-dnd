// Contas dos gestos (sem DOM), para os testes.

/** A aba ao lado na lista (dir 1 = próxima, -1 = anterior), ou null nas pontas. */
export function vizinha(abas, atual, dir) {
  const i = abas.indexOf(atual);
  return i < 0 ? null : abas[i + dir] || null;
}

/** 1 (dedo para a esquerda: próxima), -1 (anterior) ou 0: só arrasto rápido, comprido e bem de lado. */
export function direcaoDoArraste(dx, dy, ms) {
  if (ms > 600 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return 0;
  return dx < 0 ? 1 : -1;
}

export const dentroDaBorda = (x, largura) => x < 24 || x > largura - 24;
