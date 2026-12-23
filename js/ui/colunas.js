// Colunas de cartões no computador, da ficha e do mestre (contas testadas em testes/computador.test.js).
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

/**
 * Põe em `n` colunas cada sequência de cartões filhos de `pai`; o resto segue na largura toda.
 * `lembradas` (chave → coluna) é atualizado. As alturas são medidas antes, já na largura da coluna.
 */
export function montarColunas(pai, n, lembradas, { alturaDe, chaveDe, ehCartao }) {
  let seguidos = [];
  const fechar = () => {
    const total = Math.min(n, seguidos.length);
    if (total > 1) {
      const caixa = document.createElement('div');
      caixa.className = 'colunas';
      const colunas = Array.from({ length: total }, () => Object.assign(document.createElement('div'), { className: 'coluna' }));
      const alturas = seguidos.map(alturaDe);
      seguidos[0].before(caixa);
      const onde = distribuir(alturas, total, seguidos.map((s) => lembradas.get(chaveDe(s))));
      seguidos.forEach((s, i) => { lembradas.set(chaveDe(s), onde[i]); colunas[onde[i]].append(s); });
      caixa.append(...colunas);
    }
    seguidos = [];
  };
  for (const el of [...pai.children]) {
    if (ehCartao(el)) seguidos.push(el); else fechar();
  }
  fechar();
}
