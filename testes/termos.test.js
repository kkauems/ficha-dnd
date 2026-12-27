import { test } from 'node:test';
import assert from 'node:assert';
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';

const { TERMOS } = await import('../js/nucleo/termo.js');
const { SECOES } = await import('../js/guia.js');
const { REGRAS_RESUMO } = await import('../js/guia-regras.js');

test('cada termo tem explicação curta e aponta para um tópico que existe no Guia rápido', () => {
  const topicos = new Set([...SECOES.map(([id]) => id), ...REGRAS_RESUMO.map((r) => r.id)]);
  for (const [id, [titulo, texto, topico]] of Object.entries(TERMOS)) {
    assert.ok(titulo && texto.length <= 140, id);
    assert.ok(topicos.has(topico), `${id}: tópico ${topico}`);
  }
});
