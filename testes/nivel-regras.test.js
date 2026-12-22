// Guia de subir de nível: níveis de aumento, magias novas, aplicar +2 / +1+1 com teto de 20.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { niveisDeAumento, dariaAumento, novasMagias, aplicarAumento, magiasDisponiveis, truquesConhecidos } = await import('../js/nucleo/nivel-regras.js');
const { fichaNova } = await import('../js/regras.js');

test('níveis de aumento: padrão, guerreiro e ladino', () => {
  assert.deepEqual(niveisDeAumento('mago'), [4, 8, 12, 16, 19]);
  assert.ok(dariaAumento('guerreiro', 6) && dariaAumento('guerreiro', 14) && !dariaAumento('mago', 6));
  assert.ok(dariaAumento('ladino', 10) && !dariaAumento('guerreiro', 10));
});

test('magias novas por nível', () => {
  assert.deepEqual(novasMagias('feiticeiro', 3), { truques: 1, magias: 1, grimorio: 0 }); // 3→4: truque 4→5, magias 4→5
  assert.deepEqual(novasMagias('mago', 9), { truques: 1, magias: 0, grimorio: 2 });
  assert.deepEqual(novasMagias('guerreiro', 4), { truques: 0, magias: 0, grimorio: 0 });
  assert.equal(novasMagias('patrulheiro', 1).magias, 2);
  assert.equal(truquesConhecidos('bardo', 10), 4);
});

test('aplicar aumento: +2, +1/+1, teto de 20 e escolha inválida', () => {
  const f = fichaNova();
  f.atr.for = 15; f.atr.des = 19; f.atr.con = 12;
  assert.deepEqual(aplicarAumento(f, { modo: 'dois', a: 'for' }), [['for', 2]]);
  assert.equal(f.atr.for, 17);
  assert.deepEqual(aplicarAumento(f, { modo: 'um-um', a: 'des', b: 'con' }), [['des', 1], ['con', 1]]);
  assert.deepEqual(aplicarAumento(f, { modo: 'dois', a: 'des' }), []); // já em 20
  assert.deepEqual(aplicarAumento(f, { modo: 'um-um', a: 'con', b: 'con' }), []);
  assert.deepEqual(aplicarAumento(f, null), []);
});

test('magias disponíveis: lista da classe, círculo e já na ficha', () => {
  const m = [{ id: 'a', nivel: 0, classes: ['mago'] }, { id: 'b', nivel: 2, classes: ['mago'] }, { id: 'c', nivel: 3, classes: ['mago'] }, { id: 'd', nivel: 1, classes: ['clerigo'] }];
  assert.deepEqual(magiasDisponiveis(m, 'mago', 2, new Set(), false).map((x) => x.id), ['b']);
  assert.deepEqual(magiasDisponiveis(m, 'mago', 2, new Set(['a']), true), []);
});

test('Cavaleiro Arcano e Trapaceiro Arcano: truques e magias novas pela subclasse', () => {
  assert.deepEqual(novasMagias('guerreiro', 2, 'cavaleiro-arcano'), { truques: 2, magias: 3, grimorio: 0 });
  assert.deepEqual(novasMagias('ladino', 2, 'trapaceiro-arcano'), { truques: 3, magias: 3, grimorio: 0 });
  assert.deepEqual(novasMagias('guerreiro', 3, 'cavaleiro-arcano'), { truques: 0, magias: 1, grimorio: 0 });
  assert.deepEqual(novasMagias('guerreiro', 9, 'cavaleiro-arcano'), { truques: 1, magias: 1, grimorio: 0 });
  assert.deepEqual(novasMagias('ladino', 9, 'trapaceiro-arcano'), { truques: 1, magias: 1, grimorio: 0 });
  assert.deepEqual(novasMagias('ladino', 19, 'trapaceiro-arcano'), { truques: 0, magias: 1, grimorio: 0 });
  assert.deepEqual(novasMagias('guerreiro', 2, 'campeao'), { truques: 0, magias: 0, grimorio: 0 }, 'outra subclasse não ganha magias');
  assert.deepEqual(novasMagias('guerreiro', 2), { truques: 0, magias: 0, grimorio: 0 });
});
