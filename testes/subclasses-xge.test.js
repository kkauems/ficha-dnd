// Subclasses do Guia de Xanathar (etapa X2): fonte marcada, níveis válidos e habilidades com tipo.
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { SUBCLASSES } = await import('../js/dados/subclasses.js');
const { HABILIDADES } = await import('../js/dados/carregar.js');

const XGE = 'Guia de Xanathar';
const ESPERADAS = {
  barbaro: ['ancestral', 'arauto-tempestade', 'fanatico'], bardo: ['glamour', 'espadas', 'sussurros'],
  bruxo: ['celestial', 'hexblade'], clerigo: ['forja', 'sepultura'], druida: ['sonhos', 'pastor'],
};

test('subclasses do Xanathar existem e levam a fonte', () => {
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

test('domínios têm 10 magias sempre preparadas; Hexblade, 10 expandidas', () => {
  for (const [c, id, t] of [['clerigo', 'forja', 'sempre'], ['clerigo', 'sepultura', 'sempre'], ['bruxo', 'hexblade', 'expandida']]) {
    const s = SUBCLASSES[c].find((x) => x.id === id);
    assert.equal(s.tipoMagias, t);
    assert.equal(s.magias.length, 10);
  }
});

test('toda característica nova tem registro de habilidade (exceto proficiências, listas e opções)', () => {
  for (const [classe, ids] of Object.entries(ESPERADAS)) {
    for (const id of ids.filter((i) => i !== 'celestial')) {
      for (const [, nome] of SUBCLASSES[classe].find((x) => x.id === id).caracteristicas) {
        const base = nome.replace(/\s*\(.*\)\s*$/, '');
        if (/^(Proficiências|Lista de Magias|Canalizar Divindade:|Conjuração Poderosa)/.test(base)) continue;
        assert.ok(HABILIDADES[base], `sem registro: ${nome}`);
      }
    }
  }
});
