import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { criarTradutor } from '../js/idioma/traduzir.js';

const ler = (n) => JSON.parse(readFileSync(new URL(`../data/idioma/en-${n}.json`, import.meta.url), 'utf8'));
const t = criarTradutor({ ...ler('jogo'), ...ler('interface') }, ler('padroes'));

test('traduz texto exato, com números, padrões e partes', () => {
  assert.equal(t('Cancelar'), 'Cancel');
  assert.equal(t('  Cancelar '), '  Cancel ');
  assert.equal(t('PV 12/30'), 'HP 12/30');
  assert.equal(t('Adicionar: Bola de Fogo'), 'Add: Fireball');
  assert.equal(t('Evocação · 1 ação · 18 m'), 'Evocation · 1 action · 18 m');
});

test('o que não conhece fica em português, e inglês não é traduzido de novo', () => {
  assert.equal(t('Meu cavalo chamado Pé de Pano'), 'Meu cavalo chamado Pé de Pano');
  assert.equal(t('Fireball'), 'Fireball');
  assert.equal(t('12'), '12');
});

test('dicionários não perdem nem inventam números', () => {
  const contar = (s) => (s.match(/#/g) || []).length;
  for (const n of ['interface', 'jogo']) {
    for (const [pt, en] of Object.entries(ler(n))) assert.equal(contar(en), contar(pt), pt);
  }
});

test('conta Google, backup e classes no topo', () => {
  assert.equal(t('Feiticeiro 5 / Bruxo 1'), 'Sorcerer 5 / Warlock 1');
  assert.equal(t('. Última sincronização: agora há pouco.'), '. Last sync: just now.');
  assert.equal(t('último: há 1 dia'), 'last: 1 day ago');
  assert.equal(t('Ajuda'), 'Help');
});
