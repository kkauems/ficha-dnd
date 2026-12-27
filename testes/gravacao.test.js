// Gravação segura: ficha sem mudança não sobrescreve o disco, e a falta de espaço não passa em silêncio.
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import './apoio/fetch-local.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const A = await import('../js/armazenamento.js');

test('ficha aberta e sem mudança não grava por cima do que outra aba escreveu', () => {
  const minha = A.carregar();
  const outra = A.lerPersonagem(minha.id);
  outra.nome = 'Editado na outra aba';
  assert.equal(A.salvarAgora(outra), true);
  assert.equal(A.salvarAgora(minha), true); // sem mudança: não grava
  assert.equal(A.lerPersonagem(minha.id).nome, 'Editado na outra aba');
});

test('ficha excluída em outro lugar não volta sozinha', () => {
  const f = A.lerPersonagem(A.carregar().id);
  A.apagarPersonagemLocal(f.id);
  f.nome = 'Fantasma';
  assert.equal(A.salvarAgora(f), false);
  assert.equal(A.lerTextoPersonagem(f.id), null);
});

test('sem espaço, gravar o que veio da nuvem e criar ficha dão erro', () => {
  const antes = localStorage.setItem;
  localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  try {
    assert.throws(() => A.gravarTextoPersonagem('x', '{}'), /falta espaço/);
    assert.throws(() => A.adicionarPersonagem({}), /falta espaço/);
  } finally {
    localStorage.setItem = antes;
  }
});
