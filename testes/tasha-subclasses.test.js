// Caldeirão de Tasha, etapas T3 e T4: subclasses das 12 classes, suas magias, usos e escolhas.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { TASHA, ligarLivro, filtrarFontes } from '../js/nucleo/fontes.js';
import { SUBCLASSES, subclassePorId } from '../js/dados/subclasses.js';
import { infoHabilidade } from '../js/nucleo/habilidades.js';
import { calcularUsos } from '../js/nucleo/usos.js';
import { magiaPorEn, magiasDaSubclasse } from '../js/nucleo/catalogo.js';
import { gruposDaClasse } from '../js/abas/escolhas.js';
import { bonusDanoCaracteristicas } from '../js/nucleo/calculos.js';

const POR_CLASSE = {
  barbaro: ['fera', 'magia-selvagem'], bardo: ['criacao', 'eloquencia'], clerigo: ['ordem', 'paz', 'crepusculo'],
  druida: ['esporos', 'estrelas', 'fogo-selvagem'], guerreiro: ['guerreiro-psi', 'cavaleiro-runas'],
  monge: ['misericordia', 'eu-astral'], paladino: ['gloria', 'vigilantes'], patrulheiro: ['andarilho-feerico', 'guardiao-enxame'],
  ladino: ['fantasma', 'lamina-alma'], feiticeiro: ['mente-aberrante', 'alma-mecanica'], bruxo: ['profundezas', 'genio'],
  mago: ['lamina-cantante', 'escribas'],
};
/** Níveis em que cada classe ganha característica de subclasse. */
const NIVEIS = {
  barbaro: [3, 6, 10, 14], bardo: [3, 6, 14], clerigo: [1, 2, 6, 8, 17], druida: [2, 6, 10, 14], guerreiro: [3, 7, 10, 15, 18],
  monge: [3, 6, 11, 17], paladino: [3, 7, 15, 20], patrulheiro: [3, 7, 11, 15], ladino: [3, 9, 13, 17],
  feiticeiro: [1, 6, 14, 18], bruxo: [1, 6, 10, 14], mago: [2, 6, 10, 14],
};
/** Magias do próprio Caldeirão, que entram no catálogo numa etapa à parte. */
const DO_TASHA = /^(Summon |Mind Sliver)/;
const cl = (classe, subclasse, nivel, escolhas = {}) => ({ ...novaClasse(classe), subclasse, nivel, escolhas });
const enDe = (c) => magiasDaSubclasse(c).map((m) => m.en);
const todas = Object.entries(POR_CLASSE).flatMap(([classe, ids]) => ids.map((id) => [classe, id, subclassePorId(classe, id)]));

beforeEach(() => { ligarLivro(TASHA, true); definirFicha(fichaNova()); });

test('as subclasses do Tasha existem e somem com o livro desligado', () => {
  for (const [classe, id, s] of todas) assert.equal(s?.fonte, TASHA, `${classe} ${id}`);
  ligarLivro(TASHA, false);
  for (const [classe, id] of todas) assert.ok(!filtrarFontes(SUBCLASSES[classe]).some((s) => s.id === id), id);
  assert.ok(filtrarFontes(SUBCLASSES.monge, ['misericordia']).some((s) => s.id === 'misericordia'), 'a que está em uso fica');
});

test('características nos níveis certos da classe e com resumo', () => {
  for (const [classe, id, s] of todas) {
    assert.deepEqual([...new Set(s.caracteristicas.map(([n]) => n))], NIVEIS[classe], `${classe} ${id}`);
    for (const [, nome] of s.caracteristicas) {
      if (/^(Proficiências? Adiciona|Lista de Magias Expandida)/.test(nome)) continue;
      assert.ok(infoHabilidade(nome), `${id}: ${nome}`);
    }
  }
});

test('nomes repetidos em outras subclasses têm o resumo certo', () => {
  assert.match(infoHabilidade('Olhos da Noite (90 m)').resumo, /90 m/);
  assert.match(infoHabilidade('Olhos da Noite').resumo, /36 m/);
  assert.match(infoHabilidade('Lâminas Psíquicas (ladino)').resumo, /acuidade/);
  assert.match(infoHabilidade('Lâminas Psíquicas').resumo, /Inspiração/);
});

test('toda magia de subclasse está no catálogo, menos as do próprio Tasha', () => {
  for (const [, id, s] of todas) {
    const nomes = [...(s.magias || []), ...Object.values(s.magiasPor || {}).filter(Array.isArray).flat()];
    for (const n of nomes) if (!DO_TASHA.test(n)) assert.ok(magiaPorEn.has(n.toLowerCase()), `${id}: ${n}`);
  }
});

test('domínios e juramentos têm duas magias por círculo', () => {
  for (const id of POR_CLASSE.clerigo) {
    const m = magiasDaSubclasse(cl('clerigo', id, 9));
    for (const n of [1, 2, 3, 4, 5]) assert.equal(m.filter((x) => x.nivel === n).length, 2, `${id} ${n}º`);
  }
  for (const id of POR_CLASSE.paladino) {
    const m = magiasDaSubclasse(cl('paladino', id, 17));
    for (const n of [1, 2, 3, 4, 5]) assert.equal(m.filter((x) => x.nivel === n).length, 2, `${id} ${n}º`);
  }
});

test('O Gênio: as magias seguem o tipo escolhido', () => {
  assert.ok(gruposDaClasse(cl('bruxo', 'genio', 1)).some((g) => g.id === 'genio'));
  const semTipo = enDe(cl('bruxo', 'genio', 5));
  assert.ok(semTipo.includes('Create Food and Water') && !semTipo.includes('Fireball'));
  const efreeti = enDe(cl('bruxo', 'genio', 5, { genio: ['efreeti'] }));
  assert.ok(efreeti.includes('Fireball') && !efreeti.includes('Sleet Storm'));
  assert.ok(!efreeti.includes('Fire Shield'), 'só até o círculo que conjura');
  assert.ok(enDe(cl('bruxo', 'genio', 17)).includes('Wish'));
});

test('Runas: quantidade por nível, só para o Cavaleiro das Runas', () => {
  const g = gruposDaClasse(cl('guerreiro', 'cavaleiro-runas', 3)).find((x) => x.id === 'runas');
  assert.deepEqual([3, 6, 7, 10, 15, 20].map((n) => g.qtd(n)), [2, 2, 3, 4, 5, 5]);
  assert.equal(g.itens.length, 6);
  assert.deepEqual(g.itens.filter((x) => x.nivel === 7).map((x) => x.id), ['colina', 'tempestade']);
  assert.ok(!gruposDaClasse(cl('guerreiro', 'campeao', 3)).some((x) => x.id === 'runas'));
});

test('usos por descanso seguem a fórmula', () => {
  const usos = (nome, nivel, prof, mods = {}) => calcularUsos(infoHabilidade(nome).usos, { nivel, prof, mod: (a) => mods[a] ?? 0 });
  assert.equal(usos('Poder Psiônico', 5, 3), 6);
  assert.equal(usos('Poder do Gigante', 9, 4), 4);
  assert.equal(usos('Defesa Gloriosa', 15, 5, { car: 4 }), 4);
  assert.equal(usos('Andarilho da Névoa', 15, 5, { sab: -1 }), 1, 'mínimo 1');
  assert.equal(usos('Canção da Lâmina', 2, 2), 2);
  assert.equal(usos('Transe da Ordem', 14, 5), 1);
});

test('Conjuração Poderosa soma SAB nos domínios que a têm, até trocar por Golpes Abençoados', () => {
  const f = fichaNova();
  f.atr = { ...f.atr, sab: 18 };
  const dano = (sub, escolhas, nivel = 8) => {
    f.classes = [cl('clerigo', sub, nivel, escolhas)];
    definirFicha(f);
    return bonusDanoCaracteristicas({ origem: 'magia:sacred-flame', classeUid: f.classes[0].uid });
  };
  assert.equal(dano('paz'), 4);
  assert.equal(dano('sepultura'), 4);
  assert.equal(dano('paz', {}, 7), 0);
  assert.equal(dano('crepusculo'), 0, 'Crepúsculo tem Golpe Divino');
  assert.equal(dano('paz', { 'opcionais-clerigo': ['golpes-abencoados'] }), 0);
});
