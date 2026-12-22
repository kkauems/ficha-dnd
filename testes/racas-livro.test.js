// Sub-raças do Livro do Jogador: ids, bônus e traços com tipo registrado.
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RACAS, racaPorId } from '../js/regras.js';
import { HABILIDADES } from '../js/dados/carregar.js';
import { talentoPorId } from '../js/nucleo/talentos.js';

const NOVAS = ['anao-montanha', 'elfo-floresta', 'drow', 'halfling-robusto', 'gnomo-floresta', 'humano-variante'];
const nomeBase = (t) => t.replace(/\s*\(.*\)\s*$/, '');

test('as seis sub-raças existem com soma de bônus esperada', () => {
  for (const id of NOVAS) assert.ok(racaPorId(id), id);
  const soma = (id) => Object.values(racaPorId(id).bonus).reduce((a, b) => a + b, 0) + (racaPorId(id).escolha || 0);
  for (const id of NOVAS) assert.equal(soma(id), { 'anao-montanha': 4, 'humano-variante': 2 }[id] ?? 3, id);
  assert.equal(racaPorId('anao-montanha').bonus.for, 2);
  assert.equal(racaPorId('humano-variante').escolha, 2);
  assert.equal(racaPorId('elfo-floresta').desloc, '10,5 m');
});

test('todo traço de raça nova tem tipo e resumo em habilidades', () => {
  for (const id of NOVAS) for (const t of racaPorId(id).tracos) assert.ok(HABILIDADES[nomeBase(t)]?.[2], `${id}: ${t}`);
});

test('talentos raciais apontam para ids de raça que existem', () => {
  const ids = new Set(RACAS.map((r) => r.id));
  for (const id of ['xge-drow-high-magic', 'xge-wood-elf-magic', 'xge-squat-nimbleness', 'xge-prodigy'])
    for (const r of talentoPorId(id).racas) assert.ok(ids.has(r), `${id}: ${r}`);
  assert.deepEqual(talentoPorId('xge-drow-high-magic').racas, ['drow']);
});
