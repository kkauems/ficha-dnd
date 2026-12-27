import './apoio/dom-minimo.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// carregar.js busca os dados com fetch: nos testes, do disco.
globalThis.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(readFileSync(url, 'utf8')) });
const { novidadesNaoVistas, htmlNovidades, compararVersoes } = await import('../js/ui/novidades.js');
const { htmlVersoes } = await import('../js/ajuda/versoes.js');
const versoes = JSON.parse(readFileSync(new URL('../data/versoes.json', import.meta.url), 'utf8'));
const lista = JSON.parse(readFileSync(new URL('../data/novidades.json', import.meta.url), 'utf8'));

test('quem chega agora não vê; quem já usava vê o último dia; depois, o que veio desde a última', () => {
  const v = [{ id: '2027-01-02' }, { id: '2026-12-27.2' }, { id: '2026-12-27' }];
  assert.deepEqual(novidadesNaoVistas(v, null, false), []);
  assert.deepEqual(novidadesNaoVistas(v, null, true), [v[0]]);
  assert.deepEqual(novidadesNaoVistas(v.slice(1), null, true), v.slice(1));
  assert.deepEqual(novidadesNaoVistas(v, '2026-12-27', true), [v[0], v[1]]);
  assert.deepEqual(novidadesNaoVistas(v, '2027-01-02', true), []);
  const dez = [{ id: '2026-12-27.10' }, { id: '2026-12-27.9' }];
  assert.deepEqual(novidadesNaoVistas(dez, '2026-12-27.9', true), [dez[0]]);
  assert.deepEqual(novidadesNaoVistas(dez, '2026-12-27.10', true), []);
});

test('data/novidades.json: da mais nova para a mais antiga, em português e inglês', () => {
  assert.deepEqual(lista.map((v) => v.id), lista.map((v) => v.id).sort(compararVersoes).reverse());
  for (const i of lista.flatMap((v) => v.itens)) {
    assert.equal(i.pt.length, 2);
    assert.equal(i.en.length, 2);
  }
  assert.match(htmlNovidades(lista, false), /Histórico de versões/);
  assert.match(htmlNovidades(lista, true), /Version history/);
});

test('histórico: versões numeradas até a 1, e só a atual usa as novidades', () => {
  assert.deepEqual(versoes.map((v) => v.n), versoes.map((_, i) => versoes.length - i));
  assert.deepEqual(versoes.map((v) => v.data), versoes.map((v) => v.data).sort().reverse());
  versoes.forEach((v, i) => assert.equal(Boolean(v.itens), i > 0));
  for (const i of versoes.flatMap((v) => v.itens || [])) assert.deepEqual([i.pt.length, i.en.length], [2, 2]);
  const html = htmlVersoes(versoes, lista, false);
  assert.match(html, /Versão 1: A primeira ficha/);
  assert.match(html, /Histórico de versões/); // item das novidades
  assert.match(htmlVersoes(versoes, lista, true), /Version 1: The first sheet/);
});
