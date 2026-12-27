import test from 'node:test';
import assert from 'node:assert/strict';
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';

const { ehPrimeiraVisita } = await import('../js/ui/tour.js');
const branca = { nome: '', racaId: '', classes: [{ classe: '' }] };
const base = { visto: false, hash: false, fichas: [branca], mestre: false };

test('boas-vindas só para quem chega sem nada no aparelho', () => {
  assert.equal(ehPrimeiraVisita(base), true);
  assert.equal(ehPrimeiraVisita({ ...base, fichas: [] }), true);
});

test('quem já viu, chegou por outro link, é mestre ou tem ficha não recebe', () => {
  assert.equal(ehPrimeiraVisita({ ...base, visto: true }), false);
  assert.equal(ehPrimeiraVisita({ ...base, hash: true }), false);
  assert.equal(ehPrimeiraVisita({ ...base, mestre: true }), false);
  assert.equal(ehPrimeiraVisita({ ...base, fichas: [branca, { ...branca, nome: 'Lia' }] }), false);
});
