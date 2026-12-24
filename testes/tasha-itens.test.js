// Caldeirão de Tasha, etapa T7: itens mágicos, graus de raridade e bônus no ataque mágico e na CD.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { TASHA, ligarLivro, filtrarFontes } from '../js/nucleo/fontes.js';
import { ITENS_COMUNS, ITENS_MAGICOS, RARIDADES, detalheItem, itemMagicoPorId, adicionarItemMagico } from '../js/dados/referencia-mestre.js';
import { get, catDoItem } from '../js/nucleo/calculos.js';
import { resumoEfeito } from '../js/efeitos.js';
import { normalizar } from '../js/armazenamento.js';

const TCE = ITENS_MAGICOS.filter((i) => i.fonte === TASHA);
let f;
beforeEach(() => {
  ligarLivro(TASHA, true);
  f = fichaNova();
  f.atr = { ...f.atr, int: 16 };
  f.classes = [{ ...novaClasse('mago'), nivel: 5, conj: 'completa', atrConj: 'int' }];
  definirFicha(f);
});

test('os 47 itens do livro, com dados completos', () => {
  assert.equal(new Set(TCE.map((i) => i.en)).size, 47);
  assert.equal(new Set(ITENS_MAGICOS.map((i) => i.id)).size, ITENS_MAGICOS.length);
  assert.equal(ITENS_MAGICOS.length, ITENS_COMUNS.length + TCE.length + ITENS_MAGICOS.filter((i) => i.fonte === 'Guia do Aventureiro Astral').length);
  for (const i of TCE) {
    assert.ok(i.nome && i.tipo && i.resumo && RARIDADES.includes(i.raridade), i.id);
    assert.ok(!/[{}]|\+N/.test(i.resumo + i.nome), i.id);
    assert.ok(!Object.values(i.bonus || {}).includes('N'), i.id);
  }
  assert.equal(TCE.filter((i) => i.raridade === 'Artefato').length, 6);
  ligarLivro(TASHA, false);
  assert.equal(filtrarFontes(TCE).length, 0);
});

test('item com três raridades vira três, com o bônus de cada uma', () => {
  const g = [1, 2, 3].map((n) => itemMagicoPorId(`tce-grimorio-arcano-${n}`));
  assert.deepEqual(g.map((i) => i.raridade), ['Incomum', 'Raro', 'Muito raro']);
  assert.equal(g[1].nome, 'Grimório Arcano +2');
  assert.match(g[2].resumo, /\+3 no ataque e na CD/);
  assert.equal(detalheItem(g[0]), 'Item maravilhoso · incomum · sintonização (mago)');
});

test('o bônus entra no ataque mágico e na CD só com a sintonia', () => {
  const uid = f.classes[0].uid;
  const x = adicionarItemMagico(f, 'tce-grimorio-arcano-2');
  assert.deepEqual([get('ataqueMagia', uid), get('cdMagia', uid)], [6, 14]);
  x.sintonizado = true;
  assert.deepEqual([get('ataqueMagia', uid), get('cdMagia', uid)], [8, 16]);
  assert.deepEqual(resumoEfeito(catDoItem(x)), ['+2 no ataque e na CD de magia']);
  const c = adicionarItemMagico(f, 'tce-concertina-foliao');
  c.sintonizado = true;
  assert.deepEqual([get('ataqueMagia', uid), get('cdMagia', uid)], [8, 18]);
  assert.deepEqual(resumoEfeito(catDoItem(c)), ['+2 na CD de magia']);
});

test('itens de antes continuam sem bônus mágico, e o novo sobrevive ao salvar', () => {
  adicionarItemMagico(f, 'tce-amuleto-devoto-1');
  f.inventario.push({ nome: 'Anel antigo', magico: true, bonus: { ca: 1 } });
  const [novo, antigo] = normalizar(JSON.parse(JSON.stringify(f))).inventario;
  assert.deepEqual([novo.bonus.ataqueMagia, novo.bonus.cdMagia], [1, 1]);
  assert.deepEqual([antigo.bonus.ca, antigo.bonus.ataqueMagia, antigo.bonus.cdMagia], [1, 0, 0]);
});
