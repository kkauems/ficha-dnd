// Raças do Guia de Volo e de Monstros do Multiverso: listas, traços e bônus livres.
import './apoio/fetch-local.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const guardado = new Map();
globalThis.localStorage = {
  getItem: (k) => (guardado.has(k) ? guardado.get(k) : null),
  setItem: (k, v) => guardado.set(k, String(v)),
};

const { RACAS, racaPorId } = await import('../js/regras.js');
const { HABILIDADES } = await import('../js/dados/carregar.js');
const { VOLO, MULTIVERSO, ligarLivro, filtrarFontes } = await import('../js/nucleo/fontes.js');
const { parcelasNaFicha, moverBonus, aplicarBonusDaRaca, trocarModoLivre } = await import('../js/nucleo/origem.js');

beforeEach(() => { guardado.clear(); guardado.set('ficha-dnd:fontes', '[]'); }); // os testes partem com os livros ligados
const ids = (manter) => filtrarFontes(RACAS, manter).map((r) => r.id);
const base = (t) => t.replace(/\s*\(.*\)\s*$/, '');

test('33 raças do Multiverso e 15 do Volo, sem id repetido e com traços registrados', () => {
  assert.equal(RACAS.filter((r) => r.fonte === MULTIVERSO).length, 33);
  assert.equal(RACAS.filter((r) => r.fonte === VOLO).length, 15);
  assert.equal(new Set(RACAS.map((r) => r.id)).size, RACAS.length);
  for (const r of RACAS.filter((x) => [VOLO, MULTIVERSO].includes(x.fonte))) {
    for (const t of r.tracos) assert.ok(HABILIDADES[t] || HABILIDADES[base(t)], `${r.id}: ${t}`);
    for (const id of r.substitui || []) assert.equal(racaPorId(id)?.fonte, VOLO, id);
  }
});

test('com os dois ligados, a versão do Multiverso esconde a do Volo', () => {
  assert.ok(ids().includes('mpm-goliath') && !ids().includes('volo-goliath'));
  assert.ok(ids(['volo-goliath']).includes('volo-goliath'), 'a ficha que já usa continua');
  ligarLivro(MULTIVERSO, false);
  assert.ok(ids().includes('volo-goliath') && !ids().includes('mpm-goliath'));
  ligarLivro(VOLO, false);
  assert.ok(!ids().some((id) => /^(mpm|volo)-/.test(id)));
});

test('bônus livre: +2 e +1, ou +1 em três', () => {
  const r = racaPorId('mpm-orc');
  const f = { atr: { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 } };
  assert.deepEqual(parcelasNaFicha(f, r).map((p) => p.valor), [2, 1]);
  moverBonus(f, r, 0, 'for');
  moverBonus(f, r, 1, 'con');
  assert.ok(aplicarBonusDaRaca(f, r));
  assert.deepEqual([f.atr.for, f.atr.con], [12, 11]);
  assert.ok(trocarModoLivre(f, r, true));
  assert.deepEqual([f.atr.for, f.atr.con], [10, 10], 'trocar desfaz a soma');
  ['for', 'con', 'sab'].forEach((a, k) => moverBonus(f, r, k, a));
  assert.ok(aplicarBonusDaRaca(f, r));
  assert.deepEqual([f.atr.for, f.atr.con, f.atr.sab], [11, 11, 11]);
});
