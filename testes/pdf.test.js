// PDF: montagem do HTML das páginas (js/pdf/html.js) e o botão "Gerar PDF" no registro de ações.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { temAcao } from '../js/nucleo/acoes.js';
import { htmlImpressao } from '../js/pdf/html.js';
import '../js/pdf/gerar.js';

const paginas = (html) => html.split('class="im-pagina"').length - 1;

test('ficha sem magia tem 2 páginas; conjurador ganha a página de magias', () => {
  const f = fichaNova();
  f.nome = 'Teste <b>';
  definirFicha(f);
  const sem = htmlImpressao();
  assert.equal(paginas(sem), 2);
  assert.ok(sem.includes('Teste &lt;b&gt;'), 'nome escapado');
  f.classes = [novaClasse('mago')];
  f.magia.lista = [{ uid: 'm1', nome: 'Bola de Fogo', srd: 'fireball', nivel: 3, preparada: true }];
  const com = htmlImpressao();
  assert.equal(paginas(com), 3);
  assert.ok(com.includes('Bola de Fogo') && com.includes('Truques'));
});

test('botão Gerar PDF está no registro de ações', () => {
  assert.ok(temAcao('imprimir'));
});
