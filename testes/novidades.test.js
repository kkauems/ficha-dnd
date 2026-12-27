import './apoio/dom-minimo.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// carregar.js busca os dados com fetch: nos testes, do disco.
globalThis.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(readFileSync(url, 'utf8')) });
const { novidadesNaoVistas, htmlNovidades } = await import('../js/ui/novidades.js');
const lista = JSON.parse(readFileSync(new URL('../data/novidades.json', import.meta.url), 'utf8'));

test('quem chega agora não vê; quem já usava vê só a mais nova; depois, o que veio desde a última', () => {
  const v = [{ id: '2027-01-02' }, { id: '2026-12-27.2' }, { id: '2026-12-27' }];
  assert.deepEqual(novidadesNaoVistas(v, null, false), []);
  assert.deepEqual(novidadesNaoVistas(v, null, true), [v[0]]);
  assert.deepEqual(novidadesNaoVistas(v, '2026-12-27', true), [v[0], v[1]]);
  assert.deepEqual(novidadesNaoVistas(v, '2027-01-02', true), []);
});

test('data/novidades.json: da mais nova para a mais antiga, em português e inglês', () => {
  assert.deepEqual(lista.map((v) => v.id), lista.map((v) => v.id).sort().reverse());
  for (const i of lista.flatMap((v) => v.itens)) {
    assert.equal(i.pt.length, 2);
    assert.equal(i.en.length, 2);
  }
  assert.match(htmlNovidades(lista, false), /O que mudou/);
  assert.match(htmlNovidades(lista, true), /What's new|What&#39;s new/);
});
