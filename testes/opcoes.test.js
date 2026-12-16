// Testes de js/dados/opcoes.js e subclasses.js (funções montadas sobre data/*.json).
import './apoio/fetch-local.js'; // precisa vir antes dos módulos de js/dados/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRUPOS_OPCOES, RECURSOS_RACA, ANCESTRAIS } from '../js/dados/opcoes.js';
import { SUBCLASSES, TERMO_SUBCLASSE, subclassePorId } from '../js/dados/subclasses.js';
import { CLASSES, RACAS } from '../js/regras.js';

const grupo = (id) => GRUPOS_OPCOES.find((g) => g.id === id);

test('quantidade de escolhas por nível da classe', () => {
  const inv = grupo('invocacoes').qtd;
  assert.deepEqual([1, 2, 4, 5, 7, 9, 12, 15, 18, 20].map((n) => inv(n)), [0, 2, 2, 3, 4, 5, 6, 7, 8, 8]);
  const meta = grupo('metamagia').qtd;
  assert.deepEqual([2, 3, 10, 17].map((n) => meta(n)), [0, 2, 3, 4]);
  const manobras = grupo('manobras').qtd;
  assert.deepEqual([3, 7, 10, 15].map((n) => manobras(n)), [3, 5, 7, 9]);
});

test('Campeão ganha um Estilo de Luta extra no nível 10', () => {
  const estilo = grupo('estilo-guerreiro').qtd;
  assert.equal(estilo(9, { subclasse: 'campeao' }), 1);
  assert.equal(estilo(10, { subclasse: 'campeao' }), 2);
  assert.equal(estilo(10, { subclasse: 'mestre-batalha' }), 1);
  assert.equal(estilo(10), 1);
});

test('grupos apontam para classes, subclasses e raças existentes', () => {
  const classes = new Set(CLASSES.map((c) => c.id));
  const racas = new Set(RACAS.map((r) => r.id));
  for (const g of GRUPOS_OPCOES) {
    if (g.classe) assert.ok(classes.has(g.classe), `${g.id} classe`);
    if (g.sub) assert.ok(subclassePorId(g.classe, g.sub), `${g.id} subclasse ${g.sub}`);
    if (g.raca) assert.ok(racas.has(g.raca), `${g.id} raça`);
    assert.ok(Array.isArray(g.itens) && g.itens.length, `${g.id} itens`);
    const ids = g.itens.map((i) => i.id);
    assert.equal(new Set(ids).size, ids.length, `${g.id}: itens repetidos`);
  }
  assert.equal(grupo('ancestral-draconato').itens, ANCESTRAIS);
});

test('recursos de raça viram funções', () => {
  for (const r of RECURSOS_RACA) {
    assert.equal(typeof r.max, 'function', r.id);
    assert.ok(['curto', 'longo'].includes(r.recarga()), r.id);
  }
  assert.equal(RECURSOS_RACA.find((r) => r.id === 'arma-sopro').max(), 1);
});

test('subclasses: todas as classes com termo e ids únicos', () => {
  for (const c of CLASSES.filter((x) => !['outra'].includes(x.id))) {
    const lista = SUBCLASSES[c.id] || [];
    if (!lista.length) continue;
    assert.ok(TERMO_SUBCLASSE[c.id], `${c.id} termo`);
    const ids = lista.map((s) => s.id);
    assert.equal(new Set(ids).size, ids.length, `${c.id}: subclasses repetidas`);
    for (const s of lista) for (const [nivel] of s.caracteristicas || []) assert.ok(nivel >= 1 && nivel <= 20, `${s.id}`);
  }
  assert.equal(subclassePorId('barbaro', 'totemico').nome, 'Caminho do Guerreiro Totêmico');
  assert.equal(subclassePorId('nao-existe', 'x'), undefined);
});
