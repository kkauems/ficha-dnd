// Pedidos do mestre na sessão ao vivo: js/sessao/pedidos.js e as respostas em rolagens.js.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { detalheDoPedido, fraseDoPedido, lerPedido, lerPedidos, nomeDoTeste, resultadoDoPedido, textoDosPedidos } = await import('../js/sessao/pedidos.js');
const { lerRespostas, textoDas } = await import('../js/sessao/rolagens.js');
const { dividirMoedas, lerEntrega, lerPista, receberEntrega } = await import('../js/sessao/entregas.js');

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
  assert.equal(lerPedidos(textoDosPedidos(Array.from({ length: 30 }, (_, i) => ({ ...teste, id: `p${i}` })))).pedidos.at(-1).id, 'p29');
});

test('pedido torto não passa', () => {
  for (const ruim of [null, 3, {}, { id: 'a', tipo: 'dano', qtd: 0 }, { id: 'a', tipo: 'dano', qtd: -5 }, { id: 'a', tipo: 'cura', qtd: 'x' }, { id: 'a', tipo: 'apagar', qtd: 5 }, { id: 'a', tipo: 'teste', q: 'pericia:nada' }]) assert.equal(lerPedido(ruim), null);
  for (const ruim of ['', '[]', '{"l":3}', 'null']) assert.deepEqual(lerPedidos(ruim), { pedidos: [], pistas: [], resultados: [] });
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

test('entregas: tudo o que chega é conferido, e o dinheiro se divide sem sumir', () => {
  const pocao = { nome: ' Poção de cura ', qtd: '2', peso: 0.25, descricao: 'Recupera 2d4+2.\nUm frasco.', magico: 1, bonus: { ca: 500, ataque: '"><img', alcance: 'x', ataques: ['a'] } };
  const e = lerEntrega({ moedas: { po: '12.9', pc: -3, pl: 1e12 }, itens: [pocao, { nome: '  ' }, null] });
  assert.deepEqual([e.moedas.po, e.moedas.pc, e.moedas.pl, e.itens.length], [12, 0, 999999, 1]);
  assert.deepEqual([e.itens[0].nome, e.itens[0].qtd, e.itens[0].bonus.ca, e.itens[0].bonus.ataque, e.itens[0].bonus.alcance, e.itens[0].bonus.ataques],
    ['Poção de cura', 2, 99, 'img', 'todos', []]);
  assert.equal(lerEntrega({ moedas: {}, itens: [] }), null);
  const p = lerPedido({ id: 'x', tipo: 'item', moedas: { po: 3 }, itens: [pocao] });
  assert.equal(fraseDoPedido(p), '3 PO, Poção de cura ×2');
  assert.equal(detalheDoPedido(p), 'Recupera 2d4+2.');
  const { cada, sobra } = dividirMoedas({ po: 100, pp: 2 }, 3);
  assert.deepEqual([cada.po, sobra.po, cada.pp, sobra.pp], [33, 1, 0, 2]);
  const f = { moedas: { po: '5' }, inventario: [] };
  receberEntrega(f, e);
  assert.equal(f.moedas.po, 17);
  assert.ok(f.inventario[0].uid && f.inventario[0].nome === 'Poção de cura' && !f.inventario[0].sintonizado);
  assert.equal(resultadoDoPedido({ tipo: 'item', resp: { f: 'nao' } }).texto, 'não pegou');
  assert.equal(resultadoDoPedido({ tipo: 'item', resp: { f: 'sim' } }).texto, 'pegou');
});

test('cartas e pistas: só o que o app conhece, e no máximo dez', () => {
  assert.deepEqual(lerPista({ id: 'a/../b', t: '', x: 'oi', extra: 1 }), { id: 'ab', t: 'Pista', x: 'oi', img: false, em: 0 });
  assert.equal(lerPista({ id: 'a', t: 'vazia' }), null);
  const doc = textoDosPedidos([], Array.from({ length: 14 }, (_, i) => ({ id: `p${i}`, t: `${i}`, x: 'x'.repeat(9000), para: ['c1'], vistas: ['c1'] })));
  assert.equal(lerPedidos(doc).pistas.length, 10);
  assert.ok(doc.length < 100_000, 'cabe no documento de avisos');
  assert.ok(!doc.includes('vistas') && !doc.includes('para'));
});

test('o que o mestre faz entra direto na ficha, uma vez só, e dá para desfazer', async () => {
  const guardado = new Map();
  globalThis.localStorage = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k) };
  const falso = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : falso()), apply: () => falso(), set: () => true });
  Object.assign(document, { createElement: falso, body: falso(), querySelector: () => null });
  globalThis.window ??= { dispatchEvent() {}, matchMedia: () => ({ matches: true }) };
  const E = await import('../js/nucleo/estado.js');
  const { fichaNova } = await import('../js/regras.js');
  const { entrarNaFicha } = await import('../js/sessao/do-mestre.js');
  E.definirFicha(fichaNova());
  const ficha = E.ficha;
  Object.assign(ficha.pv, { max: 20, atual: 8, temp: 3 });
  ficha.concentracao = 'Bênção';
  const dano = lerPedido({ id: 'd1', tipo: 'dano', qtd: 15 });
  assert.deepEqual(entrarNaFicha(dano), { f: 'sim', v: '15' });
  assert.deepEqual([ficha.pv.atual, ficha.pv.temp, ficha.concentracao], [0, 0, '']);
  assert.ok(ficha.condicoes.includes('inconsciente'));
  entrarNaFicha(dano); // de novo: não soma
  assert.equal(ficha.doMestre.filter((r) => r.id === 'd1').length, 1);
  entrarNaFicha(lerPedido({ id: 'd1x', tipo: 'desfaz', ref: 'd1' }));
  assert.deepEqual([ficha.pv.atual, ficha.pv.temp, ficha.concentracao, ficha.condicoes], [8, 3, 'Bênção', []]);
  // desfeito antes de chegar: não entra depois
  entrarNaFicha(lerPedido({ id: 'd2x', tipo: 'desfaz', ref: 'd2' }));
  entrarNaFicha(lerPedido({ id: 'd2', tipo: 'dano', qtd: 5 }));
  assert.equal(ficha.pv.atual, 8);
  entrarNaFicha(lerPedido({ id: 'c1', tipo: 'cond', cond: 'envenenado', on: true }));
  assert.deepEqual(ficha.condicoes, ['envenenado']);
  entrarNaFicha(lerPedido({ id: 'i1', tipo: 'item', moedas: { po: 4 }, itens: [{ nome: 'Corda' }] }));
  assert.equal(ficha.inventario.at(-1).nome, 'Corda');
  entrarNaFicha(lerPedido({ id: 'i1x', tipo: 'desfaz', ref: 'i1' }));
  assert.ok(!ficha.inventario.some((x) => x.nome === 'Corda'));
});

test('descanso pedido pelo mestre: o longo entra direto e desfazer volta só o que ele mudou', async () => {
  const E = await import('../js/nucleo/estado.js');
  const { fichaNova } = await import('../js/regras.js');
  const { entrarNaFicha } = await import('../js/sessao/do-mestre.js');
  const { esperaPessoa } = await import('../js/sessao/pedidos.js');
  const longo = lerPedido({ id: 'l1', tipo: 'desc', longo: 1 });
  assert.deepEqual(longo, { id: 'l1', tipo: 'desc', em: 0, longo: true });
  assert.deepEqual([longo, { ...longo, longo: false }].map(fraseDoPedido), ['Descanso longo', 'Descanso curto']);
  assert.deepEqual([longo, { ...longo, longo: false }].map(esperaPessoa), [false, true]);
  E.definirFicha(fichaNova());
  const ficha = E.ficha;
  Object.assign(ficha.pv, { max: 20, atual: 5, temp: 4 });
  ficha.exaustao = 2;
  ficha.magia.espacos[0].usados = 2;
  ficha.recursos = [{ uid: 'r1', nome: 'Fúria', usados: 1, max: 2, recarga: 'longo' }];
  assert.equal(entrarNaFicha(longo).f, 'sim');
  assert.deepEqual([ficha.pv.atual, ficha.pv.temp, ficha.exaustao, ficha.magia.espacos[0].usados, ficha.recursos[0].usados], [20, 0, 1, 0, 0]);
  ficha.magia.espacos[0].usados = 1; // gasto depois do descanso: fica
  entrarNaFicha(lerPedido({ id: 'l1x', tipo: 'desfaz', ref: 'l1' }));
  assert.deepEqual([ficha.pv.atual, ficha.pv.temp, ficha.exaustao, ficha.magia.espacos[0].usados, ficha.recursos[0].usados], [5, 4, 2, 1, 1]);
  ficha.pv.atual = 0;
  assert.equal(entrarNaFicha(lerPedido({ id: 'l2', tipo: 'desc', longo: true })).f, 'nao');
  assert.equal(resultadoDoPedido({ tipo: 'desc', resp: { f: 'sim', v: '7' } }).valor, '+7 PV');
  assert.equal(resultadoDoPedido({ tipo: 'desc', resp: { f: 'nao', v: 'desfeito' } }).texto, 'desfez o descanso');
});
