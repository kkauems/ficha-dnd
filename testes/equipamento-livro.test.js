// Equipamento do Livro do Jogador: catálogo, CA das armaduras e item no inventário.
import './apoio/dom-minimo.js';
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova } from '../js/regras.js';
import { EQUIPAMENTO, equipamentoPorId, caDaArmadura, textoCA, adicionarEquipamento, CATEGORIAS_EQUIP } from '../js/dados/equipamento.js';

test('ids únicos e toda entrada tem categoria conhecida, nome e preço', () => {
  const ids = EQUIPAMENTO.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  const cats = new Set(CATEGORIAS_EQUIP.map(([c]) => c));
  for (const e of EQUIPAMENTO) assert.ok(cats.has(e.cat) && e.nome && e.preco, e.id);
});

test('12 armaduras e o escudo, com a CA do livro', () => {
  const arm = EQUIPAMENTO.filter((e) => e.cat === 'armadura');
  assert.equal(arm.length, 13);
  assert.equal(caDaArmadura(equipamentoPorId('couro'), 3), 14);
  assert.equal(caDaArmadura(equipamentoPorId('peitoral'), 4), 16);
  assert.equal(caDaArmadura(equipamentoPorId('cota-malha'), 4), 16);
  assert.equal(caDaArmadura(equipamentoPorId('armadura-placas'), -1), 18);
  assert.equal(caDaArmadura(equipamentoPorId('escudo'), 4), 2);
  assert.equal(textoCA(equipamentoPorId('gibao-peles')), '12 + DES (máx. 2)');
  assert.equal(equipamentoPorId('cota-malha').for, 13);
  assert.equal(equipamentoPorId('cota-malha').furt, true);
});

test('adicionar ao inventário põe peso e descrição', () => {
  const f = fichaNova();
  const x = adicionarEquipamento(f, 'cota-malha');
  assert.equal(f.inventario.length, 1);
  assert.equal(x.peso, 27.5);
  assert.match(x.descricao, /CA 16.*FOR 13.*Furtividade.*75 po/);
  assert.equal(adicionarEquipamento(f, 'nao-existe'), null);
});
