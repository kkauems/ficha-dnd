// Guia do Aventureiro Astral (Spelljammer): livro ligável, magias, itens e antecedentes.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { LIVROS, ASTRAL, ligarLivro, filtrarFontes } = await import('../js/nucleo/fontes.js');
const { MAGIAS, naLista } = await import('../js/nucleo/catalogo.js');
const { ITENS_MAGICOS } = await import('../js/dados/referencia-mestre.js');
const { talentoPorId } = await import('../js/nucleo/talentos.js');
const ants = JSON.parse(readFileSync(new URL('../data/guia-criacao.json', import.meta.url), 'utf8'))
  .filter((d) => d.fonte === ASTRAL);

test('o livro aparece em Ajustes e desliga magias e itens', () => {
  assert.ok(LIVROS.some((l) => l.fonte === ASTRAL));
  const magias = MAGIAS.filter((m) => m.fonte === ASTRAL);
  const itens = ITENS_MAGICOS.filter((i) => i.fonte === ASTRAL);
  assert.deepEqual(magias.map((m) => m.nivel), [2, 5]);
  assert.ok(naLista(magias[0], 'druida') && !naLista(magias[1], 'druida') && naLista(magias[1], 'artifice'));
  assert.equal(itens.length, 2);
  ligarLivro(ASTRAL, false);
  assert.equal(filtrarFontes(magias).length + filtrarFontes(itens).length + filtrarFontes(ants).length, 0);
  ligarLivro(ASTRAL, true);
});

test('os dois antecedentes dão um talento que existe', () => {
  assert.deepEqual(ants.map((a) => talentoPorId(a.talento)?.en), ['Magic Initiate', 'Tough']);
});
