// Testes de js/nuvem/preferencias-regras.js: as escolhas dos Ajustes entre dois aparelhos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anotar, juntar, paraTexto, deTexto } from '../js/nuvem/preferencias-regras.js';

const PADRAO = { 'dados.manual': false, 'tema.semConfirmacoes': false, idioma: 'pt' };

test('só entra o que a pessoa mudou', () => {
  assert.deepEqual(anotar({}, PADRAO, PADRAO, 10), {});
  const s = anotar({}, { ...PADRAO, 'dados.manual': true }, PADRAO, 10, 1);
  assert.deepEqual(s, { 'dados.manual': { v: true, em: 1 } });
  // voltar ao padrão também é uma escolha
  assert.deepEqual(anotar(s, PADRAO, PADRAO, 20), { 'dados.manual': { v: false, em: 20 } });
});

test('entre dois aparelhos vale a escolha mais nova, e no empate a da nuvem', () => {
  const aqui = { 'dados.manual': { v: true, em: 30 }, idioma: { v: 'en', em: 1 } };
  const nuvem = { 'dados.manual': { v: false, em: 20 }, idioma: { v: 'pt', em: 1 }, 'tema.semConfirmacoes': { v: true, em: 5 } };
  assert.deepEqual(juntar(aqui, nuvem), {
    'dados.manual': { v: true, em: 30 }, idioma: { v: 'pt', em: 1 }, 'tema.semConfirmacoes': { v: true, em: 5 },
  });
});

test('texto da nuvem vai e volta, e o estragado é ignorado', () => {
  const s = { idioma: { v: 'en', em: 2 }, 'dados.manual': { v: true, em: 3 } };
  assert.deepEqual(deTexto(paraTexto(s), PADRAO), s);
  assert.equal(paraTexto(s), paraTexto({ 'dados.manual': s['dados.manual'], idioma: s.idioma }));
  assert.deepEqual(deTexto('{ruim', PADRAO), {});
  assert.deepEqual(deTexto(JSON.stringify({ campos: { idioma: { v: 5, em: 1 }, outro: { v: 1, em: 1 } } }), PADRAO), {});
});
