// O que cabe em cada parte do turno (js/sessao/opcoes-turno.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { opcoesDoTurno } = await import('../js/sessao/opcoes-turno.js');

test('ataques, magias pelo tempo e habilidades pelo tipo', () => {
  const r = opcoesDoTurno({
    ataques: [{ uid: 'a', nome: 'Espada' }, { uid: 'b', nome: '  ' }],
    magias: [{ i: 0, nome: 'Curar Ferimentos', tempo: '1 ação' }, { i: 1, nome: 'Palavra Curativa', tempo: '1 ação bônus' }, { i: 2, nome: 'Escudo', tempo: '1 reação' }, { i: 3, nome: 'Alarme', tempo: '1 minuto' }, { i: 4, nome: 'Própria' }],
    habs: [{ nome: 'Ação Ardilosa', tipo: 'B' }, { nome: 'Ação Ardilosa', tipo: 'B' }, { nome: 'Sorte', tipo: 'P' }],
  });
  assert.deepEqual(r.acao.map((x) => x.nome), ['Espada', 'Curar Ferimentos']);
  assert.deepEqual(r.bonus.map((x) => x.nome), ['Palavra Curativa', 'Ação Ardilosa']);
  assert.deepEqual(r.reacao.map((x) => x.nome), ['Escudo']);
});
