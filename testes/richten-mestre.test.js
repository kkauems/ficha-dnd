// Guia de Van Richten: domínios e regras de terror nas Tabelas do mestre.
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const tudo = JSON.parse(readFileSync(new URL('../data/mestre-richten.json', import.meta.url), 'utf8'));
const en = JSON.parse(readFileSync(new URL('../data/idioma/en-mestre.json', import.meta.url), 'utf8'));

test('17 domínios completos, sem repetir', () => {
  const d = tudo.filter((x) => x.grupo === 'dominio');
  assert.equal(d.length, 17);
  assert.equal(new Set(d.map((x) => x.id)).size, 17);
  for (const x of d) assert.ok(x.lorde && x.genero && x.resumo && x.ganchos.length >= 2, x.id);
});

test('tudo tem tradução', () => {
  for (const x of tudo) for (const t of [x.genero, x.resumo, ...(x.ganchos || []), ...(x.itens || [])].filter(Boolean)) assert.ok(en[t], t);
});
