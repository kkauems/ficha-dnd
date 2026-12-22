// Armadilhas, encontros aleatórios e itens comuns do Guia de Xanathar (etapa X9).
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const R = await import('../js/dados/referencia-mestre.js');
const { fichaNova } = await import('../js/regras.js');

const unicos = (l) => new Set(l.map((x) => x.id)).size === l.length;

test('armadilhas: ids únicos, fonte, CDs e gravidade válida', () => {
  assert.ok(R.ARMADILHAS.length >= 12 && unicos(R.ARMADILHAS));
  for (const a of R.ARMADILHAS) {
    assert.equal(a.fonte, undefined); // exemplos do Guia do Mestre ou próprios: não são do Xanathar
    assert.ok(a.nome && a.gatilho && a.efeito, a.id);
    assert.ok(a.cdDetectar >= 10 && a.cdDesarmar >= 10, a.id);
    assert.ok(R.GRAVIDADES.some(([g]) => g === a.gravidade), a.id);
  }
});

test('dano da armadilha segue a faixa de nível', () => {
  const a = R.armadilhaPorId('esfera-rolante');
  assert.equal(R.danoArmadilha(a, 1), '4d10');
  assert.equal(R.danoArmadilha(a, 5), '10d10');
  assert.equal(R.danoArmadilha(a, 20), '24d10');
  assert.equal(R.faixaDoNivel(11), 2);
});

test('encontros: cada ambiente tem duas faixas de 8 entradas e o sorteio usa o dado injetado', () => {
  assert.ok(R.AMBIENTES.length >= 8 && unicos(R.AMBIENTES));
  for (const a of R.AMBIENTES) {
    assert.equal(a.faixas.length, 2, a.id);
    for (const f of a.faixas) assert.equal(f.entradas.length, 8, a.id);
  }
  const a = R.ambientePorId('floresta');
  assert.equal(R.sortearEncontro(a, 3, () => 2).texto, a.faixas[0].entradas[1]);
  assert.equal(R.sortearEncontro(a, 8, () => 8).texto, a.faixas[1].entradas[7]);
  assert.equal(R.sortearEncontro(a, 15, (n) => n).faixa, '5-10');
});

test('itens comuns: catálogo e adição ao inventário', () => {
  assert.ok(R.ITENS_COMUNS.length >= 40 && unicos(R.ITENS_COMUNS));
  for (const i of R.ITENS_COMUNS) assert.ok(i.fonte === 'Guia de Xanathar' && i.nome && i.resumo, i.id);
  const f = fichaNova();
  const x = R.adicionarItemMagico(f, 'espada-lunar');
  assert.equal(f.inventario.length, 1);
  assert.ok(x.magico && !x.sintonizado && x.descricao);
  assert.equal(R.adicionarItemMagico(f, 'nada'), null);
  assert.equal(R.adicionarItemMagico(f, 'amuleto-estilhaco-sombrio').sintonia, true);
});
