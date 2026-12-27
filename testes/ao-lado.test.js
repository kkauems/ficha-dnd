// A escolha de onde os cartões abrem vale por modo e vai para a conta junto com o tema.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');

test('cartões: mestre nasce ao lado, a ficha no lugar, igual no tema e na conta', () => {
  const padrao = /cartoes: 'lugar', cartoesMestre: 'lado'/;
  assert.match(ler('../js/tema.js'), padrao);
  assert.match(ler('../js/nuvem/preferencias.js'), padrao);
});
