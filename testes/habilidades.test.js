import test from 'node:test';
import assert from 'node:assert/strict';
import './apoio/fetch-local.js';
import { infoHabilidade, passaFiltroHab, TIPOS_HAB } from '../js/nucleo/habilidades.js';
import { CARACTERISTICAS_SRD, HABILIDADES } from '../js/dados/carregar.js';

test('tipo, recarga e resumo pelo nome, ignorando o que vem entre parênteses', () => {
  assert.equal(infoHabilidade('Fúria').tipo, 'B');
  assert.equal(infoHabilidade('Canalizar Divindade (2/descanso)').recarga, 'cl');
  assert.equal(infoHabilidade('Inspiração de Bardo (d8)').tipo, 'B');
  assert.equal(infoHabilidade('Ataque Extra (2)').tipo, 'P');
});

test('sem registro: Canalizar Divindade é ação; o resto é passiva', () => {
  assert.equal(infoHabilidade('Canalizar Divindade: Algo Novo').tipo, 'A');
  assert.equal(infoHabilidade('Habilidade Inventada').tipo, 'P');
  assert.equal(infoHabilidade('Característica do Caminho').tipo, 'M');
});

test('filtro por tipo', () => {
  assert.ok(passaFiltroHab('B', 'ativas'));
  assert.ok(!passaFiltroHab('P', 'ativas'));
  assert.ok(passaFiltroHab('P', ''));
  assert.ok(passaFiltroHab('R', 'R'));
});

test('feiticeiro nível 5 recebe Orientação Mágica; todo tipo registrado existe', () => {
  assert.ok(CARACTERISTICAS_SRD.feiticeiro.some(([n, nome]) => n === 5 && nome === 'Orientação Mágica'));
  for (const [nome, [t]] of Object.entries(HABILIDADES)) assert.ok(t in TIPOS_HAB, nome);
});
