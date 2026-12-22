// Contas das colunas de cartões no computador (sem DOM, testadas em testes/computador.test.js).
const LARGURA_CARTAO = 380; // menor largura de um cartão quando há mais de uma coluna
export const VAO = 16;

/** Quantas colunas de cartões cabem na largura (1 a 3). */
export const quantasColunas = (largura) => Math.max(1, Math.min(3, Math.floor((largura + VAO) / (LARGURA_CARTAO + VAO))));

/**
 * Escolhe a coluna de cada cartão: a mais curta até ali. `lembradas` traz a coluna de quem já
 * estava na tela, para um cartão não pular de lado quando outro cresce.
 */
export function distribuir(alturas, n, lembradas = []) {
  const total = Array(n).fill(0);
  return alturas.map((altura, i) => {
    const c = lembradas[i] < n ? lembradas[i] : total.indexOf(Math.min(...total));
    total[c] += altura + VAO;
    return c;
  });
}
