// Cenas preparadas (js/mestre/cenas-regras.js): formato, ordem e o mapa que cada cena guarda.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const memoria = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
globalThis.sessionStorage ??= memoria();
globalThis.localStorage ??= memoria();

await import('../js/mestre.js');
const { normalizarCamp } = await import('../js/mestre/dados.js');
const { cenaAtual, cenaPorUid, moverCena, abrirMapaDaCena, guardarMapaDaCena, imagensDe } = await import('../js/mestre/cenas-regras.js');
const { pintarNevoa, ligarNevoa } = await import('../js/mapa/regras.js');

const camp = () => normalizarCamp({
  sessoes: [{ uid: 's', cenas: [
    { uid: 'a', t: 'Estrada', feita: true },
    { uid: 'b', t: 'Caverna', npcs: ['n1', '"><x'], mapa: { col: 10, lin: 10, fundo: 'img-b' } },
    { uid: 'c', t: 'Sala', mapa: { col: 12, lin: 8, fundo: 'img-c' } },
  ] }],
});

test('cena antiga ganha os campos novos e ids de fora são limpos', () => {
  const c = camp();
  const a = cenaPorUid(c, 'a');
  assert.deepEqual([a.notas, a.npcs, a.encontro, a.mapa], ['', [], '', null]);
  assert.deepEqual(cenaPorUid(c, 'b').npcs, ['n1', 'x']);
});

test('a cena atual é a primeira não feita e a ordem muda sem sair da lista', () => {
  const s = camp().sessoes[0];
  assert.equal(cenaAtual(s).uid, 'b');
  assert.equal(moverCena(s, 'a', -1), false);
  assert.equal(moverCena(s, 'c', -1), true);
  assert.deepEqual(s.cenas.map((x) => x.uid), ['a', 'c', 'b']);
  assert.equal(cenaAtual(s).uid, 'c');
});

test('trocar de mapa no meio do combate não revela quem estava na névoa', () => {
  const c = camp();
  abrirMapaDaCena(c, cenaPorUid(c, 'b'));
  ligarNevoa(c.combate.mapa);
  c.combate.lista.push({ uid: 'm1', tipo: 'mon', nome: 'Espreitador' });
  c.combate.mapa.pecas.m1 = [5, 5, 1];
  c.combate.vez = 'm1';
  abrirMapaDaCena(c, cenaPorUid(c, 'c'));
  assert.equal(c.combate.lista[0].oculto, true);
});

test('trocar de mapa guarda na cena o que foi revelado, e a mesa lembra de que cena veio', () => {
  const c = camp();
  assert.equal(abrirMapaDaCena(c, cenaPorUid(c, 'a')), false);
  assert.equal(c.combate.mapa, null);
  abrirMapaDaCena(c, cenaPorUid(c, 'b'));
  ligarNevoa(c.combate.mapa);
  pintarNevoa(c.combate.mapa, [0, 0], [1, 0], true);
  abrirMapaDaCena(c, cenaPorUid(c, 'c'));
  assert.equal(c.combate.mapa.fundo, 'img-c');
  assert.equal(cenaPorUid(c, 'b').mapa.nevoa.slice(0, 3), '110');
  assert.equal(normalizarCamp(structuredClone(c)).combate.mapa.cena, 'c');
  // Apagar o mapa da mesa não mexe no que a cena guardou.
  c.combate.mapa = null;
  guardarMapaDaCena(c);
  assert.equal(cenaPorUid(c, 'c').mapa.fundo, 'img-c');
  assert.deepEqual(imagensDe(c).sort(), ['img-b', 'img-c']);
});
