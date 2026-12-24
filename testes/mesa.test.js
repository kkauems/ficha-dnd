import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { curaDaPocao } = await import('../js/abas/mesa-mais.js');

test('poção de cura: dados pelo nome', () => {
  assert.equal(curaDaPocao('Poção de cura'), '2d4+2');
  assert.equal(curaDaPocao('Poção de Cura Maior'), '4d4+4');
  assert.equal(curaDaPocao('Poção de cura superior'), '8d4+8');
  assert.equal(curaDaPocao('Poção de cura suprema'), '10d4+20');
  assert.equal(curaDaPocao('Poção de respirar na água'), '');
});
