// Turno do jogador na sessão ao vivo: js/sessao/turno.js e as ações de mover e terminar.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { alcance, andado, metrosDe, movimento } = await import('../js/sessao/turno.js');
const { lerAcao } = await import('../js/sessao/acoes.js');

const mapa = { col: 10, lin: 5, nevoa: null, pecas: { eu: [1, 1, 1], gob: [4, 1, 1] } };

test('o movimento conta 1,5 m por quadrado, para na névoa e não termina em cima de ninguém', () => {
  assert.deepEqual(movimento(mapa, 'eu', [3, 3], 9), { casa: [3, 3], passos: 2 });
  assert.match(movimento(mapa, 'eu', [9, 1], 9).erro, /Longe demais/);
  assert.match(movimento(mapa, 'eu', [4, 1], 9).erro, /ocupada/);
  assert.equal(movimento(mapa, 'eu', [1, 1], 9).erro, '');
  const nevoa = [...'1'.repeat(50)]; nevoa[1 * 10 + 2] = '0';
  assert.match(movimento({ ...mapa, nevoa: nevoa.join('') }, 'eu', [3, 1], 9).erro, /névoa/);
});

test('o que já andou: só os movimentos desta vez que o mestre não recusou', () => {
  const m = (x) => ({ tipo: 'mover', rodada: 1, alvo: 'eu', passos: 2, res: '', ...x });
  assert.equal(andado([m(), m({ res: 'Andou 3 m' }), m({ res: 'Não moveu: o mestre desfez' }), m({ rodada: 2 })], 1, 'eu', 1.5), 7.5);
  assert.deepEqual([metrosDe('9 m'), metrosDe('7,5 m'), metrosDe(''), metrosDe(12)], [9, 7.5, 9, 12]);
});

test('mover e terminar o turno são conferidos ao chegar', () => {
  const base = { id: 'a', alvo: 'eu', nome: 'Mover', rodada: 2 };
  assert.deepEqual(lerAcao({ ...base, tipo: 'mover', casa: [3, -4], passos: 2 }).casa, [3, 0]);
  assert.equal(lerAcao({ ...base, tipo: 'mover' }), null);
  assert.equal(lerAcao({ ...base, tipo: 'fim' }).rodada, 2);
  assert.ok(!('tipo' in lerAcao({ ...base, tipo: 'qualquer' })));
});

test('mesa cheia: ação já resolvida não sai da memória do mestre', async () => {
  const { juntarAcao, LIMITE_ACOES } = await import('../js/sessao/acoes.js');
  let lista = [];
  for (let n = 0; n < LIMITE_ACOES; n++) for (const conta of ['a', 'b', 'c', 'd', 'e', 'f']) lista = juntarAcao(lista, { conta, id: `${conta}${n}` });
  assert.equal(lista.length, 6 * LIMITE_ACOES);
  for (let n = 0; n < LIMITE_ACOES * 2; n++) lista = juntarAcao(lista, { conta: 'a', id: `novo${n}` });
  assert.equal(lista.filter((x) => x.conta === 'a').length, LIMITE_ACOES * 2);
  assert.equal(lista.filter((x) => x.conta === 'b').length, LIMITE_ACOES);
});

test('alcance: só casas livres, fora da névoa e dentro do movimento', () => {
  const mapa = { col: 8, lin: 5, nevoa: null, pecas: { eu: [1, 1, 1], outro: [2, 1, 1] } };
  const tem = (casas, x, y) => casas.some(([a, b]) => a === x && b === y);
  const casas = alcance(mapa, 'eu', 3);
  assert.ok(tem(casas, 3, 3));
  assert.ok(!tem(casas, 4, 1), 'longe demais');
  assert.ok(!tem(casas, 2, 1), 'ocupada');
  assert.ok(!tem(casas, 1, 1), 'a própria casa');
  mapa.nevoa = [...'1'.repeat(40)].map((c, i) => (i % 8 >= 3 ? '0' : c)).join('');
  assert.ok(!tem(alcance(mapa, 'eu', 3), 3, 3), 'névoa');
  assert.deepEqual(alcance(mapa, 'eu', 0), []);
});
