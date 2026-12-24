// Guia de Van Richten: linhagens (+2 e +1 ou +1 em três), antecedentes e traços.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, racaPorId } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { infoHabilidade } from '../js/nucleo/habilidades.js';
import { parcelasDaRaca } from '../js/nucleo/origem.js';
import { vantagemPorEfeito } from '../js/combate/efeitos-rolagem.js';

test('três linhagens com bônus livre e resumo em cada traço próprio', () => {
  for (const id of ['dhampir', 'sangue-de-bruxa', 'renascido']) {
    const r = racaPorId(id);
    assert.equal(r.fonte, 'Guia de Van Richten');
    assert.deepEqual(parcelasDaRaca(r).map((p) => p.valor), [2, 1]);
    for (const t of r.tracos.filter((x) => !/^(Tamanho|Visão)/.test(x))) assert.ok(infoHabilidade(t).resumo, t);
  }
});

test('Renascido tem vantagem no teste contra a morte', () => {
  const f = fichaNova();
  definirFicha(f);
  assert.equal(vantagemPorEfeito({ tipo: 'morte' }), null);
  f.racaId = 'renascido';
  assert.match(vantagemPorEfeito({ tipo: 'morte' }).texto, /Natureza Imortal/);
});
