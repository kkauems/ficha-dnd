// Caldeirão de Tasha, etapa T2: características opcionais de classe, estilos, manobras, metamagia e invocações.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { TASHA, ligarLivro, filtrarFontes } from '../js/nucleo/fontes.js';
import { GRUPOS_OPCOES } from '../js/dados/opcoes.js';
import { HABILIDADES } from '../js/dados/carregar.js';
import { infoHabilidade } from '../js/nucleo/habilidades.js';
import { listaCaracteristicas } from '../js/abas/caracteristicas.js';
import { gruposDaClasse, bloqueioOpcao } from '../js/abas/escolhas.js';
import { expressaoDano } from '../js/nucleo/calculos.js';

const cl = (classe, nivel, escolhas = {}, subclasse = '') => ({ ...novaClasse(classe), nivel, escolhas, subclasse });
const nomes = (c) => listaCaracteristicas(c).map(([, n]) => n);
const grupos = (c) => gruposDaClasse(c).map((g) => g.id);
beforeEach(() => { ligarLivro(TASHA, true); definirFicha(fichaNova()); });

test('nada muda na classe até ligar uma opcional', () => {
  const c = cl('patrulheiro', 10);
  assert.ok(nomes(c).some((n) => n.startsWith('Inimigo Favorito')));
  assert.ok(!nomes(c).some((n) => n.startsWith('Adversário')));
  assert.ok(grupos(c).includes('inimigo-favorito') && grupos(c).includes('opcionais-patrulheiro'));
});

test('opcional que troca tira a original e o grupo de escolhas dela', () => {
  const c = cl('patrulheiro', 6, { 'opcionais-patrulheiro': ['adversario-favorito', 'explorador-habil'] });
  assert.ok(!nomes(c).some((n) => /^(Inimigo Favorito|Explorador Natural)/.test(n)));
  assert.ok(nomes(c).includes('Adversário Favorito'));
  assert.ok(nomes(c).includes('Explorador Hábil: Andarilho'));
  assert.ok(!nomes(c).includes('Explorador Hábil: Incansável'), 'só no nível 10');
  assert.ok(!grupos(c).includes('inimigo-favorito') && !grupos(c).includes('explorador-natural'));
});

test('Golpes Abençoados troca a característica do domínio, no nível 8', () => {
  const e = { 'opcionais-clerigo': ['golpes-abencoados'] };
  assert.ok(nomes(cl('clerigo', 8, {}, 'vida')).includes('Golpe Divino'));
  assert.ok(!nomes(cl('clerigo', 8, e, 'vida')).includes('Golpe Divino'));
  assert.ok(!nomes(cl('clerigo', 8, e, 'luz')).includes('Conjuração Poderosa'));
  assert.ok(!nomes(cl('clerigo', 7, e, 'vida')).includes('Golpes Abençoados'));
});

test('Companheiro Primitivo só para Mestre das Feras', () => {
  const item = GRUPOS_OPCOES.find((g) => g.id === 'opcionais-patrulheiro').itens.find((x) => x.id === 'companheiro-primitivo');
  assert.match(bloqueioOpcao(item, cl('patrulheiro', 5, {}, 'cacador')), /Mestre das Feras/);
  assert.equal(bloqueioOpcao(item, cl('patrulheiro', 5, {}, 'mestre-feras')), '');
});

test('toda opcional tem registro de habilidade, e as trocas existem de verdade', () => {
  for (const g of GRUPOS_OPCOES.filter((x) => x.opcional)) {
    assert.equal(g.fonte, TASHA);
    const max = cl(g.classe, 20);
    const base = [...nomes(max), 'Golpe Divino', 'Conjuração Poderosa', 'Companheiro do Patrulheiro'];
    for (const x of g.itens) {
      for (const [, n] of x.caracs || [[0, x.nome]]) assert.ok(HABILIDADES[n], n);
      for (const t of x.troca || []) assert.ok(base.some((b) => b.startsWith(t)), `${g.classe}: ${t}`);
      for (const t of x.trocaGrupos || []) assert.ok(GRUPOS_OPCOES.some((y) => y.id === t), t);
    }
  }
  assert.equal(infoHabilidade('Aproveitar o Poder Divino (paladino)').usos, '1;7:2;15:3');
});

test('livro desligado: some o que é do Tasha, menos o que a ficha já usa', () => {
  const c = cl('clerigo', 8, { 'opcionais-clerigo': ['golpes-abencoados'] });
  ligarLivro(TASHA, false);
  assert.ok(!grupos(cl('clerigo', 8)).includes('opcionais-clerigo'));
  assert.ok(grupos(c).includes('opcionais-clerigo') && nomes(c).includes('Golpes Abençoados'));
  assert.ok(!nomes(cl('feiticeiro', 5)).includes('Orientação Mágica'));
  const met = GRUPOS_OPCOES.find((g) => g.id === 'metamagia').itens;
  assert.equal(met.length - filtrarFontes(met).length, 2);
});

test('Técnica Superior abre a escolha de uma manobra', () => {
  assert.ok(!grupos(cl('guerreiro', 1)).includes('manobra-tecnica'));
  const c = cl('guerreiro', 1, { 'estilo-guerreiro': ['tecnica-superior'] });
  const g = gruposDaClasse(c).find((x) => x.id === 'manobra-tecnica');
  assert.equal(g.itens.length, 23);
});

test('Combate com Armas de Arremesso: +2 só quando a arma é arremessada', () => {
  const f = fichaNova();
  f.classes = [cl('guerreiro', 1, { 'estilo-guerreiro': ['arremesso'] })];
  const at = { uid: 'a', origem: 'arma:azagaia', atr: 'for', dano: '1d6', somarMod: true, bonusDano: 0, distancia: false };
  f.ataques = [at];
  definirFicha(f);
  assert.equal(expressaoDano(at).mod, 0);
  assert.equal(expressaoDano({ ...at, arremessada: true }).mod, 2);
  assert.equal(expressaoDano({ ...at, origem: 'arma:clava', arremessada: true }).mod, 0);
});
