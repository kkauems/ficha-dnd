// Testes das regras do guia de criação: aumentos de atributo, subclasse e limites de magias.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pontosAumento, nivelSubclasse, limitesMagia, magiasDisponiveis } from '../js/personagens/guia-extras.js';
import { classePorId } from '../js/regras.js';

const dados = JSON.parse(readFileSync(new URL('../data/guia-criacao.json', import.meta.url), 'utf8'));
const conj = (id) => dados.find((d) => d.tipo === 'conjuracao' && d.id === id);

test('aumentos de atributo: 2 pontos por aumento, guerreiro e ladino ganham a mais', () => {
  assert.equal(pontosAumento('mago', 3), 0);
  assert.equal(pontosAumento('mago', 4), 2);
  assert.equal(pontosAumento('mago', 19), 10);
  assert.equal(pontosAumento('guerreiro', 6), 4);
  assert.equal(pontosAumento('guerreiro', 20), 14);
  assert.equal(pontosAumento('ladino', 10), 6);
});

test('nível da subclasse por classe', () => {
  assert.equal(nivelSubclasse('clerigo'), 1);
  assert.equal(nivelSubclasse('mago'), 2);
  assert.equal(nivelSubclasse('guerreiro'), 3);
  assert.equal(nivelSubclasse('inexistente'), 0);
});

test('limites de magia: conhecidas, preparadas e grimório', () => {
  const lim = (id, nivel, mod) => limitesMagia(conj(id), classePorId(id), nivel, mod);
  assert.deepEqual(lim('bardo', 1, 3), { truques: 2, magias: 4, circulo: 1, modo: 'conhecidas' });
  assert.equal(lim('feiticeiro', 5, 3).truques, 5);
  assert.equal(lim('feiticeiro', 5, 3).magias, 6);
  assert.equal(lim('clerigo', 5, 3).magias, 8); // SAB +3 + nível 5
  assert.equal(lim('paladino', 5, 3).magias, 5); // CAR +3 + metade do nível (2)
  assert.equal(lim('paladino', 1, 3).magias, 0); // sem magias no 1º nível
  assert.equal(lim('mago', 5, 4).magias, 14); // grimório: 6 + 2 por nível acima do 1º
  assert.equal(lim('patrulheiro', 1, 2).magias, 0);
  assert.equal(limitesMagia(undefined, classePorId('guerreiro'), 5, 0).magias, 0);
});

test('magias disponíveis respeitam a classe e o círculo máximo', () => {
  const lista = magiasDisponiveis('mago', 1);
  assert.ok(lista.length > 0 && lista.every((m) => m.classes.includes('mago') && m.nivel <= 1));
});
