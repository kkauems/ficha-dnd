// Talentos do Livro do Jogador em data/talentos.json.
import './apoio/dom-minimo.js';
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova } from '../js/regras.js';
import { TALENTOS, talentoPorId, adicionarTalento, definirAtrTalento, bloqueioTalento } from '../js/nucleo/talentos.js';

const livro = TALENTOS.filter((t) => t.id.startsWith('phb-'));

test('42 talentos do livro, ids únicos, com resumo e pré-requisito', () => {
  assert.equal(livro.length, 42);
  assert.equal(new Set(TALENTOS.map((t) => t.id)).size, TALENTOS.length);
  for (const t of livro) assert.ok(t.nome && t.en && t.req && t.resumo.length > 20 && !t.racas, t.id);
});

test('aumento de atributo dos talentos que dão +1', () => {
  assert.deepEqual(talentoPorId('phb-atleta').atr, ['for', 'des']);
  assert.equal(talentoPorId('phb-resiliente').atr.length, 6);
  assert.equal(talentoPorId('phb-alerta').atr, undefined);
  const f = fichaNova();
  f.atr.for = 10;
  const x = adicionarTalento(f, 'phb-duravel');
  assert.ok(definirAtrTalento(f, x.uid, 'con'));
  assert.equal(f.atr.con, 11);
  assert.equal(definirAtrTalento(f, x.uid, 'for'), false);
});

test('talento do livro não bloqueia por raça', () => {
  const f = fichaNova();
  f.racaId = 'tiefling';
  assert.equal(bloqueioTalento(talentoPorId('phb-sentinela'), f), '');
});
