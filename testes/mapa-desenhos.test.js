// Desenhos no mapa (js/mapa/desenhos.js): formas do arraste, limpeza do que vem de fora e o que vai aos jogadores.
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { formaDoArraste, novoTraco, seguirTraco, medida, caminho, caixa, normalizarDesenhos, MAX_DESENHOS } = await import('../js/mapa/desenhos.js');
const { novoMapa, normalizarMapa, mapaPublico, ligarNevoa, pintarNevoa } = await import('../js/mapa/regras.js');
const { temPendencia } = await import('../js/mapa/rascunho.js');
const { montarMapa, lerMapa } = await import('../js/sessao/mapa.js');

test('o arraste vira uma área com tamanho em quadrados inteiros', () => {
  const c = formaDoArraste('circulo', 'vermelho', [2.1, 1.9], [6.2, 2]);
  assert.deepEqual(c.p, [[2, 2], [6, 2]]);
  assert.equal(medida(c), 4);
  assert.deepEqual(formaDoArraste('quadrado', 'azul', [5, 5], [2.2, 6]).p, [[5, 5], [2, 8]]);
  const cone = formaDoArraste('cone', 'verde', [0, 0], [4, 0]);
  assert.equal(caminho(cone), 'M0 0L4 2L4 -2z'); // largura na ponta = comprimento
  assert.deepEqual(caixa(formaDoArraste('linha', 'roxo', [1, 1], [7, 1])), [1, 0.5, 7, 1.5]);
  assert.equal(medida(formaDoArraste('linha', 'roxo', [1, 1], [1, 1])), 1); // nunca vazio
});

test('o traço livre ignora tremida e tem limite de pontos', () => {
  const t = novoTraco('branco', [1, 1]);
  seguirTraco(t, [1.01, 1]);
  assert.equal(t.p.length, 1);
  for (let i = 0; i < 500; i++) seguirTraco(t, [i % 2 ? 2 : 3, 1]);
  assert.equal(t.p.length, 150);
});

test('o que vem de fora só entra com forma, cor, números e id conferidos', () => {
  const bom = { id: 'ab"><x', t: 'circulo', c: 'azul', p: [[1, 1], [3, 1]] };
  const [d, ...resto] = normalizarDesenhos([bom, { ...bom, t: 'constructor' }, { ...bom, c: '"/>' }, { ...bom, p: [[1, '1'], [2, 2]] }, null]);
  assert.equal(resto.length, 0);
  assert.equal(d.id, 'abx');
  assert.equal(normalizarDesenhos(Array(100).fill(bom)).length, MAX_DESENHOS);
});

test('desenho vai aos jogadores depois de confirmado; todo na névoa, não sai', () => {
  const mapa = novoMapa(10, 10);
  mapa.desenhos = [{ id: 'a', ...formaDoArraste('circulo', 'azul', [2, 2], [3, 2]) }, { id: 'b', ...formaDoArraste('circulo', 'azul', [8, 8], [9, 8]) }];
  ligarNevoa(mapa);
  pintarNevoa(mapa, [0, 0], [4, 4], true);
  assert.deepEqual(mapaPublico(mapa, []).desenhos.map((d) => d.id), ['a']);
  assert.equal(temPendencia({ mapa, publicado: { ...mapa, desenhos: [] }, lista: [] }), true);
  const chegou = lerMapa(JSON.stringify(montarMapa({ mapa, ordem: [], emCombate: true, contaDoCartao: () => '', img: 0 })));
  assert.deepEqual(chegou.mapa.desenhos.map((d) => d.id), ['a']);
  assert.deepEqual(normalizarMapa({ col: 10, lin: 10 }).desenhos, []); // mapa salvo antes
});

test('retângulo tem lados independentes; linha e traço guardam a largura escolhida', () => {
  const r = formaDoArraste('retangulo', 'azul', [2, 2], [8.2, 0.9]);
  assert.deepEqual(r.p, [[2, 2], [8, 1]]);
  assert.equal(caminho(r), 'M2 2H8V1H2z');
  const l = formaDoArraste('linha', 'roxo', [1, 3], [7, 3], 2);
  assert.deepEqual(caixa(l), [1, 2, 7, 4]);
  assert.equal(normalizarDesenhos([l])[0].l, 2);
  assert.equal(novoTraco('branco', [1, 1], 3).l, 3);
  assert.equal(normalizarDesenhos([{ ...l, l: 99 }])[0].l, undefined);
});
