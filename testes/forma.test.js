import test from 'node:test';
import assert from 'node:assert/strict';
import { limitesForma, motivoForma, criarForma, normalizarForma, danoNaForma } from '../js/nucleo/forma.js';

const druida = (nivel, subclasse = '') => ({ classes: [{ uid: 'c', classe: 'druida', nivel, subclasse }] });
const fera = (nd, desloc = '9 m', tipo = 'besta', id = 'x') => ({ id, nome: 'Fera', tipo, nd, desloc, ca: 12, pv: 11, atr: { for: 14, des: 12, con: 12, int: 3, sab: 12, car: 6 }, acoes: [{ n: 'Mordida', acerto: 4, dano: '1d6+2', tipo: 'perfurante' }] });

test('limites por nível e Círculo da Lua', () => {
  assert.equal(limitesForma(druida(1)), null);
  assert.equal(limitesForma(druida(2)).ndMax, 0.25);
  assert.equal(limitesForma(druida(4)).ndMax, 0.5);
  assert.equal(limitesForma(druida(8)).ndMax, 1);
  assert.equal(limitesForma(druida(2, 'lua')).ndMax, 1);
  assert.equal(limitesForma(druida(12, 'lua')).ndMax, 4);
});

test('voo, natação, tipo e elementais', () => {
  assert.equal(motivoForma(fera(0.25), limitesForma(druida(2))), '');
  assert.ok(motivoForma(fera(1), limitesForma(druida(2))));
  assert.ok(motivoForma(fera(0, '6 m, natação 6 m'), limitesForma(druida(2))));
  assert.equal(motivoForma(fera(0, '6 m, natação 6 m'), limitesForma(druida(4))), '');
  assert.ok(motivoForma(fera(0, '3 m, voo 18 m'), limitesForma(druida(4))));
  assert.equal(motivoForma(fera(0, '3 m, voo 18 m'), limitesForma(druida(8))), '');
  assert.ok(motivoForma(fera(0, '9 m', 'humanoide'), limitesForma(druida(8))));
  assert.ok(motivoForma(fera(5, '27 m', 'elemental', 'air-elemental'), limitesForma(druida(10))));
  assert.equal(motivoForma(fera(5, '27 m', 'elemental', 'air-elemental'), limitesForma(druida(10, 'lua'))), '');
});

test('dano na forma: o excesso passa para o druida e a forma acaba', () => {
  const f = { forma: criarForma(fera(0.25)) };
  assert.equal(danoNaForma(f, 5), 0);
  assert.equal(f.forma.pv, 6);
  assert.equal(danoNaForma(f, 10), 4);
  assert.equal(f.forma, null);
});

test('forma salva é conferida', () => {
  assert.equal(normalizarForma(null), null);
  assert.equal(normalizarForma({ id: 'wolf' }), null);
  const f = normalizarForma({ ...criarForma(fera(0.25)), pv: 999 });
  assert.equal(f.pv, 11);
  assert.equal(f.acoes[0].dano, '1d6+2');
});
