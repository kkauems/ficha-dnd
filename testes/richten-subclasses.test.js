// Guia de Van Richten: o livro liga e desliga, e as duas subclasses (Colégio dos Espíritos e O Morto-Vivo).
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RICHTEN, LIVROS, ligarLivro, filtrarFontes } from '../js/nucleo/fontes.js';
import { SUBCLASSES } from '../js/dados/subclasses.js';
import { infoHabilidade } from '../js/nucleo/habilidades.js';
import { MAGIAS, magiasDaSubclasse } from '../js/nucleo/catalogo.js';
import { novaClasse } from '../js/regras.js';

const PAR = [['bardo', 'espiritos', [3, 6, 14]], ['bruxo', 'morto-vivo', [1, 6, 10, 14]]];
const acha = (classe, id) => SUBCLASSES[classe].find((s) => s.id === id);

test('o livro está na lista e as subclasses somem com ele desligado', () => {
  assert.ok(LIVROS.some((l) => l.fonte === RICHTEN));
  for (const [classe, id] of PAR) assert.equal(acha(classe, id)?.fonte, RICHTEN);
  ligarLivro(RICHTEN, false);
  for (const [classe, id] of PAR) {
    assert.ok(!filtrarFontes(SUBCLASSES[classe]).some((s) => s.id === id));
    assert.ok(filtrarFontes(SUBCLASSES[classe], [id]).some((s) => s.id === id), 'a que está em uso fica');
  }
  ligarLivro(RICHTEN, true);
});

test('níveis, resumos e magias', () => {
  for (const [classe, id, niveis] of PAR) {
    const s = acha(classe, id);
    assert.deepEqual([...new Set(s.caracteristicas.map(([n]) => n))], niveis);
    for (const [, nome] of s.caracteristicas) {
      if (nome !== 'Lista de Magias Expandida') assert.ok(infoHabilidade(nome), nome);
    }
    const nomes = new Set(MAGIAS.map((m) => m.en?.toLowerCase()));
    for (const n of s.magias) assert.ok(nomes.has(n.toLowerCase()), n);
  }
  assert.equal(magiasDaSubclasse({ ...novaClasse('bruxo'), subclasse: 'morto-vivo', nivel: 9 }).length, 10);
});
