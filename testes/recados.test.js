import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { LIMITE_RECADOS, TAMANHO_RECADO, lerRecados, novoRecado } = await import('../js/sessao/recados.js');
const { textoDas } = await import('../js/sessao/rolagens.js');
const { lerPedidos, textoDosPedidos } = await import('../js/sessao/pedidos.js');

test('o recado só vai no documento que o mestre lê', () => {
  const r = novoRecado('  roubar a bolsa  ');
  assert.equal(r.t, 'roubar a bolsa');
  assert.deepEqual(lerRecados(textoDas([], true, [], [], [r])), [r]);
  assert.ok(!textoDas([], false, [], [], [r]).includes('bolsa'));
});

test('recado vazio, comprido ou torto', () => {
  assert.equal(novoRecado('   '), null);
  assert.equal(novoRecado('x'.repeat(999)).t.length, TAMANHO_RECADO);
  for (const ruim of ['', '{"m":3}', 'null', '{"m":[null,{},{"id":"a","t":""}]}']) assert.deepEqual(lerRecados(ruim), []);
  const muitos = Array.from({ length: 9 }, (_, i) => ({ id: `m${i}`, t: 'a' }));
  assert.equal(lerRecados(JSON.stringify({ m: muitos })).length, LIMITE_RECADOS);
});

test('o "lido" volta nos avisos de quem mandou', () => {
  assert.deepEqual(lerPedidos(textoDosPedidos([], [], [], ['m1'])).lidos, ['m1']);
  assert.equal(lerPedidos(textoDosPedidos([])).lidos, undefined);
});
