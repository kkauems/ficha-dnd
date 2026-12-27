// Cabeçalho de cartão: tudo na mesma fila, no mesmo centro. "Organizar" fecha o cartão.
// A medida na tela fica em ferramentas/verificar.js, que acusa "cabeçalhos tortos".
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

globalThis.fetch = async (url) => ({ ok: true, json: async () => JSON.parse(readFileSync(url, 'utf8')) });
const { definirFicha } = await import('../js/nucleo/estado.js');
const { ordenavel, organizando } = await import('../js/nucleo/campos.js');
const css = readdirSync(new URL('../css/', import.meta.url)).map((f) => readFileSync(new URL(`../css/${f}`, import.meta.url), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const regras = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, seletor, corpo]) => ({ seletor: seletor.trim(), corpo }));

test('título do cartão: centro comum e nada desce para outra fila', () => {
  assert.match(regras.find((r) => r.seletor === 'h2').corpo, /align-items: center/);
  const doTitulo = regras.filter((r) => r.seletor.split(',').some((s) => /(^|[ >])h2$/.test(s.trim())));
  assert.deepEqual(doTitulo.filter((r) => /align-items: (?!center)|flex-wrap: wrap/.test(r.corpo)).map((r) => r.seletor), []);
});

test('"Organizar" e "Concluir" vêm depois de tudo, com o que o cartão mostra abaixo da lista antes deles', () => {
  definirFicha({ id: 'x', ataques: [{ nome: 'Adaga' }, { nome: 'Arco' }], recursos: [{ nome: 'Fúria' }] });
  const fim = /<div class="fim-lista"><button[^>]*>(Organizar|Concluir)<\/button><\/div>$/;
  const html = ordenavel('ataques', '<ul></ul>', { resumo: '10 kg', depois: '<p>Sugestões</p>' });
  assert.match(html, fim);
  assert.ok(html.indexOf('10 kg') < html.indexOf('<ul>') && html.indexOf('Sugestões') < html.indexOf('fim-lista'));
  organizando.add('ataques');
  assert.match(ordenavel('ataques', '<ul></ul>'), fim);
  assert.doesNotMatch(ordenavel('recursos', '<ul></ul>'), /Organizar/);
});
