// Testes das tabelas de js/regras.js: recursos de classe, Fonte de Magia e consistência dos ids.
import './apoio/fetch-local.js'; // regras.js lê data/regras.json
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ATRIBUTOS, PERICIAS, CLASSES, RACAS, RESISTENCIAS_CLASSE, RECURSOS_CLASSE, recursoPreset,
  FONTE_CRIAR, CONDICOES, EXAUSTAO, DADOS_VIDA, TIPOS_CONJURACAO, novaClasse,
} from '../js/regras.js';

const ATR = new Set(ATRIBUTOS.map((a) => a.id));
const cl = (id, nivel) => ({ ...novaClasse(id), nivel });
const usos = (id, nivel, mods = {}) => recursoPreset(id).max(cl(recursoPreset(id).classe, nivel), (a) => mods[a] ?? 0);
const recarga = (id, nivel) => recursoPreset(id).recarga(cl(recursoPreset(id).classe, nivel));

const semRepetir = (lista, nome) => {
  const ids = lista.map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, `${nome}: ids repetidos`);
};

test('ids únicos nas tabelas', () => {
  for (const [lista, nome] of [[ATRIBUTOS, 'atributos'], [PERICIAS, 'perícias'], [CLASSES, 'classes'],
    [RACAS, 'raças'], [RECURSOS_CLASSE, 'recursos'], [CONDICOES, 'condições']]) semRepetir(lista, nome);
});

test('18 perícias, cada uma ligada a um atributo válido', () => {
  assert.equal(PERICIAS.length, 18);
  for (const p of PERICIAS) assert.ok(ATR.has(p.atr), p.id);
});

test('classes têm dado de vida, tipo de conjuração e atributo válidos', () => {
  const tipos = new Set(TIPOS_CONJURACAO.map(([id]) => id));
  for (const c of CLASSES) {
    assert.ok(DADOS_VIDA.includes(c.dv), `${c.id} dv`);
    assert.ok(tipos.has(c.conj), `${c.id} conj`);
    assert.ok(ATR.has(c.atrConj), `${c.id} atrConj`);
  }
});

test('resistências de classe: duas por classe, atributos válidos', () => {
  for (const c of CLASSES.filter((x) => x.id !== 'outra')) {
    const r = RESISTENCIAS_CLASSE[c.id];
    assert.equal(r?.length, 2, c.id);
    for (const a of r) assert.ok(ATR.has(a), `${c.id} ${a}`);
  }
});

test('raças: bônus em atributos válidos', () => {
  for (const r of RACAS) for (const a of Object.keys(r.bonus || {})) assert.ok(ATR.has(a), `${r.id} ${a}`);
});

test('recursos de classe apontam para classes existentes', () => {
  const ids = new Set(CLASSES.map((c) => c.id));
  for (const r of RECURSOS_CLASSE) {
    assert.ok(ids.has(r.classe), r.id);
    assert.ok(r.min >= 1 && r.min <= 20, `${r.id} min`);
  }
});

test('Fúria do bárbaro por nível', () => {
  const casos = [[1, 2], [2, 2], [3, 3], [5, 3], [6, 4], [11, 4], [12, 5], [16, 5], [17, 6]];
  for (const [n, u] of casos) assert.equal(usos('furia', n), u, `nível ${n}`);
  assert.equal(recarga('furia', 1), 'longo');
  const ilimitada = (n) => recursoPreset('furia').ilimitado(cl('barbaro', n));
  assert.equal(ilimitada(19), false, 'nível 19');
  assert.equal(ilimitada(20), true, 'nível 20: Fúria ilimitada (LdJ 2014)');
});

test('Inspiração de bardo: mod de CAR (mínimo 1) e curto a partir do 5', () => {
  assert.equal(usos('inspiracao-bardo', 1, { car: 3 }), 3);
  assert.equal(usos('inspiracao-bardo', 1, { car: -1 }), 1);
  assert.equal(recarga('inspiracao-bardo', 4), 'longo');
  assert.equal(recarga('inspiracao-bardo', 5), 'curto');
});

test('recursos que crescem com o nível', () => {
  assert.equal(usos('pontos-feiticaria', 7), 7);
  assert.equal(usos('ki', 10), 10);
  assert.equal(usos('cura-maos', 4), 20);
  assert.deepEqual([2, 6, 18].map((n) => usos('canalizar-clerigo', n)), [1, 2, 3]);
  assert.deepEqual([2, 17].map((n) => usos('surto-acao', n)), [1, 2]);
  assert.deepEqual([9, 13, 17].map((n) => usos('indomavel', n)), [1, 2, 3]);
  assert.equal(usos('sentido-divino', 1, { car: 3 }), 4);
  assert.equal(usos('sentido-divino', 1, { car: -2 }), 1);
});

test('Fonte de Magia: custos do SRD', () => {
  assert.deepEqual(FONTE_CRIAR.map((f) => [f.circulo, f.custo, f.nivelMin]),
    [[1, 2, 2], [2, 3, 3], [3, 5, 5], [4, 6, 7], [5, 7, 9]]);
});

test('condições e exaustão', () => {
  assert.equal(CONDICOES.length, 14);
  for (const c of CONDICOES) assert.ok(c.efeito && c.regra.length, c.id);
  assert.equal(EXAUSTAO.length, 7, 'sem exaustão + níveis 1 a 6');
});

test('toda classe e raça tem descrição', async () => {
  const { descricaoRegra } = await import('../js/dados/descricoes-regras.js');
  for (const c of CLASSES.filter((x) => x.id !== 'outra')) assert.ok(descricaoRegra('classe', c.id), c.id);
  for (const r of RACAS.filter((x) => x.id !== 'outra')) assert.ok(descricaoRegra('raca', r.id), r.id);
});

test('todo antecedente do guia tem descrição', async () => {
  const { descricaoAntecedente } = await import('../js/dados/descricoes-regras.js');
  const { readFileSync } = await import('node:fs');
  const nomes = readFileSync(new URL('../data/guia-criacao.json', import.meta.url), 'utf8').split('\n')
    .filter((l) => l.includes('"antecedente"')).map((l) => JSON.parse(l.replace(/,\s*$/, '').replace(/^\[/, '')).nome);
  assert.equal(nomes.length, 16);
  for (const n of nomes) assert.ok(descricaoAntecedente(n), n);
  assert.equal(descricaoAntecedente('  nobre '), descricaoAntecedente('Nobre'));
  assert.equal(descricaoAntecedente('Inexistente'), '');
});

test('Cavaleiro Arcano e Trapaceiro Arcano conjuram como um terço de conjurador (INT)', async () => {
  const { aplicarSubclasseConjuradora } = await import('../js/abas/ficha.js');
  const { novaClasse, nivelConjurador, espacosPorNivel } = await import('../js/regras.js');
  const g = { ...novaClasse('guerreiro'), nivel: 7, subclasse: 'cavaleiro-arcano' };
  aplicarSubclasseConjuradora(g);
  assert.equal(g.conj, 'terco');
  assert.equal(g.atrConj, 'int');
  assert.equal(nivelConjurador([g]), 3);
  assert.deepEqual(espacosPorNivel(3).slice(0, 3), [4, 2, 0]); // Cavaleiro Arcano 7: 4 de 1º, 2 de 2º
  g.subclasse = 'campeao';
  aplicarSubclasseConjuradora(g);
  assert.equal(g.conj, 'nenhuma');
  const m = { ...novaClasse('mago'), subclasse: 'evocacao' };
  aplicarSubclasseConjuradora(m);
  assert.equal(m.conj, 'completa');
});
