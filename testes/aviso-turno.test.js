// Aviso de turno (js/sessao/aviso-turno.js): a escolha guardada no aparelho.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const guardado = new Map();
globalThis.localStorage = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k) };
const { prefAviso, salvarPrefAviso, vibra } = await import('../js/sessao/aviso-turno.js');

test('o som nasce ligado onde o aparelho não vibra, e a escolha da pessoa vale', () => {
  assert.equal(vibra(), false); // o Node não vibra, como o iPhone
  assert.deepEqual(prefAviso(), { ligado: true, som: true, tela: true });
  salvarPrefAviso({ som: false });
  assert.deepEqual(prefAviso(), { ligado: true, som: false, tela: true });
  salvarPrefAviso({ ligado: false });
  assert.deepEqual(prefAviso(), { ligado: false, som: false, tela: true });
  guardado.set('ficha-dnd:aviso-turno', 'torto');
  assert.deepEqual(prefAviso(), { ligado: true, som: true, tela: true });
});
