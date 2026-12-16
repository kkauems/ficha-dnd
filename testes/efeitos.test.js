// Testes de js/efeitos.js: duração das magias e o que os efeitos mudam na CA e no deslocamento.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EFEITOS_MAGIA as E, rodadasDe, ehInstantanea, tempoRestante, resumoEfeito, caComEfeitos, deslocComEfeitos,
} from '../js/efeitos.js';

test('rodadas de uma duração (1 rodada = 6 s)', () => {
  assert.equal(rodadasDe('1 rodada'), 1);
  assert.equal(rodadasDe('Concentração, até 1 minuto'), 10);
  assert.equal(rodadasDe('Concentração, até 10 minutos'), 100);
  assert.equal(rodadasDe('1 hora'), 600);
  assert.equal(rodadasDe('8 horas'), 4800);
  assert.equal(rodadasDe('10 dias'), 144000);
  assert.equal(rodadasDe('Instantânea'), 0);
  assert.equal(rodadasDe(''), 0);
  assert.equal(rodadasDe(null), 0);
});

test('instantânea', () => {
  assert.ok(ehInstantanea('Instantânea'));
  assert.ok(ehInstantanea('instantaneous'));
  assert.ok(!ehInstantanea('1 minuto'));
  assert.ok(!ehInstantanea(undefined));
});

test('tempo restante em texto', () => {
  assert.equal(tempoRestante(0), 'sem limite');
  assert.equal(tempoRestante(1), '1 rodada');
  assert.equal(tempoRestante(8), '8 rodadas');
  assert.equal(tempoRestante(10), '1 min');
  assert.equal(tempoRestante(540), '54 min');
  assert.equal(tempoRestante(600), '1 h');
  assert.equal(tempoRestante(4700), '7 h 50 min');
});

test('CA com efeitos: Armadura Arcana, Pele de Árvore e bônus somados', () => {
  assert.equal(caComEfeitos(10, [E['mage-armor']], 3), 16);
  assert.equal(caComEfeitos(18, [E['mage-armor']], 3), 18, 'só troca se for maior');
  assert.equal(caComEfeitos(12, [E.barkskin], 0), 16);
  assert.equal(caComEfeitos(17, [E.barkskin], 0), 17);
  assert.equal(caComEfeitos(15, [E.shield, E.haste], 2), 22);
  assert.equal(caComEfeitos(10, [E['mage-armor'], E.shield], 2), 20, 'mínimo antes do bônus');
  assert.equal(caComEfeitos(14, [], 2), 14);
});

test('deslocamento com efeitos mantém o texto', () => {
  assert.equal(deslocComEfeitos('9 m', [E.haste]), '18 m');
  assert.equal(deslocComEfeitos('9 m', [E.longstrider]), '12 m');
  assert.equal(deslocComEfeitos('9 m', [E.longstrider, E.haste]), '24 m', 'soma antes de multiplicar');
  assert.equal(deslocComEfeitos('7,5 m', [E.haste]), '15 m');
  assert.equal(deslocComEfeitos('7,5 m', [E.longstrider]), '10,5 m');
  assert.equal(deslocComEfeitos('—', [E.haste]), '—', 'sem número fica igual');
});

test('Auxílio aumenta o PV máximo pelo círculo', () => {
  assert.deepEqual([1, 2, 3, 5].map(E.aid.pvMax), [5, 5, 10, 20]);
});

test('resumo curto dos efeitos', () => {
  assert.deepEqual(resumoEfeito(E.bless), ['+1d4 em ataques e resistências']);
  assert.deepEqual(resumoEfeito(E.bane), ['−1d4 em ataques e resistências']);
  assert.deepEqual(resumoEfeito(E.haste), ['+2 CA', 'deslocamento ×2', 'vantagem em resistência de DES']);
  assert.deepEqual(resumoEfeito(E.aid, 5), ['+5 PV máximo']);
  assert.deepEqual(resumoEfeito(null), []);
});
