// Mapa na sessão ao vivo (js/sessao/mapa.js): o que os jogadores recebem e a leitura do que chega.
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { mapaAparece, naNevoa, comNevoa, montarMapa, lerMapa, lerImagem } = await import('../js/sessao/mapa.js');
const { novoMapa, colocar, ligarNevoa, pintarNevoa } = await import('../js/mapa/regras.js');

const mon = (uid, x = {}) => ({ uid, tipo: 'mon', ref: '', srd: 'goblin', nome: uid, ini: 12, ca: '15', pv: 7, pvMax: 7, cond: [], oculto: false, apelido: '', ...x });
const pj = (uid, ref) => ({ uid, tipo: 'pj', ref, nome: uid, ini: 10, ca: '', pv: 0, pvMax: 0, cond: [], oculto: false, apelido: '' });
function cena({ nevoa = false } = {}) {
  const mapa = novoMapa(10, 10);
  colocar(mapa, 'Lia', 1, 1); colocar(mapa, 'Goblin', 3, 1); colocar(mapa, 'Ogro', 7, 7, 2);
  mapa.fundo = 'm1';
  if (nevoa) { ligarNevoa(mapa); pintarNevoa(mapa, [0, 0], [4, 4], true); }
  return { mapa, ordem: [pj('Lia', 'p1'), mon('Goblin'), mon('Ogro', { apelido: 'Vulto', pv: 0, pvMax: 59 })] };
}
const montar = (c, x = {}) => montarMapa({ ...c, emCombate: true, contaDoCartao: (ref) => (ref === 'p1' ? 'c1' : ''), img: 5, ...x });

test('quando o mapa aparece: no combate por padrão, sempre ou nunca', () => {
  const { mapa } = cena();
  assert.equal(mapaAparece({ mapa, vez: null }), false);
  assert.equal(mapaAparece({ mapa, vez: 'Lia' }), true);
  assert.equal(mapaAparece({ mapa, vez: null }, 'sempre'), true);
  assert.equal(mapaAparece({ mapa, vez: 'Lia' }, 'nao'), false);
  assert.equal(mapaAparece({ mapa: null, vez: 'Lia' }, 'sempre'), false);
});

test('o mapa publicado leva posições, nome dado pelo mestre e quem caiu, sem PV nem CA', () => {
  const p = montar(cena());
  assert.deepEqual(p.pecas, { Lia: [1, 1, 1], Goblin: [3, 1, 1], Ogro: [7, 7, 2] });
  assert.deepEqual(p.quem, [
    { uid: 'Lia', tipo: 'pj', nome: 'Lia', conta: 'c1' }, { uid: 'Goblin', tipo: 'mon', nome: 'Goblin' }, { uid: 'Ogro', tipo: 'mon', nome: 'Vulto', caido: true },
  ]);
  for (const segredo of ['59', '"15"', 'pvMax', 'goblin']) assert.ok(!JSON.stringify(p).includes(segredo), segredo);
});

test('quem está na névoa ou escondido não vai no mapa nem na ordem', () => {
  const c = cena({ nevoa: true });
  assert.deepEqual(c.ordem.map((x) => naNevoa(c.mapa, x)), [false, false, true]);
  assert.deepEqual(comNevoa(c.mapa, c.ordem).map((x) => x.oculto), [false, false, true]);
  assert.equal(c.ordem[2].oculto, false); // o combate do mestre não muda
  assert.ok(!JSON.stringify(montar(c)).includes('Ogro'));
  c.ordem[1].oculto = true;
  assert.deepEqual(Object.keys(montar(c).pecas), ['Lia']);
  // Personagem coberto continua visível para o grupo.
  colocar(c.mapa, 'Lia', 9, 0);
  assert.equal(naNevoa(c.mapa, c.ordem[0]), false);
});

test('fora do combate só vão as peças do grupo', () => {
  const p = montar(cena(), { emCombate: false });
  assert.deepEqual(Object.keys(p.pecas), ['Lia']);
  assert.ok(!JSON.stringify(p).includes('Goblin'));
});

test('leitura: confere o que chega e devolve null sem mapa', () => {
  const lido = lerMapa(JSON.stringify(montar(cena({ nevoa: true }))));
  assert.equal(lido.mapa.col, 10);
  assert.equal(lido.mapa.nevoa.length, 100);
  assert.deepEqual([lido.base, lido.img, lido.quem.length], ['m1', 5, 2]);
  assert.equal(lerMapa(JSON.stringify(montar(cena()))).quem[2].pv, 0);
  for (const ruim of ['', 'x', '{}', 'null', '[]']) assert.equal(lerMapa(ruim), null);
  const torto = lerMapa(JSON.stringify({ col: 9999, lin: 'a', pecas: { a: [500, -3, 90], b: 'x' }, quem: [{ uid: 'a', nome: 1 }, { uid: 'zzz' }, null] }));
  assert.deepEqual([torto.mapa.col, torto.mapa.pecas.a, torto.quem.length], [60, [56, 0, 4], 1]);
});

test('imagem recebida: só JPEG em texto', () => {
  assert.equal(lerImagem('data:image/jpeg;base64,/9j/4AAQ'), 'data:image/jpeg;base64,/9j/4AAQ');
  for (const ruim of ['', undefined, 'data:image/svg+xml;base64,PHN2Zz4=', 'https://exemplo.com/a.jpg', 'data:image/jpeg;base64,"><b>']) assert.equal(lerImagem(ruim), '');
});
