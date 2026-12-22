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
  for (const n of ['interface', 'jogo']) { // en-conteudo troca "1 vez" por "once": conferido à parte
    for (const [pt, en] of Object.entries(ler(n))) assert.equal(contar(en), contar(pt), pt);
  }
});

test('conta Google, backup e classes no topo', () => {
  assert.equal(t('Feiticeiro 5 / Bruxo 1'), 'Sorcerer 5 / Warlock 1');
  assert.equal(t('. Última sincronização: agora há pouco.'), '. Last sync: just now.');
  assert.equal(t('último: há 1 dia'), 'last: 1 day ago');
  assert.equal(t('Ajuda'), 'Help');
});

test('descrições do jogo: nada vazio e todas as magias do SRD têm texto em inglês', () => {
  const conteudo = ler('conteudo');
  assert.ok(Object.values(conteudo).every((v) => v.trim()));
  const pt = JSON.parse(readFileSync(new URL('../data/descricoes-pt.json', import.meta.url), 'utf8'));
  const en = ler('magias-srd');
  assert.deepEqual(Object.keys(pt).filter((id) => !en[id]?.d), []);
  assert.equal(criarTradutor(conteudo)(Object.keys(conteudo)[0]), Object.values(conteudo)[0]);
});

test('modo mestre: frases com nomes e rótulos com pontuação, sem pegar texto alheio', () => {
  const m = criarTradutor({ ...ler('monstros'), ...ler('jogo'), ...ler('mestre'), ...ler('interface') }, ler('padroes'));
  assert.equal(m('Rodada 2, vez de Ana'), "Round 2, Ana's turn");
  assert.equal(m('Vendaval:'), 'Windstorm:');
  assert.equal(m('Poção de Xyz'), 'Poção de Xyz');
  assert.equal(m('Meu nível de sono é alto.'), 'Meu nível de sono é alto.');
});

test('fichas de monstros em inglês têm as mesmas criaturas, ações e números', () => {
  const dado = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url), 'utf8'));
  const pt = dado('monstros-fichas');
  const en = dado('monstros-fichas-en');
  assert.deepEqual(Object.keys(en), Object.keys(pt));
  for (const [id, x] of Object.entries(pt)) {
    assert.deepEqual([en[id].ca, en[id].pv, en[id].nome], [x.ca, x.pv, x.nome], id);
    assert.deepEqual(en[id].acoes.map((a) => [a.acerto, a.dano, a.cd]), x.acoes.map((a) => [a.acerto, a.dano, a.cd]), id);
  }
});
