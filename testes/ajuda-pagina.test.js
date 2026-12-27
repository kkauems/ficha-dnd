import './apoio/dom-minimo.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { GRUPOS } from '../js/ui/ordem.js';
import * as fichaPt from '../js/ajuda/ficha-pt.js';
import * as fichaEn from '../js/ajuda/ficha-en.js';
import * as mestrePt from '../js/ajuda/mestre-pt.js';
import * as mestreEn from '../js/ajuda/mestre-en.js';

const ids = (t) => Object.keys(t.PAGINAS).sort();

test('toda página da ficha tem ajuda, em português e inglês', () => {
  const abas = Object.values(GRUPOS).flat().map(([id]) => id).sort();
  assert.deepEqual(ids(fichaPt), abas);
  assert.deepEqual(ids(fichaEn), abas);
});

test('toda página do mestre tem ajuda, em português e inglês', () => {
  const abas = ['ajustes', 'campanha', 'combate', 'diario', 'grupo', 'guia', 'mundo', 'preparo', 'referencia'];
  assert.deepEqual(ids(mestrePt), abas);
  assert.deepEqual(ids(mestreEn), abas);
});
