import test from 'node:test';
import assert from 'node:assert/strict';
import './apoio/fetch-local.js';
import { lerCor } from '../js/nucleo/cor.js';
import { normalizar } from '../js/armazenamento.js';
import { lerResumo, montarPublico, lerPublico } from '../js/sessao/publico.js';

test('cor: só id de paleta ou #rrggbb; o resto vira a padrão', () => {
  assert.equal(lerCor('rubi'), 'rubi');
  assert.equal(lerCor('#12ab9F'), '#12ab9F');
  for (const v of ['red;x', '#123', 'url(a)', '"><img>', 5, undefined]) assert.equal(lerCor(v), '');
  assert.equal(normalizar({ nome: 'A', cor: 'safira' }).cor, 'safira');
  assert.equal(normalizar({ nome: 'A', cor: 'a" onload="x' }).cor, '');
  assert.equal(normalizar({ nome: 'A' }).cor, '');
});

test('cor: chega ao mestre e aos outros jogadores', () => {
  const resumo = lerResumo(JSON.stringify({ nome: 'A', cor: 'ametista' }));
  assert.equal(resumo.cor, 'ametista');
  const p = montarPublico({ nome: 'S', combate: { vez: null, rodada: 1 }, ordem: [{ uid: '1', ref: 'r', tipo: 'pj', nome: 'A', cond: [] }], participantes: [{ conta: 'c', resumo }], contaDoCartao: () => 'c', opcoes: {} });
  const lido = lerPublico(JSON.stringify(p));
  assert.equal(lido.lista[0].cor, 'ametista');
  assert.equal(lido.grupo[0].cor, 'ametista');
});

test('cor: no papel, o tom claro da cor da ficha, sempre legível sobre branco', async () => {
  globalThis.window ??= globalThis;
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  globalThis.document ??= {};
  document.documentElement = { dataset: {}, style: { setProperty() {} }, toggleAttribute() {}, removeAttribute() {} };
  document.querySelector ??= () => null;
  await import('../js/tema.js');
  globalThis.FichaTema ??= window.FichaTema;
  const { corPapel } = await import('../js/nucleo/cor.js');
  assert.equal(corPapel('rubi'), '#bf2f4a');
  assert.equal(corPapel('safira'), '#2a5fc0');
  assert.equal(corPapel(''), corPapel('ouro'));
  const canal = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luz = (h) => [0.2126, 0.7152, 0.0722].reduce((t, peso, i) => t + peso * canal(parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16) / 255), 0);
  for (const c of ['#ffffff', '#ffee00', '#7fd6e0', 'gelo', 'ouro', 'cobre', 'esmeralda']) {
    assert.ok(1.05 / (luz(corPapel(c)) + 0.05) >= 4.5, `${c} vira ${corPapel(c)}`);
  }
});
