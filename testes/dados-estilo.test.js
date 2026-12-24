// Cor e estilo dos dados (js/dados-rolagem/estilo.js).
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { salvarPrefDados } from '../js/dados-rolagem/preferencias.js';
import { atributosDado, escolhaDados, textoSobre } from '../js/dados-rolagem/estilo.js';

const guardado = new Map();
globalThis.localStorage = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k) };

test('sem escolha, o dado segue o destaque no estilo clássico', () => {
  salvarPrefDados({});
  assert.equal(atributosDado(), 'data-dado="classico"');
});

test('cor e estilo escolhidos vão para o dado, com o número legível', () => {
  salvarPrefDados({ cor: '#22262E', estilo: 'metal' });
  assert.equal(atributosDado(), 'data-dado="metal" style="--dado-cor:#22262e;--dado-texto:#ffffff"');
  assert.equal(textoSobre('#efe8d8'), '#16120a');
});

test('valor estranho guardado no aparelho volta ao padrão', () => {
  salvarPrefDados({ cor: 'red" onload="x', estilo: '<b>' });
  assert.deepEqual(escolhaDados(), { cor: '', estilo: 'classico' });
});
