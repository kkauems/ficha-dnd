// Subclasses do Guia de Xanathar (etapa X3): guerreiro, monge, paladino e patrulheiro.
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { SUBCLASSES } = await import('../js/dados/subclasses.js');
const { HABILIDADES } = await import('../js/dados/carregar.js');

const XGE = 'Guia de Xanathar';
const ESPERADAS = {
  guerreiro: ['arqueiro-arcano', 'cavaleiro', 'samurai'], monge: ['mestre-bebado', 'kensei', 'alma-solar'],
  paladino: ['conquista', 'redencao'], patrulheiro: ['andarilho-horizonte', 'cacador-sombras', 'matador-monstros'],
};

test('subclasses X3 existem, levam a fonte e têm níveis válidos', () => {
  for (const [classe, ids] of Object.entries(ESPERADAS)) {
    for (const id of ids) {
      const s = SUBCLASSES[classe].find((x) => x.id === id);
      assert.ok(s, `${classe}/${id}`);
      assert.equal(s.fonte, XGE);
      assert.ok(s.caracteristicas.length >= 4);
      for (const [n] of s.caracteristicas) assert.ok(n >= 1 && n <= 20);
    }
  }
});

test('juramentos têm 10 magias sempre preparadas; patrulheiros, 5', () => {
  for (const id of ESPERADAS.paladino) assert.equal(SUBCLASSES.paladino.find((x) => x.id === id).magias.length, 10);
  for (const id of ESPERADAS.patrulheiro) assert.equal(SUBCLASSES.patrulheiro.find((x) => x.id === id).magias.length, 5);
});

test('toda característica nova tem registro de habilidade', () => {
  for (const [classe, ids] of Object.entries(ESPERADAS)) {
    for (const id of ids) {
      for (const [, nome] of SUBCLASSES[classe].find((x) => x.id === id).caracteristicas) {
        if (/^Canalizar Divindade:/.test(nome) || /^Magia do /.test(nome)) continue;
        assert.ok(HABILIDADES[nome] || HABILIDADES[nome.replace(/\s*\(.*\)\s*$/, '')], `sem registro: ${nome}`);
      }
    }
  }
});
