// Testes da ordem escolhida pela pessoa (js/ui/ordem.js): cartões e sub-abas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ordenarPor, subsDe, grupoDaAba, abaDoGrupo, ordemSalva } from '../js/ui/ordem.js';

const id = (x) => x;

test('ordenarPor: sem ordem salva, fica como está', () => {
  assert.deepEqual(ordenarPor(['a', 'b', 'c'], id, undefined), ['a', 'b', 'c']);
  assert.deepEqual(ordenarPor(['a', 'b', 'c'], id, []), ['a', 'b', 'c']);
});

test('ordenarPor: segue a ordem salva', () => {
  assert.deepEqual(ordenarPor(['a', 'b', 'c'], id, ['c', 'a', 'b']), ['c', 'a', 'b']);
});

test('ordenarPor: item novo fica logo depois do vizinho de antes', () => {
  assert.deepEqual(ordenarPor(['a', 'novo', 'b', 'c'], id, ['c', 'a', 'b']), ['c', 'a', 'novo', 'b']);
  assert.deepEqual(ordenarPor(['novo', 'a', 'b'], id, ['b', 'a']), ['novo', 'b', 'a']);
});

test('grupoDaAba e subsDe', () => {
  assert.equal(grupoDaAba('magias'), 'acoes');
  assert.equal(grupoDaAba('nao-existe'), undefined);
  ordemSalva.subs.aventura = ['itens', 'diario'];
  assert.deepEqual(subsDe('aventura').map(([aba]) => aba), ['mesa', 'itens', 'sessao', 'diario']);
  Reflect.deleteProperty(ordemSalva.subs, 'aventura');
  assert.deepEqual(subsDe('aventura').map(([aba]) => aba), ['mesa', 'diario', 'itens', 'sessao']);
});

test('abaDoGrupo: aba guardada que mudou de grupo ou sumiu não leva para outro lugar', () => {
  assert.equal(abaDoGrupo('acoes', 'magias'), 'magias');
  assert.equal(abaDoGrupo('acoes', 'mesa'), 'combate'); // a Mesa morava em Ações
  assert.equal(abaDoGrupo('mais', 'notas'), 'ajustes');
  assert.equal(abaDoGrupo('aventura', undefined), 'mesa');
});
