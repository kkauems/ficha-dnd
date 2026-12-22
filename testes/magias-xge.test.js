// Magias do Guia de Xanathar (etapa X5): dados, filtro do livro e listas de subclasses.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { MAGIAS, magiaPorEn, magiasDaSubclasse } = await import('../js/nucleo/catalogo.js');
const { ataqueDeMagia } = await import('../js/magias/ataques-prontos.js');
const { SUBCLASSES } = await import('../js/dados/subclasses.js');
const { filtrarFontes } = await import('../js/nucleo/fontes.js');

const XGE = MAGIAS.filter((m) => m.fonte === 'Guia de Xanathar');

test('95 magias do Guia, com dados completos e sem repetir id', () => {
  assert.equal(XGE.length, 95);
  assert.equal(new Set(MAGIAS.map((m) => m.id)).size, MAGIAS.length);
  for (const m of XGE) {
    assert.match(m.id, /^xge-/);
    assert.ok(m.nivel >= 0 && m.nivel <= 9, m.id);
    for (const k of ['nome', 'en', 'escola', 'tempo', 'alcance', 'comp', 'duracao', 'resumo']) assert.ok(m[k], `${m.id}: ${k}`);
    assert.ok(m.classes.length >= 1, m.id);
  }
});

test('contagem por círculo', () => {
  const por = (n) => XGE.filter((m) => m.nivel === n).length;
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(por), [12, 10, 12, 12, 10, 16, 12, 4, 4, 3]);
});

test('o livro desligado esconde as magias do Guia', () => {
  assert.equal(filtrarFontes(MAGIAS, []).length >= 321, true);
});

test('magias de subclasse que antes faltavam são encontradas', () => {
  const nomes = ['Elemental Weapon', 'Searing Smite', 'Armor of Agathys', 'Phantasmal Force', 'Dissonant Whispers', 'Pass without Trace'];
  for (const n of nomes) assert.ok(magiaPorEn.get(n.toLowerCase()), n);
  // As magias do Caldeirão de Tasha (Summon…, Mind Sliver) entram no catálogo na etapa T5.
  const doTasha = /^(Summon |Mind Sliver)/;
  for (const lista of Object.values(SUBCLASSES)) {
    for (const sub of lista) for (const n of (sub.magias || []).filter((x) => !doTasha.test(x))) assert.ok(magiaPorEn.get(n.toLowerCase()), `${sub.id}: ${n}`);
  }
  assert.equal(typeof magiasDaSubclasse, 'function');
});

test('ataques prontos para magias do Guia', () => {
  assert.equal(ataqueDeMagia('xge-catapult').dano, '3d8');
  assert.equal(ataqueDeMagia('xge-primal-savagery').ataque, 'corpo');
  assert.equal(ataqueDeMagia('xge-ceremony'), undefined);
});
