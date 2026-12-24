// Sugestões de personalidade por antecedente e recursos da Magia Drow.
import './apoio/dom-minimo.js';
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova } from '../js/regras.js';
import { RECURSOS_RACA } from '../js/dados/opcoes.js';
import { PERSONALIDADE, sugestoesDoAntecedente, sortearSugestao, usarSugestao } from '../js/nucleo/personalidade.js';

const guia = JSON.parse((await import('node:fs')).readFileSync(new URL('../data/guia-criacao.json', import.meta.url), 'utf8'));

test('os 15 antecedentes têm 8 traços e 6 ideais, vínculos e defeitos', () => {
  assert.equal(PERSONALIDADE.length, 15);
  for (const a of guia.filter((d) => d.tipo === 'antecedente' && (!d.fonte || d.fonte === 'Guia de Van Richten'))) assert.ok(sugestoesDoAntecedente(a.nome), a.nome);
  for (const p of PERSONALIDADE) {
    assert.equal(p.tracos.length, 8, p.antecedente);
    for (const t of ['ideais', 'vinculos', 'defeitos']) assert.equal(p[t].length, 6, `${p.antecedente} ${t}`);
    const todas = [...p.tracos, ...p.ideais, ...p.vinculos, ...p.defeitos];
    assert.equal(new Set(todas).size, todas.length, p.antecedente);
  }
});

test('sortear acrescenta uma linha sem repetir e ignora antecedente desconhecido', () => {
  const f = fichaNova();
  assert.equal(sortearSugestao(f, 'tracos'), '');
  f.antecedente = 'sabio';
  const a = sortearSugestao(f, 'tracos', () => 1);
  assert.equal(f.historia.personalidade, a);
  const b = sortearSugestao(f, 'tracos', () => 1);
  assert.notEqual(a, b);
  assert.equal(f.historia.personalidade, `${a}\n${b}`);
  assert.equal(usarSugestao(f, 'ideais', 0) !== '', true);
  assert.equal(usarSugestao(f, 'ideais', 0), '');
});

test('Magia Drow: Fogo das Fadas no nível 3 e Escuridão no 5, uma vez por descanso longo', () => {
  const d = RECURSOS_RACA.filter((r) => r.raca === 'drow');
  assert.deepEqual(d.map((r) => r.min), [3, 5]);
  for (const r of d) assert.equal(r.max(), 1);
});

test('variantes usam as sugestões do antecedente de origem', async () => {
  const { sugestoesDoAntecedente } = await import('../js/nucleo/personalidade.js');
  assert.equal(sugestoesDoAntecedente('Pirata').antecedente, 'Marinheiro');
  assert.equal(sugestoesDoAntecedente('espião').antecedente, 'Criminoso');
  assert.equal(sugestoesDoAntecedente('Cavaleiro').antecedente, 'Nobre');
});
