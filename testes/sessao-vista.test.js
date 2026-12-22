// O que o jogador vê de aliados e inimigos na sessão ao vivo, antes e durante o combate, com névoa.
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { montarPublico } = await import('../js/sessao/publico.js');
const { naNevoa, montarMapa } = await import('../js/sessao/mapa.js');
const { novoMapa, colocar, ligarNevoa } = await import('../js/mapa/regras.js');

const mon = (uid, x = {}) => ({ uid, tipo: 'mon', nome: uid, pv: 7, pvMax: 7, cond: [], oculto: false, apelido: '', ...x });
const ordem = () => [mon('Goblin'), mon('Guarda', { aliado: true }), mon('Batedor', { aliado: true, oculto: true })];
const publico = (combate) => montarPublico({ nome: 'X', combate, ordem: ordem(), participantes: [], contaDoCartao: () => '', opcoes: { grupo: 'exato', inimigos: 'aprox' } });
const nomes = (p) => p.lista.map((x) => x.nome);

test('antes do combate o jogador já vê os aliados, mas não os inimigos nem os escondidos', () => {
  const p = publico({ vez: null, rodada: 1 });
  assert.deepEqual(nomes(p), ['Guarda']);
  assert.equal(p.emCombate, false);
});

test('o mestre pode mostrar os inimigos antes do combate', () => {
  assert.deepEqual(nomes(publico({ vez: null, rodada: 1, aVista: true })), ['Goblin', 'Guarda']);
});

test('durante o combate vêm todos os que não estão escondidos', () => {
  assert.deepEqual(nomes(publico({ vez: 'Goblin', rodada: 1 })), ['Goblin', 'Guarda']);
});

test('a névoa não esconde aliados, na lista nem no mapa', () => {
  const mapa = novoMapa(10, 10);
  colocar(mapa, 'Goblin', 1, 1); colocar(mapa, 'Guarda', 3, 3);
  ligarNevoa(mapa);
  assert.deepEqual(ordem().slice(0, 2).map((x) => naNevoa(mapa, x)), [true, false]);
  for (const emCombate of [true, false]) {
    const m = montarMapa({ mapa, ordem: ordem(), emCombate, contaDoCartao: () => '', img: 0 });
    assert.deepEqual(m.quem.map((x) => x.nome), ['Guarda']);
  }
});
