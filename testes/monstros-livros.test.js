// Criaturas dos livros opcionais: formato, fichas nos dois idiomas e filtro por livro.
import './apoio/fetch-local.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const guardado = new Map();
globalThis.localStorage = {
  getItem: (k) => (guardado.has(k) ? guardado.get(k) : null),
  setItem: (k, v) => guardado.set(k, String(v)),
};

const { carregarDados } = await import('../js/dados/carregar.js');
const { VOLO, MULTIVERSO, LIVROS, ligarLivro, itemLigado } = await import('../js/nucleo/fontes.js');
const [lista, fichas, en, srd] = await Promise.all(
  ['monstros-livros', 'monstros-fichas-livros', 'monstros-fichas-livros-en', 'monstros'].map(carregarDados),
);

beforeEach(() => { guardado.clear(); guardado.set('ficha-dnd:fontes', '[]'); }); // os testes partem com os livros ligados

test('cada criatura tem ficha nos dois idiomas, livro conhecido e id que não bate com o SRD', () => {
  const livros = LIVROS.map((l) => l.fonte), doSrd = new Set(srd.map((m) => m.id));
  for (const m of lista) {
    assert.ok(livros.includes(m.fonte), m.id);
    assert.ok(!doSrd.has(m.id), m.id);
    assert.equal(fichas[m.id]?.pv, m.pv, m.id);
    assert.equal(en[m.id]?.pv, m.pv, m.id);
    assert.ok(fichas[m.id].acoes.length, m.id);
  }
});

test('a criatura dos dois livros aparece enquanto um deles está ligado', () => {
  const ambos = lista.find((m) => m.tambem === VOLO), so = lista.find((m) => m.fonte === MULTIVERSO && !m.tambem);
  ligarLivro(MULTIVERSO, false);
  assert.ok(itemLigado(ambos) && !itemLigado(so));
  ligarLivro(VOLO, false);
  assert.ok(!itemLigado(ambos));
});
