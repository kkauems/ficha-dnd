import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// utilidades.js puxa os dados com fetch: nos testes, do disco.
globalThis.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(readFileSync(url, 'utf8')) });
const { linha, juntar, leitura, maisCampos, adicionar } = await import('../js/nucleo/linha.js');

test('linha: chave protegida, ações fora do que abre o detalhe, sem apoio vazio', () => {
  const h = linha({ chave: 'item-"x', nome: 'Corda', acoes: '<button>Usar</button>', corpo: 'x' });
  assert.match(h, /data-chave="item-&quot;x"/);
  assert.ok(h.indexOf('<button>Usar') > h.indexOf('</details>'));
  assert.doesNotMatch(h, /linha-apoio/);
});

test('linha: pedaços vazios somem e o texto da pessoa é protegido', () => {
  assert.equal(juntar('a', '', null, 'b'), 'a · b');
  assert.equal(leitura('  '), '');
  assert.match(leitura('<b>'), /&lt;b&gt;/);
  assert.match(maisCampos('m', 'Editar', '', true), /open/);
  assert.match(adicionar('', 'item'), /aria-label="Adicionar item"/);
});
