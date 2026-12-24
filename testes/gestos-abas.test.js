import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vizinha, direcaoDoArraste, dentroDaBorda } from '../js/ui/gestos-abas-contas.js';

test('deslizar vai para a aba ao lado e para nas pontas', () => {
  const abas = ['ficha', 'pericias', 'combate'];
  assert.equal(vizinha(abas, 'ficha', 1), 'pericias');
  assert.equal(vizinha(abas, 'combate', -1), 'pericias');
  assert.equal(vizinha(abas, 'ficha', -1), null);
  assert.equal(vizinha(abas, 'combate', 1), null);
  assert.equal(vizinha(abas, 'outra', 1), null);
});

test('só arrasto rápido e de lado troca de aba', () => {
  assert.equal(direcaoDoArraste(-120, 10, 200), 1);
  assert.equal(direcaoDoArraste(120, -10, 200), -1);
  assert.equal(direcaoDoArraste(-40, 0, 200), 0);
  assert.equal(direcaoDoArraste(-120, 90, 200), 0);
  assert.equal(direcaoDoArraste(-120, 0, 900), 0);
  assert.equal(dentroDaBorda(10, 390), true);
  assert.equal(dentroDaBorda(380, 390), true);
  assert.equal(dentroDaBorda(200, 390), false);
});
