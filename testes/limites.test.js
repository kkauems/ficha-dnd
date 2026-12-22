import test from 'node:test';
import assert from 'node:assert/strict';
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
const { limitarNumero } = await import('../js/nucleo/utilidades.js');

const nivel = { min: '1', max: '20', inteiro: true };

test('limitarNumero: dentro dos limites passa direto', () => {
  assert.equal(limitarNumero(9, nivel), 9);
  assert.equal(limitarNumero(20, nivel, true), 20);
});

test('limitarNumero: fora dos limites é ignorado enquanto digita e corrigido ao terminar', () => {
  assert.equal(limitarNumero(25, nivel), null);
  assert.equal(limitarNumero(0, nivel), null);
  assert.equal(limitarNumero(25, nivel, true), 20);
  assert.equal(limitarNumero(0, nivel, true), 1);
  assert.equal(limitarNumero(-5, { min: '1', max: '30', inteiro: true }, true), 1);
  assert.equal(limitarNumero(99, { min: '1', max: '30', inteiro: true }, true), 30);
});

test('limitarNumero: inteiro arredonda ao terminar; decimal e sem limites ficam como estão', () => {
  assert.equal(limitarNumero(1.5, nivel), null);
  assert.equal(limitarNumero(4.4, nivel, true), 4);
  assert.equal(limitarNumero(2.5, { min: '0', inteiro: false }), 2.5);
  assert.equal(limitarNumero(-3, {}), -3);
  assert.equal(limitarNumero(-3, { min: '0' }, true), 0);
});
