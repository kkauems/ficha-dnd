// Caldeirão de Tasha, etapa T1: livro ligável, artífice completo, listas de magias e usos por fórmula.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse, CLASSES } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { executar } from '../js/nucleo/acoes.js';
import { LIVROS, TASHA, ligarLivro, filtrarFontes } from '../js/nucleo/fontes.js';
import { SUBCLASSES } from '../js/dados/subclasses.js';
import { GRUPOS_OPCOES } from '../js/dados/opcoes.js';
import { HABILIDADES } from '../js/dados/carregar.js';
import { magiaPorEn, naLista, magiasDaSubclasse } from '../js/nucleo/catalogo.js';
import { calcularUsos } from '../js/nucleo/usos.js';
import { limiteSintonia, maxRecurso } from '../js/nucleo/calculos.js';
import { listaCaracteristicas } from '../js/abas/caracteristicas.js';
import { limitesMagia, subclassesDe } from '../js/personagens/guia-extras.js';
import { normalizar } from '../js/armazenamento.js';

const artifice = (nivel, subclasse = '') => ({ ...novaClasse('artifice'), nivel, subclasse });
const comClasse = (c, atr = {}) => { const f = fichaNova(); Object.assign(f.atr, atr); f.classes = [c]; definirFicha(f); return f; };
beforeEach(() => ligarLivro(TASHA, true));

test('o livro liga e desliga: classe artífice e subclasses somem, a que a ficha usa fica', () => {
  assert.ok(LIVROS.some((l) => l.fonte === TASHA));
  assert.ok(filtrarFontes(CLASSES).some((c) => c.id === 'artifice'));
  ligarLivro(TASHA, false);
  assert.ok(!filtrarFontes(CLASSES).some((c) => c.id === 'artifice'));
  assert.ok(filtrarFontes(CLASSES, ['artifice']).some((c) => c.id === 'artifice'));
  assert.deepEqual(subclassesDe('artifice'), []);
});

test('as quatro subclasses têm 10 magias sempre preparadas e todas as características têm registro', () => {
  assert.deepEqual(SUBCLASSES.artifice.map((s) => s.id), ['alquimista', 'armeiro', 'artilheiro', 'ferreiro-batalha']);
  for (const s of SUBCLASSES.artifice) {
    assert.equal(s.fonte, TASHA);
    assert.equal(magiasDaSubclasse(artifice(17, s.id)).length, 10, s.id);
    assert.equal(magiasDaSubclasse(artifice(3, s.id)).length, 2, `${s.id} no nível 3`);
    for (const [, nome] of listaCaracteristicas(artifice(20, s.id))) {
      if (!/^Proficiência/.test(nome)) assert.ok(HABILIDADES[nome], `sem registro: ${nome}`);
    }
  }
});

test('lista do artífice e listas ampliadas (que dependem do livro)', () => {
  const m = (n) => magiaPorEn.get(n.toLowerCase());
  assert.ok(naLista(m('Cure Wounds'), 'artifice'));
  assert.ok(!naLista(m('Fireball'), 'artifice'));
  assert.ok(naLista(m('Aid'), 'patrulheiro'));
  assert.ok(naLista(m('Mass Healing Word'), 'bardo'));
  ligarLivro(TASHA, false);
  assert.ok(!naLista(m('Aid'), 'patrulheiro'));
  assert.ok(naLista(m('Aid'), 'clerigo'));
  assert.ok(naLista(m('Cure Wounds'), 'artifice'));
});

test('infusões: 4 a 12 conhecidas, com nível mínimo', () => {
  const g = GRUPOS_OPCOES.find((x) => x.id === 'infusoes');
  assert.deepEqual([1, 2, 6, 10, 14, 18].map((n) => g.qtd(n)), [0, 4, 6, 8, 10, 12]);
  const nivel = (id) => g.itens.find((x) => x.id === id).nivel || 2;
  assert.equal(nivel('elmo-alerta'), 10);
  assert.equal(nivel('armadura-propulsao'), 14);
  assert.equal(new Set(g.itens.map((x) => x.id)).size, g.itens.length);
});

test('preparadas e truques do artífice', () => {
  const tab = { modo: 'preparadas', truques: [[1, 2], [10, 3], [14, 4]], fator: 0.5 };
  const lim = (n, int) => limitesMagia(tab, CLASSES.find((c) => c.id === 'artifice'), n, int);
  assert.deepEqual([lim(1, 3).magias, lim(5, 3).magias, lim(1, -1).magias], [3, 5, 1]);
  assert.deepEqual([lim(1, 3).circulo, lim(4, 3).circulo, lim(5, 3).circulo, lim(17, 5).circulo], [1, 1, 2, 5]);
});

test('fórmulas de usos', () => {
  const ctx = (nivel, int = 3) => ({ nivel, prof: 2, mod: () => int });
  assert.equal(calcularUsos('int', ctx(7)), 3);
  assert.equal(calcularUsos('int', ctx(7, -1)), 1);
  assert.equal(calcularUsos('2int', ctx(11)), 6);
  assert.equal(calcularUsos('1+car', ctx(1)), 4);
  assert.equal(calcularUsos('5nivel', ctx(4)), 20);
  assert.deepEqual([3, 6, 15].map((n) => calcularUsos('1;6:2;15:3', ctx(n))), [1, 2, 3]);
  for (const [nome, h] of Object.entries(HABILIDADES)) if (h[3]) assert.ok(calcularUsos(h[3], ctx(20)) >= 1, `${nome}: ${h[3]}`);
});

test('Controlar usos cria recurso que acompanha o atributo e sobrevive ao salvar', () => {
  const c = artifice(7);
  const f = comClasse(c, { int: 18 });
  executar('hab-usos', { dataset: { chave: 'classe|artifice||lampejo de genialidade', nome: 'Lampejo de Genialidade', classe: c.uid } });
  assert.equal(maxRecurso(f.recursos[0]), 4);
  f.atr.int = 20;
  assert.equal(maxRecurso(f.recursos[0]), 5);
  const g = normalizar(JSON.parse(JSON.stringify(f)));
  definirFicha(g);
  assert.equal(maxRecurso(g.recursos[0]), 5);
});

test('sintonização: 3, 4, 5 e 6 itens', () => {
  for (const [n, q] of [[9, 3], [10, 4], [14, 5], [18, 6]]) { comClasse(artifice(n)); assert.equal(limiteSintonia(), q); }
  comClasse({ ...novaClasse('mago'), nivel: 20 });
  assert.equal(limiteSintonia(), 3);
});

test('ficha antiga de artífice com subclasse digitada continua mostrando o nome', () => {
  const f = fichaNova();
  f.classes = [{ ...artifice(5), subclasseNome: 'Alquimista da casa' }];
  const c = normalizar(f).classes[0];
  assert.equal(c.subclasse, 'outra');
  assert.equal(c.subclasseNome, 'Alquimista da casa');
});
