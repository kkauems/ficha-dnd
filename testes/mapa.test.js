// Testes do mapa quadriculado (js/mapa/regras.js): tamanho, peças, distância, névoa e o que os jogadores recebem.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  novoMapa, normalizarMapa, redimensionar, colocar, vagaLivre, porTodos, tirarSemDono, ladoDoTamanho, distancia, metros,
  ligarNevoa, pintarNevoa, coberto, caminhoNevoa, noCirculo, mapaPublico,
} from '../js/mapa/regras.js';
import { htmlMapa, htmlPeca } from '../js/mapa/desenho.js';

globalThis.sessionStorage ??= globalThis.localStorage;
const { M, acoes, desenhos } = await import('../js/mestre/estado.js');
await import('../js/mestre.js');
const { normalizarCamp } = await import('../js/mestre/dados.js');

const comb = (uid, tipo, extra = {}) => ({ uid, tipo, nome: uid, pv: 7, pvMax: 7, ...extra });

test('normalizarMapa corrige limites, descarta peças inválidas e névoa de outro tamanho', () => {
  assert.equal(normalizarMapa(null), null);
  const m = normalizarMapa({ col: 500, lin: 1, fundo: 5, nevoa: '101', pecas: { a: [3, 2], b: ['x', 1], c: [99, 99, 2], d: null } });
  assert.deepEqual([m.col, m.lin, m.fundo, m.nevoa], [60, 5, '5', null]);
  assert.deepEqual(m.pecas, { a: [3, 2, 1], c: [58, 3, 2] });
});

test('tamanho da criatura vira quadrados', () => {
  assert.deepEqual(['Miúdo', 'Médio', 'Grande', 'Enorme', 'Imenso', undefined].map(ladoDoTamanho), [1, 1, 2, 3, 4, 1]);
});

test('colocar não deixa a peça sair do mapa', () => {
  const m = novoMapa(10, 8);
  colocar(m, 'a', 20, -3, 3);
  assert.deepEqual(m.pecas.a, [7, 0, 3]);
  colocar(m, 'a', 2, 2); // sem dizer o lado, continua com o que tinha
  assert.deepEqual(m.pecas.a, [2, 2, 3]);
});

test('vagaLivre acha o quadrado livre mais perto, contando peças grandes', () => {
  const m = novoMapa(10, 8);
  colocar(m, 'ogro', 4, 4, 2);
  const [x, y] = vagaLivre(m, 1, [5, 5]);
  assert.ok(!(x >= 4 && x <= 5 && y >= 4 && y <= 5));
  assert.equal(distancia([5, 5], [x, y]), 1);
  assert.deepEqual(vagaLivre(m, 1, [0, 0]), [0, 0]);
});

test('porTodos põe personagens de um lado e inimigos do outro, sem sobrepor nem mexer em quem já está', () => {
  const m = novoMapa(12, 8);
  colocar(m, 'p1', 6, 6);
  const lista = [comb('p1', 'pj'), comb('p2', 'pj'), comb('g1', 'mon'), comb('g2', 'mon'), comb('o', 'mon', { lado: 2 })];
  porTodos(m, lista, (x) => x.lado || 1);
  assert.deepEqual(m.pecas.p1, [6, 6, 1]);
  assert.ok(m.pecas.p2[0] < 6 && m.pecas.g1[0] >= 6);
  assert.equal(m.pecas.o[2], 2);
  const casas = new Set();
  for (const [x, y, l] of Object.values(m.pecas)) for (let i = 0; i < l; i++) for (let j = 0; j < l; j++) { const k = `${x + i},${y + j}`; assert.ok(!casas.has(k), k); casas.add(k); }
});

test('tirarSemDono remove a peça de quem saiu do combate', () => {
  const m = novoMapa();
  colocar(m, 'a', 1, 1); colocar(m, 'b', 2, 2);
  tirarSemDono(m, [comb('b', 'mon')]);
  assert.deepEqual(Object.keys(m.pecas), ['b']);
});

test('distância em quadrados conta a diagonal como um, e vira metros', () => {
  assert.equal(distancia([1, 1], [4, 3]), 3);
  assert.equal(metros(3), '4,5 m');
  assert.equal(metros(4), '6 m');
});

test('névoa: liga tudo coberto, revela e cobre retângulos em qualquer sentido', () => {
  const m = novoMapa(6, 5);
  assert.equal(coberto(m, 0, 0), false, 'desligada não cobre nada');
  ligarNevoa(m);
  assert.ok(coberto(m, 5, 4));
  pintarNevoa(m, [3, 2], [1, 1], true);
  assert.deepEqual([coberto(m, 1, 1), coberto(m, 3, 2), coberto(m, 0, 1), coberto(m, 4, 2)], [false, false, true, true]);
  pintarNevoa(m, [2, 1], [99, 1], false);
  assert.deepEqual([coberto(m, 1, 1), coberto(m, 2, 1)], [false, true]);
  assert.equal(m.nevoa.length, 30);
});

test('redimensionar guarda o que já foi revelado e traz as peças para dentro', () => {
  const m = novoMapa(6, 5);
  ligarNevoa(m);
  pintarNevoa(m, [1, 1], [1, 1], true);
  colocar(m, 'a', 5, 4);
  redimensionar(m, 8, 5);
  assert.deepEqual([m.col, m.lin, m.nevoa.length, coberto(m, 1, 1), coberto(m, 7, 0)], [8, 5, 40, false, true]);
  redimensionar(m, 5, 5);
  assert.deepEqual(m.pecas.a, [4, 4, 1]);
});

test('caminhoNevoa junta quadrados cobertos vizinhos da mesma linha', () => {
  const m = novoMapa(5, 5);
  assert.equal(caminhoNevoa(m), '');
  ligarNevoa(m);
  pintarNevoa(m, [0, 1], [4, 4], true);
  pintarNevoa(m, [2, 0], [2, 0], true);
  assert.equal(caminhoNevoa(m), 'M0 0h2v1h-2zM3 0h2v1h-2z');
});

test('noCirculo pega quem tem o centro dentro do raio', () => {
  const m = novoMapa(20, 20);
  colocar(m, 'dentro', 11, 10); colocar(m, 'borda', 14, 10); colocar(m, 'fora', 15, 10); colocar(m, 'grande', 13, 9, 2);
  assert.deepEqual(noCirculo(m, [10.5, 10.5], 4).sort(), ['borda', 'dentro', 'grande']);
});

test('mapaPublico não leva peça oculta nem inimigo na névoa, e nunca o id da imagem', () => {
  const m = novoMapa(10, 10);
  m.fundo = 'img1';
  const lista = [comb('pj', 'pj'), comb('visto', 'mon'), comb('escuro', 'mon'), comb('oculto', 'mon', { oculto: true }), comb('beira', 'mon')];
  colocar(m, 'pj', 8, 8); colocar(m, 'visto', 1, 1); colocar(m, 'escuro', 9, 9); colocar(m, 'oculto', 2, 2); colocar(m, 'beira', 3, 3, 2);
  colocar(m, 'fantasma', 0, 0); // já saiu do combate
  ligarNevoa(m);
  pintarNevoa(m, [0, 0], [3, 3], true);
  const p = mapaPublico(m, lista);
  assert.deepEqual(Object.keys(p.pecas).sort(), ['beira', 'pj', 'visto']);
  assert.equal(p.fundo, true);
  assert.equal(p.nevoa, m.nevoa);
  assert.equal(mapaPublico(null, lista), null);
  m.nevoa = null;
  assert.deepEqual(Object.keys(mapaPublico(m, lista).pecas).sort(), ['beira', 'escuro', 'pj', 'visto']);
});

test('desenho para o jogador: sem botões, sem PV e sem o que só o mestre sabe', () => {
  const m = novoMapa(10, 10);
  const lista = [comb('Lia', 'pj'), comb('Goblin <2>', 'mon', { pv: 3 })];
  for (const x of lista) colocar(m, x.uid, 1, 1);
  const leitura = htmlMapa(m, lista, { leitura: true, vez: 'Lia' });
  assert.ok(!/<button|data-m=|PV|mapa-pv/.test(leitura));
  assert.ok(leitura.includes('Goblin &lt;2&gt;') && !leitura.includes('<2>'));
  const mestre = htmlMapa(m, lista, {});
  assert.ok(mestre.includes('PV 3 de 7') && mestre.includes('data-m="painel"'));
});

test('mestre: o mapa é salvo com a campanha, aparece na mesa e fica depois de encerrar o combate', async () => {
  M.ctx = { render() {} };
  M.monstros = [{ id: 'ogre', tam: 'Grande' }];
  M.camp = normalizarCamp({ pjs: [{ uid: 'p', nome: 'Lia' }], combate: { lista: [{ uid: 'c', tipo: 'pj', ref: 'p', nome: 'Lia' }, { uid: 'o', tipo: 'mon', srd: 'ogre', nome: 'Ogro', pv: 59, pvMax: 59 }] } });
  assert.equal(M.camp.combate.mapa, null);
  acoes['mapa-novo']();
  await acoes['mapa-por-todos']();
  assert.equal(M.camp.combate.mapa.pecas.o[2], 2, 'criatura grande ocupa 2×2');
  assert.deepEqual(normalizarCamp(JSON.parse(JSON.stringify(M.camp))).combate.mapa, M.camp.combate.mapa);
  M.larga = true;
  M.visao = 'mapa';
  try {
    acoes['mapa-nevoa']({ dataset: { v: 'ligar' } });
    acoes['mapa-ajustes']();
    for (const area of [null, new Set(['o'])]) {
      M.area = area;
      const html = desenhos.combate();
      for (const [, nome] of html.matchAll(/data-m="([^"]+)"/g)) assert.ok(acoes[nome], `ação ${nome}`);
      assert.ok(html.includes('mapa-quadro') && html.includes('os jogadores não veem') && !/undefined|NaN/.test(html));
    }
  } finally { M.larga = false; M.visao = 'cartoes'; M.area = null; }
});

test('a peça diz em palavras quem é a vez, quem está marcado e quem caiu', () => {
  const rotulo = (x, op) => htmlPeca(x, [0, 0, 1], op).match(/aria-label="([^"]*)"/)[1];
  const g = { uid: 'g', tipo: 'mon', nome: 'Goblin 2', pv: 3, pvMax: 7 };
  assert.equal(rotulo(g, { vez: 'g', marcados: new Set(['g']) }), 'Goblin 2, na vez, marcado, PV 3 de 7');
  assert.equal(rotulo({ ...g, pv: 0, oculto: true }), 'Goblin 2, fora de combate, PV 0 de 7, os jogadores não veem');
  assert.equal(rotulo({ ...g, oculto: true }, { leitura: true, vez: 'g' }), 'Goblin 2, na vez', 'na tela do jogador, sem PV');
});
