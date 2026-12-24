// Guia de Van Richten: linhagens (+2 e +1 ou +1 em três), antecedentes e traços.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, racaPorId } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { infoHabilidade } from '../js/nucleo/habilidades.js';
import { cartaoRaca } from '../js/abas/raca.js';
import { normalizar } from '../js/armazenamento.js';
import { vantagemPorEfeito } from '../js/combate/efeitos-rolagem.js';
import { parcelasDaRaca, moverBonus, dividirBonus, aplicarBonusDaRaca, ondeEntram } from '../js/nucleo/origem.js';

const LINHAGENS = ['dhampir', 'sangue-de-bruxa', 'renascido'];
const nova = () => {
  const f = fichaNova();
  f.atr = { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 };
  definirFicha(f);
  return f;
};

test('três linhagens com resumo em cada traço próprio', () => {
  for (const id of LINHAGENS) {
    const r = racaPorId(id);
    assert.equal(r.fonte, 'Guia de Van Richten');
    for (const t of r.tracos.filter((x) => !/^(Tamanho|Visão)/.test(x))) assert.ok(infoHabilidade(t).resumo, t);
  }
});

test('+2 e +1 vira +1 em três e desfaz o que já tinha somado', () => {
  const f = nova();
  const r = racaPorId('dhampir');
  f.racaId = r.id;
  moverBonus(f, r, 0, 'con');
  moverBonus(f, r, 1, 'des');
  assert.ok(aplicarBonusDaRaca(f, r));
  assert.deepEqual([f.atr.con, f.atr.des], [12, 11]);
  assert.ok(dividirBonus(f, r, true));
  assert.deepEqual([f.atr.con, f.atr.des], [10, 10]);
  assert.deepEqual(parcelasDaRaca(r, f).map((p) => p.valor), [1, 1, 1]);
  ['for', 'des', 'con'].forEach((a, k) => moverBonus(f, r, k, a));
  assert.ok(aplicarBonusDaRaca(f, r));
  assert.deepEqual([f.atr.for, f.atr.des, f.atr.con], [11, 11, 11]);
  const g = normalizar(structuredClone(f));
  assert.deepEqual(ondeEntram(g, r), ['for', 'des', 'con']);
  assert.match(cartaoRaca(), /raca-dividir/);
});

test('Renascido tem vantagem no teste contra a morte', () => {
  const f = nova();
  assert.equal(vantagemPorEfeito({ tipo: 'morte' }), null);
  f.racaId = 'renascido';
  assert.match(vantagemPorEfeito({ tipo: 'morte' }).texto, /Natureza Imortal/);
});
