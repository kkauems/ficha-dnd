// Testes da tela de computador: contas das colunas (js/ui/colunas.js) e colunas fixas (js/abas/lados.js).
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quantasColunas, distribuir } from '../js/ui/colunas.js';
import { normalizar } from '../js/armazenamento.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { ladoTestes, ladoEstado } from '../js/abas/lados.js';
import { abaMesa } from '../js/abas/mesa.js';

test('quantasColunas: uma no celular, até três em tela larga', () => {
  assert.equal(quantasColunas(366), 1);
  assert.equal(quantasColunas(652), 1);
  assert.equal(quantasColunas(776), 2);
  assert.equal(quantasColunas(1172), 3);
  assert.equal(quantasColunas(3000), 3);
});

test('distribuir: cada cartão vai para a coluna mais curta', () => {
  assert.deepEqual(distribuir([300, 100, 100, 50], 2), [0, 1, 1, 1]);
  assert.deepEqual(distribuir([100, 100, 100], 3), [0, 1, 2]);
});

test('distribuir: quem já estava na tela não muda de coluna', () => {
  assert.deepEqual(distribuir([900, 100, 100], 2, [0, 0, 1]), [0, 0, 1]);
  assert.deepEqual(distribuir([100, 100], 2, [2, undefined]), [0, 1], 'coluna que não existe mais é ignorada');
});

test('coluna de testes: 6 atributos, 6 resistências e 18 perícias que rolam', () => {
  definirFicha(normalizar({ nome: 'Teste', pericias: { arcanismo: 2 }, resist: { int: true } }));
  const html = ladoTestes();
  const conta = (tipo) => html.split(`data-acao="rolar" data-tipo="${tipo}"`).length - 1;
  assert.deepEqual([conta('mod'), conta('resist'), conta('pericia')], [6, 6, 18]);
  assert.ok(!html.includes('data-calc'), 'o clique rola, não abre o editor de número');
  assert.match(html, /title="Rolar Arcanismo, especialista"/);
});

test('coluna de estado: não repete o que a aba já mostra no meio', () => {
  const f = normalizar({ nome: 'Teste', classes: [{ classe: 'mago', nivel: 5, conj: 'completa', atrConj: 'int' }], recursos: [{ nome: 'Portento', max: 2 }] });
  definirFicha(f);
  assert.ok(ladoEstado('itens').includes('Espaços de magia') && ladoEstado('itens').includes('Portento'));
  assert.ok(ladoEstado('magias').includes('Espaços de magia'), 'a aba Magias só ajusta os totais');
  assert.ok(!ladoEstado('combate').includes('Portento'));
  assert.ok(!ladoEstado('mesa').includes('data-acao="condicao"'));
});

test('aba Mesa continua com PV, números, espaços e recursos', () => {
  const html = abaMesa();
  for (const t of ['id="pv-qtd"', 'Percepção passiva', 'Espaços de magia', 'Portento', 'Descanso longo']) assert.ok(html.includes(t), t);
});
