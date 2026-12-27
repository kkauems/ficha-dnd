// Medidas saem dos tokens de css/base.css: espaço (--e-*), canto (--r-*), altura do que se toca (--h-*) e letra (--t-*).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const pasta = new URL('../css/', import.meta.url);
const linhas = readdirSync(pasta).filter((f) => f !== 'pdf.css').flatMap((f) => readFileSync(new URL(f, pasta), 'utf8').split('\n')
  .map((texto, i) => ({ onde: `css/${f}:${i + 1}`, texto }))
  .filter(({ texto }) => !/^\s*--|\.pd-|\.impressao/.test(texto)));

/** Propriedades com medida em px solta. 1 px é borda; de 80 px em diante é largura de uma coluna, não espaço. */
function soltas(propriedades, permitido) {
  const re = new RegExp(`(?<![\\w-])(?:${propriedades})\\s*:\\s*([^;{}]+)`, 'g');
  return linhas.flatMap(({ onde, texto }) => [...texto.matchAll(re)]
    .filter(([, v]) => [...v.matchAll(/(?<![\w.-])-?([\d.]+)px/g)].some(([, n]) => !permitido(Number(n))))
    .map(([achado]) => `${onde} ${achado}`));
}

test('recuos, margens e vãos usam --e-*', () => {
  assert.deepEqual(soltas('(?:padding|margin)(?:-[a-z]+)*|(?:row-|column-)?gap', (n) => n <= 1 || n >= 80), []);
});

test('cantos usam --r-*', () => {
  assert.deepEqual(soltas('border(?:-[a-z]+)*-radius', (n) => n <= 2), []);
});

test('altura mínima de botão, campo e linha usa --h-*', () => {
  // Fora dos degraus: peças que não são botão (blocos de número, selos) e linhas só para mouse, com menos de 34 px.
  assert.deepEqual(soltas('min-height', (n) => n < 34 || n > 56), []);
});
