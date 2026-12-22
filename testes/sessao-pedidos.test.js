// Pedidos do mestre na sessão ao vivo: js/sessao/pedidos.js e as respostas em rolagens.js.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { detalheDoPedido, fraseDoPedido, lerPedido, lerPedidos, nomeDoTeste, resultadoDoPedido, textoDosPedidos } = await import('../js/sessao/pedidos.js');
const { lerRespostas, textoDas } = await import('../js/sessao/rolagens.js');

const teste = { id: 'a1', tipo: 'teste', q: 'resist:des', modo: 'van', seg: true, em: 5 };

test('nomes e frases', () => {
  assert.deepEqual(['pericia:percepcao', 'resist:des', 'atributo:for', 'iniciativa', 'pericia:x', 'mod:for', 'constructor', undefined].map(nomeDoTeste),
    ['Percepção', 'Resistência de Destreza', 'Teste de Força', 'Iniciativa', '', '', '', '']);
  assert.deepEqual([teste, { tipo: 'dano', qtd: 28, dt: 'fogo' }, { tipo: 'dano', qtd: 3 }, { tipo: 'cura', qtd: 8 }, { tipo: 'temp', qtd: 5 }].map(fraseDoPedido),
    ['Resistência de Destreza', '28 de dano (fogo)', '3 de dano', '8 de cura', '5 PV temporários']);
  assert.equal(detalheDoPedido(teste), 'com vantagem · só o mestre vê');
});

test('o jogador não recebe a CD nem quem mais foi chamado', () => {
  const texto = textoDosPedidos([{ ...teste, cd: 17, conta: 'c1', nome: 'Lia', g: 'g1', resp: null }]);
  assert.deepEqual(JSON.parse(texto).l, [teste]);
  for (const segredo of ['17', 'c1', 'Lia', 'g1']) assert.ok(!texto.includes(segredo), segredo);
  assert.equal(lerPedidos(textoDosPedidos(Array.from({ length: 30 }, (_, i) => ({ ...teste, id: `p${i}` })))).at(-1).id, 'p29');
});

test('pedido torto não passa', () => {
  for (const ruim of [null, 3, {}, { id: 'a', tipo: 'dano', qtd: 0 }, { id: 'a', tipo: 'dano', qtd: -5 }, { id: 'a', tipo: 'cura', qtd: 'x' }, { id: 'a', tipo: 'apagar', qtd: 5 }, { id: 'a', tipo: 'teste', q: 'pericia:nada' }]) assert.equal(lerPedido(ruim), null);
  for (const ruim of ['', '[]', '{"l":3}', 'null']) assert.deepEqual(lerPedidos(ruim), []);
  assert.deepEqual(lerPedido({ id: 'a', tipo: 'dano', qtd: '7.9', dt: 'x'.repeat(99), cd: 3 }), { id: 'a', tipo: 'dano', em: 0, qtd: 7, dt: 'x'.repeat(30) });
});

test('respostas: vão só no documento que o mestre lê, e a CD é comparada por ele', () => {
  const p = [{ id: 'a1', f: 'sim', v: '15', n: 0, k: 2 }];
  assert.deepEqual(lerRespostas(textoDas([], true, p)), p);
  assert.ok(!textoDas([], false, p).includes('a1'));
  const r = (x) => resultadoDoPedido({ tipo: 'teste', cd: 15, ...x });
  assert.deepEqual(r({ resp: p[0] }), { texto: 'passou, 2ª rolagem', valor: '15', passou: true });
  assert.equal(r({ resp: { ...p[0], v: '14', k: 1 } }).texto, 'não passou');
  assert.equal(r({ cd: 0, resp: { ...p[0], n: 20, k: 1 } }).texto, '20 natural');
  assert.equal(r({}).texto, 'esperando');
  assert.equal(r({ resp: { f: 'nao' } }).texto, 'não rolou');
  assert.deepEqual(resultadoDoPedido({ tipo: 'dano', resp: { f: 'sim', v: '14' } }), { texto: 'levou', valor: '14', passou: null });
});
