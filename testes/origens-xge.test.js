// Origens do personagem, tempo livre e treinamento (etapa X8).
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const O = await import('../js/nucleo/origens.js');
const { fichaNova } = await import('../js/regras.js');
const { normalizar } = await import('../js/armazenamento.js');

test('tabelas de origem: ids únicos, fonte e entradas', () => {
  assert.ok(O.ORIGENS.length >= 8);
  assert.equal(new Set(O.ORIGENS.map((t) => t.id)).size, O.ORIGENS.length);
  for (const t of O.ORIGENS) {
    assert.equal(t.fonte, 'Guia de Xanathar');
    assert.ok(t.nome && t.entradas.length >= 8, t.id);
  }
});

test('sortear usa o dado injetado e refaz sem duplicar', () => {
  const f = fichaNova();
  const x = O.sortearOrigem(f, 'pais', () => 3);
  assert.equal(x.texto, O.tabelaPorId('pais').entradas[2]);
  O.sortearOrigem(f, 'pais', () => 1);
  assert.equal(f.historia.origem.length, 1);
  assert.equal(f.historia.origem[0].texto, O.tabelaPorId('pais').entradas[0]);
  assert.equal(O.sortearOrigem(f, 'nada'), null);
});

test('sortearTodas preenche o que falta e preserva o resto', () => {
  const f = fichaNova();
  O.sortearOrigem(f, 'pais', () => 2);
  O.sortearTodas(f, false, () => 1);
  assert.equal(f.historia.origem.length, O.ORIGENS.length);
  assert.equal(f.historia.origem.find((x) => x.tabela === 'pais').texto, O.tabelaPorId('pais').entradas[1]);
  O.sortearTodas(f, true, () => 1);
  assert.equal(f.historia.origem.find((x) => x.tabela === 'pais').texto, O.tabelaPorId('pais').entradas[0]);
  assert.ok(O.removerOrigem(f, f.historia.origem[0].uid));
});

test('tempo livre: custo, complicação e catálogo', () => {
  assert.ok(O.ATIVIDADES.length >= 10);
  const f = fichaNova();
  const x = O.novaAtividade(f, 'pesquisa', '2026-12-21');
  assert.equal(x.custo, 7);
  x.dias = 4;
  assert.equal(O.custoAtividade(x), 28);
  assert.equal(O.sortearComplicacao(x, () => 2), O.atividadePorId('pesquisa').complicacoes[1]);
  assert.equal(O.novaAtividade(f, 'nada'), null);
});

test('treinamento avança, limita e conclui', () => {
  const f = fichaNova();
  const t = O.novoTreino(f, 'Élfico', 10, 2);
  O.avancarTreino(t, 7);
  assert.equal(t.feito, false);
  O.avancarTreino(t, 7);
  assert.equal(t.dias, 10);
  assert.ok(t.feito);
  assert.equal(O.custoTreino(t), 20);
  O.avancarTreino(t, -20);
  assert.equal(t.dias, 0);
  assert.equal(t.feito, false);
});

test('normalizar limpa origens, tempo livre e treinos inválidos', () => {
  const f = fichaNova();
  f.historia.origem = [{ tabela: 'pais', texto: 'x' }, { texto: 'sem tabela' }, null];
  f.diario.tempoLivre = [{ atividade: 'pesquisa', dias: -3, custo: 'abc' }, { dias: 2 }];
  f.diario.treinos = [{ alvo: 'Anão', meta: 5, dias: 9 }];
  const n = normalizar(JSON.parse(JSON.stringify(f)));
  assert.equal(n.historia.origem.length, 1);
  assert.ok(n.historia.origem[0].uid);
  assert.equal(n.diario.tempoLivre.length, 1);
  assert.equal(n.diario.tempoLivre[0].dias, 0);
  assert.equal(n.diario.tempoLivre[0].custo, 0);
  assert.equal(n.diario.treinos[0].dias, 5);
  assert.ok(n.diario.treinos[0].feito);
  assert.deepEqual(normalizar({}).diario.treinos, []);
});
