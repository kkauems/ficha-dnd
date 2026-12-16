// Testes da busca na ficha inteira (js/busca/indice.js): acentos, trecho marcado e pontuação.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { semAcento, trechoBusca, procurar } from '../js/busca/indice.js';

test('semAcento: tira acentos e maiúsculas sem mudar o tamanho', () => {
  const t = semAcento('Ação Mágica');
  assert.equal(t.join(''), 'acao magica');
  assert.equal(t.length, 'Ação Mágica'.length);
});

test('trechoBusca: marca o termo no texto original, com acento', () => {
  assert.equal(trechoBusca('Poção de cura', ['pocao']), '<mark>Poção</mark> de cura');
  assert.equal(trechoBusca('Nada aqui', ['xyz']), 'Nada aqui');
});

// O índice tira o texto puro do HTML do guia: aqui basta apagar as marcas.
document.createElement = () => ({ set innerHTML(h) { this.textContent = String(h).replace(/<[^>]*>/g, ''); } });

test('procurar: acha NPC do diário e título vale mais que o texto', () => {
  const f = fichaNova();
  f.diario.npcs.push({ uid: 'n1', nome: 'Bartolo', papel: 'Taverneiro', local: '', atitude: '', notas: '' });
  f.diario.npcs.push({ uid: 'n2', nome: 'Lia', papel: '', local: '', atitude: '', notas: 'Irmã do Bartolo' });
  definirFicha(f);
  const res = procurar('bartolo').filter((r) => r.e.grupo === 'Diário');
  assert.deepEqual(res.map((r) => r.e.titulo), ['Bartolo', 'Lia']);
  assert.equal(procurar('   ').length, 0);
});
