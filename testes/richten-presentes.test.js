// Guia de Van Richten: Presentes Sombrios na aba Características.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { RICHTEN, ligarLivro } from '../js/nucleo/fontes.js';
import { infoHabilidade } from '../js/nucleo/habilidades.js';
import { gruposGerais, blocoEscolhas, textoEscolhas } from '../js/abas/escolhas.js';

test('oito presentes; somem com o livro desligado, mas o escolhido fica', () => {
  ligarLivro(RICHTEN, true);
  const f = fichaNova();
  definirFicha(f);
  const [g] = gruposGerais();
  assert.equal(g.itens.length, 8);
  for (const x of g.itens.filter((y) => y.usos)) assert.ok(infoHabilidade(x.nome).usos, x.nome);
  ligarLivro(RICHTEN, false);
  assert.equal(gruposGerais().length, 0);
  f.escolhasRaca = { [g.id]: ['observadores'] };
  assert.equal(gruposGerais().length, 1);
  assert.match(blocoEscolhas(gruposGerais(), null), /Observadores[\s\S]*Controlar usos/);
  assert.match(textoEscolhas(gruposGerais(), null), /Observadores/);
  ligarLivro(RICHTEN, true);
});
