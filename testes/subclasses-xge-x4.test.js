// Subclasses do Guia de Xanathar (etapa X4): ladino, feiticeiro e mago.
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { SUBCLASSES } = await import('../js/dados/subclasses.js');
const { HABILIDADES } = await import('../js/dados/carregar.js');

const XGE = 'Guia de Xanathar';
const ESPERADAS = {
  ladino: ['investigador', 'mestre-intriga', 'batedor', 'duelista'],
  feiticeiro: ['alma-divina', 'magia-sombras', 'feiticaria-tempestade'],
  mago: ['magia-guerra'],
};

test('subclasses X4 existem, levam a fonte e têm níveis válidos', () => {
  for (const [classe, ids] of Object.entries(ESPERADAS)) {
    for (const id of ids) {
      const s = SUBCLASSES[classe].find((x) => x.id === id);
      assert.ok(s, `${classe}/${id}`);
      assert.equal(s.fonte, XGE);
      assert.ok(s.caracteristicas.length >= 5);
      for (const [n] of s.caracteristicas) assert.ok(n >= 1 && n <= 20);
    }
  }
});

test('subclasses antigas continuam e ids não se repetem na classe', () => {
  assert.ok(SUBCLASSES.ladino.find((x) => x.id === 'ladrao'));
  assert.ok(SUBCLASSES.mago.find((x) => x.id === 'evocacao'));
  for (const lista of Object.values(SUBCLASSES)) assert.equal(new Set(lista.map((s) => s.id)).size, lista.length);
});

test('toda característica nova tem registro de habilidade', () => {
  for (const [classe, ids] of Object.entries(ESPERADAS)) {
    for (const id of ids) {
      for (const [, nome] of SUBCLASSES[classe].find((x) => x.id === id).caracteristicas) {
        assert.ok(HABILIDADES[nome], `sem registro: ${nome}`);
      }
    }
  }
});
