import { test } from 'node:test';
import assert from 'node:assert/strict';
import './apoio/dom-minimo.js';

const { deveMostrar } = await import('../js/interface.js');

test('sem confirmações, ficam só erros, alertas, avisos com botão e essenciais', () => {
  assert.equal(deveMostrar('sucesso', 0, false, false), true);
  assert.equal(deveMostrar('sucesso', 0, false, true), false);
  assert.equal(deveMostrar('info', 0, undefined, true), false);
  assert.equal(deveMostrar('erro', 0, false, true), true);
  assert.equal(deveMostrar('aviso', 0, false, true), true);
  assert.equal(deveMostrar('sucesso', 1, false, true), true);
  assert.equal(deveMostrar('info', 0, true, true), true);
});
