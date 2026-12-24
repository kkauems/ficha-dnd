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
