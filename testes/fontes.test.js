// Testes de js/nucleo/fontes.js: ligar e desligar livros opcionais (Guia de Xanathar).
import './apoio/fetch-local.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const guardado = new Map();
globalThis.localStorage = {
  getItem: (k) => (guardado.has(k) ? guardado.get(k) : null),
  setItem: (k, v) => guardado.set(k, String(v)),
};

const { LIVROS, livroLigado, ligarLivro, filtrarFontes } = await import('../js/nucleo/fontes.js');
const { SUBCLASSES } = await import('../js/dados/subclasses.js');

const XGE = 'Guia de Xanathar';
beforeEach(() => guardado.clear());

test('livros começam ligados; sem fonte é sempre ligado', () => {
  assert.ok(LIVROS.some((l) => l.fonte === XGE));
  assert.equal(livroLigado(XGE), true);
  assert.equal(livroLigado(undefined), true);
});

test('desligar e religar o Guia de Xanathar', () => {
  ligarLivro(XGE, false);
  assert.equal(livroLigado(XGE), false);
  assert.equal(livroLigado(undefined), true);
  ligarLivro(XGE, false); // de novo não duplica
  assert.deepEqual(JSON.parse(guardado.get('ficha-dnd:fontes')), [XGE]);
  ligarLivro(XGE, true);
  assert.equal(livroLigado(XGE), true);
});

test('filtro tira o Celestial, mas mantém se a ficha já usa', () => {
  const ids = (l) => l.map((s) => s.id);
  assert.ok(ids(filtrarFontes(SUBCLASSES.bruxo)).includes('celestial'));
  ligarLivro(XGE, false);
  assert.ok(!ids(filtrarFontes(SUBCLASSES.bruxo)).includes('celestial'));
  assert.ok(ids(filtrarFontes(SUBCLASSES.bruxo)).includes('corruptor'));
  assert.ok(ids(filtrarFontes(SUBCLASSES.bruxo, ['celestial'])).includes('celestial'));
});

test('dado guardado estragado conta como tudo ligado', () => {
  guardado.set('ficha-dnd:fontes', '{ruim');
  assert.equal(livroLigado(XGE), true);
});
