// Talentos raciais do Guia de Xanathar (etapa X6): dados, pré-requisito e efeitos de atributo e perícia.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { TALENTOS, talentoPorId, bloqueioTalento, adicionarTalento, definirAtrTalento, definirPericiaTalento, removerTalento } =
  await import('../js/nucleo/talentos.js');
const { fichaNova, RACAS, PERICIAS } = await import('../js/regras.js');
const { normalizar } = await import('../js/armazenamento.js');
const { filtrarFontes } = await import('../js/nucleo/fontes.js');

test('15 talentos com dados completos, raças e perícias válidas', () => {
  const xge = TALENTOS.filter((t) => t.fonte === 'Guia de Xanathar');
  assert.equal(xge.length, 15);
  assert.equal(new Set(TALENTOS.map((t) => t.id)).size, TALENTOS.length);
  for (const t of xge) {
    assert.equal(t.fonte, 'Guia de Xanathar');
    assert.ok(t.nome && t.req && t.resumo, t.id);
    for (const r of t.racas) assert.ok(RACAS.some((x) => x.id === r), `${t.id}: ${r}`);
    for (const p of t.pericias || []) assert.ok(PERICIAS.some((x) => x.id === p), `${t.id}: ${p}`);
  }
});

test('pré-requisito de raça bloqueia só com raça escolhida diferente', () => {
  const f = fichaNova();
  const t = talentoPorId('xge-dwarven-fortitude');
  assert.equal(bloqueioTalento(t, f), '');
  f.racaId = 'tiefling';
  assert.match(bloqueioTalento(t, f), /Anão/);
  f.racaId = 'anao-colina';
  assert.equal(bloqueioTalento(t, f), '');
});

test('atributo: soma +1 até 20, troca e desfaz ao remover', () => {
  const f = fichaNova();
  f.atr.for = 10; f.atr.des = 20;
  const x = adicionarTalento(f, 'xge-squat-nimbleness');
  assert.equal(adicionarTalento(f, 'xge-squat-nimbleness'), null);
  assert.ok(definirAtrTalento(f, x.uid, 'for'));
  assert.equal(f.atr.for, 11);
  definirAtrTalento(f, x.uid, 'des');
  assert.equal([f.atr.for, f.atr.des].join(), '10,20');
  assert.equal(definirAtrTalento(f, x.uid, 'con'), false);
  removerTalento(f, x.uid);
  assert.equal(f.atr.des, 20); // já estava em 20: tirar o talento não desconta
  assert.equal(f.talentos.length, 0);
});

test('perícia: não mexe na que você já tinha', () => {
  const f = fichaNova();
  const x = adicionarTalento(f, 'xge-squat-nimbleness');
  definirPericiaTalento(f, x.uid, 'acrobacia');
  assert.equal(f.pericias.acrobacia, 1);
  definirPericiaTalento(f, x.uid, 'atletismo');
  assert.equal([f.pericias.acrobacia, f.pericias.atletismo].join(), '0,1');
  f.pericias.atletismo = 2;
  removerTalento(f, x.uid);
  assert.equal(f.pericias.atletismo, 2);
  const y = adicionarTalento(f, 'xge-squat-nimbleness');
  f.pericias.acrobacia = 1;
  definirPericiaTalento(f, y.uid, 'acrobacia');
  assert.equal(y.pericia, '');
});

test('normalizar mantém talentos e descarta lixo; livro desligado esconde', () => {
  const f = normalizar({ talentos: [{ id: 'xge-prodigy', nota: 'x' }, null, { nota: 'sem id' }] });
  assert.equal(f.talentos.length, 1);
  assert.equal(f.talentos[0].nota, 'x');
  assert.ok(f.talentos[0].uid);
  assert.equal(filtrarFontes(TALENTOS).length, TALENTOS.length);
});
