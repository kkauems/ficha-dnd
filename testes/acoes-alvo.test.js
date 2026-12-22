// Ações com alvo na sessão ao vivo: js/sessao/acoes.js e o caminho nos documentos.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { julgarAtaque, lerAcao, lerAcoes, novaAcao } = await import('../js/sessao/acoes.js');
const { textoDas } = await import('../js/sessao/rolagens.js');
const { lerPedido, lerPedidos, textoDosPedidos, fraseDoPedido } = await import('../js/sessao/pedidos.js');

const base = { alvo: 'm1', alvoNome: 'Goblin', nome: 'Espada', acerto: '15', dano: '7' };

test('a ação é conferida, e o número em branco não vira zero', () => {
  const a = novaAcao(base);
  assert.deepEqual([a.acerto, a.dano, a.natural], [15, 7, 0]);
  assert.deepEqual([novaAcao({ ...base, acerto: '', dano: '' }).acerto, novaAcao({ ...base, dano: '' }).dano], [null, null]);
  assert.equal(lerAcao({ ...base }), null); // sem id
  for (const ruim of ['', 'x', '{"a":3}']) assert.deepEqual(lerAcoes(ruim), []);
});

test('a ação vai só no documento que o mestre lê', () => {
  const a = novaAcao(base);
  assert.deepEqual(lerAcoes(textoDas([], true, [], [a])), [a]);
  assert.ok(!textoDas([], false, [], [a]).includes(a.id));
});

test('acerto contra a CA, com 20 e 1 naturais', () => {
  const j = (x, ca = 15) => julgarAtaque(lerAcao({ id: 'a', ...base, ...x }), ca);
  assert.deepEqual([j({}), j({ acerto: 14 }), j({ acerto: 2, natural: 20 }), j({ acerto: 30, natural: 1 })], ['acertou', 'errou', 'acertou', 'errou']);
  assert.deepEqual([j({ acerto: '' }), j({}, ''), j({ acerto: '', certo: true })], [null, null, 'acertou']);
});

test('o resultado volta sem CA nem PV, e o pedido de acerto leva o alvo', () => {
  const doc = textoDosPedidos([], [], [{ id: 'a1', t: 'Errou', ca: 15 }]);
  assert.deepEqual(lerPedidos(doc).resultados, [{ id: 'a1', t: 'Errou' }]);
  const p = lerPedido({ id: 'p', tipo: 'teste', q: 'acerto', alvo: 'm1', alvoNome: 'Goblin', cd: 15 });
  assert.equal(fraseDoPedido(p), 'Rolagem de acerto em Goblin');
  assert.ok(!('cd' in p));
  assert.ok(!('alvo' in lerPedido({ id: 'p', tipo: 'teste', q: 'resist:des', alvo: 'm1' })));
});

const { curaNoCirculo } = await import('../js/magias/cura.js');

test('cura, condição e teste de resistência passam pela conferência', () => {
  const cura = novaAcao({ tipo: 'cura', alvo: 'c1', nome: 'Curar Ferimentos', qtd: '9' });
  assert.deepEqual([cura.tipo, cura.qtd], ['cura', 9]);
  assert.equal(novaAcao({ tipo: 'cond', alvo: 'm1', nome: 'Imobilizar', cond: 'paralisado' }).cond, 'paralisado');
  assert.equal(novaAcao({ tipo: 'cond', alvo: 'm1', nome: 'x', cond: 'inventada' }), null);
  const bola = novaAcao({ ...base, nome: 'Bola de Fogo', cd: 15, atr: 'des' });
  assert.deepEqual([bola.cd, bola.atr, bola.tipo], [15, 'des', undefined]);
});

test('dados de cura sobem com o círculo e levam o modificador', () => {
  assert.equal(curaNoCirculo('cure-wounds', 1, 1, 3), '1d8+3');
  assert.equal(curaNoCirculo('healing-word', 1, 3, -1), '3d4-1');
  assert.equal(curaNoCirculo('mass-cure-wounds', 5, 6, 0), '4d8');
  assert.equal(curaNoCirculo('fireball', 3, 3, 3), '');
});
