// Resumo de regras do guia rápido (data/regras-resumo.json) e sua presença na busca.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGRAS_RESUMO, corpoRegra } from '../js/guia-regras.js';
import { guiaHTML } from '../js/guia.js';
import { combina } from '../js/guia-busca.js';

test('seções com id único e itens com termo e texto', () => {
  assert.equal(REGRAS_RESUMO.length, 11);
  assert.equal(new Set(REGRAS_RESUMO.map((r) => r.id)).size, REGRAS_RESUMO.length);
  for (const r of REGRAS_RESUMO) {
    assert.ok(r.titulo && r.itens.length >= 3, r.id);
    for (const [t, d] of r.itens) assert.ok(t && [d].flat().join(' ').length >= 6, `${r.id}: ${t}`);
  }
});

test('o guia mostra as seções e os números de carga e viagem', () => {
  const html = guiaHTML();
  for (const r of REGRAS_RESUMO) assert.ok(html.includes(`data-chave="guia-${r.id}"`), r.id);
  assert.match(corpoRegra(REGRAS_RESUMO.find((r) => r.id === 'carga')), /7,5 kg × FOR/);
  assert.match(corpoRegra(REGRAS_RESUMO.find((r) => r.id === 'viagem')), /48 km por dia/);
});

test('consultar traz condições, exaustão, dano maciço e magia com ação bônus, com um nome só para a Disparada', () => {
  const html = REGRAS_RESUMO.map(corpoRegra).join('');
  for (const t of ['Envenenado', 'Nível 6', 'Dano maciço', 'Magia com ação bônus', 'Disparada']) assert.ok(html.includes(t), t);
  assert.ok(!html.includes('<dt>Correr</dt>'));
});

test('busca do guia ignora acento e maiúscula e exige todas as palavras', () => {
  assert.ok(combina('Condições: Envenenado', 'condicoes ENVENENADO'));
  assert.ok(!combina('Condições: Envenenado', 'envenenado cego'));
});
