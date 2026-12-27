// Testes da organização das páginas na conta: ordem dos cartões e sub-abas e cartões recolhidos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deLocal, paraLocal, anotarOrganizacao, textoDe, camposDe } from '../js/nuvem/organizacao-regras.js';
import { juntar } from '../js/nuvem/preferencias-regras.js';

const vazio = () => ({ ficha: { cartoes: {}, subs: {} }, mestre: { cartoes: {}, subs: {} }, recolhidos: {} });
const exemplo = () => ({
  ficha: { cartoes: { mesa: ['b', 'a'] }, subs: { acoes: ['magias', 'combate'] } },
  mestre: { cartoes: { grupo: ['x'] }, subs: {} },
  recolhidos: { 'mesa:Condições': true, 'm-grupo:Grupo': false },
});

test('a organização vira campos e volta igual', () => {
  assert.deepEqual(deLocal(vazio()), {});
  const destino = vazio();
  paraLocal(anotarOrganizacao({}, deLocal(exemplo()), 5), destino);
  assert.deepEqual(destino, exemplo());
});

test('só o que mudou ganha data nova, e voltar à ordem original também vai', () => {
  const s = anotarOrganizacao({}, deLocal(exemplo()), 1);
  const e = exemplo();
  delete e.ficha.cartoes.mesa;
  e.recolhidos['mesa:Condições'] = false;
  const n = anotarOrganizacao(s, deLocal(e), 9);
  assert.deepEqual(n['ficha.cartoes.mesa'], { v: '', em: 9 });
  assert.deepEqual(n['recolhido.mesa:Condições'], { v: false, em: 9 });
  assert.equal(n['ficha.subs.acoes'].em, 1);
  const outro = exemplo();
  paraLocal(juntar(s, n), outro);
  assert.equal(outro.ficha.cartoes.mesa, undefined);
});

test('texto da nuvem vai e volta, e o estragado é ignorado', () => {
  const s = anotarOrganizacao({}, deLocal(exemplo()), 3);
  assert.deepEqual(camposDe(textoDe(s)), s);
  assert.equal(JSON.parse(textoDe(s)).nome, 'Organização das páginas');
  assert.deepEqual(camposDe('{ruim'), {});
  const ruim = { campos: { 'ficha.cartoes.mesa': { v: '{"a":1}', em: 1 }, 'ficha.subs.x': { v: 4, em: 1 }, 'recolhido.a': { v: 'sim', em: 1 }, 'outra.coisa': { v: '', em: 1 }, 'recolhido.b': { v: true } } };
  assert.deepEqual(camposDe(JSON.stringify(ruim)), {});
});
