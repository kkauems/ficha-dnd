// Favoritos da Mesa: fixar, desafixar, ficha antiga e o que dá para fixar.
import './apoio/dom-minimo.js';
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { normalizar } = await import('../js/armazenamento.js');
const { alternarFavorito, limparFavoritos, idDoFavorito, tipoDoFavorito } = await import('../js/nucleo/favoritos.js');
const { definirFicha } = await import('../js/nucleo/estado.js');
const { favoritaveis, mesaFavoritos } = await import('../js/abas/mesa-favoritos.js');

test('fixar e desafixar', () => {
  const f = normalizar({});
  assert.deepEqual(f.favoritos, []);
  assert.equal(alternarFavorito(f, 'item:abc'), true);
  assert.deepEqual(f.favoritos, ['item:abc']);
  assert.equal(alternarFavorito(f, 'item:abc'), false);
  assert.deepEqual(f.favoritos, []);
});

test('lista estragada é limpa', () => {
  assert.deepEqual(limparFavoritos(['ataque:a', 'ataque:a', 'x:1', 7, null, 'item:']), ['ataque:a']);
  assert.deepEqual(limparFavoritos('ataque:a'), []);
  assert.equal(tipoDoFavorito('hab:classe|guerreiro||x'), 'hab');
  assert.equal(idDoFavorito('hab:classe|guerreiro||x'), 'classe|guerreiro||x');
});

test('cartão mostra o que foi fixado e ignora o que sumiu', () => {
  const f = normalizar({ inventario: [{ uid: 'p1', nome: 'Poção', qtd: 2 }], ataques: [{ uid: 'a1', nome: 'Espada' }] });
  definirFicha(f);
  const ajudas = { doAtaque: () => '', conjurarDoAtaque: () => '' };
  assert.match(mesaFavoritos(ajudas), /Fixar favoritos aqui/);
  const grupos = Object.fromEntries(favoritaveis());
  assert.deepEqual(grupos.Itens.map((x) => x.chave), ['item:p1']);
  f.favoritos = ['item:p1', 'ataque:a1', 'magia:nao-existe'];
  const html = mesaFavoritos(ajudas);
  assert.match(html, /Poção/);
  assert.match(html, /Espada/);
  assert.ok(html.indexOf('Poção') < html.indexOf('Espada'));
});
