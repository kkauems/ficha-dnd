// Testes de normalizar() em js/armazenamento.js: fichas antigas e dados estragados viram fichas válidas.
import './apoio/fetch-local.js'; // regras.js lê data/regras.json
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizar } from '../js/armazenamento.js';
import { fichaNova } from '../js/regras.js';

test('objeto vazio vira ficha nova completa', () => {
  const f = normalizar({});
  const nova = fichaNova();
  assert.equal(f.versao, nova.versao);
  assert.equal(typeof f.id, 'string');
  assert.ok(f.id.length > 0);
  assert.equal(f.classes.length, 1);
  assert.equal(f.magia.espacos.length, 9);
  assert.equal(f.magia.extras.length, 9);
  assert.deepEqual(Object.keys(f.atr), Object.keys(nova.atr));
});

test('migra ficha da versão 1 (uma classe só)', () => {
  const v1 = {
    classe: 'Mago', nivel: 5,
    dadosVida: { tipo: 'd6', usados: 2 },
    magia: { atr: 'int', lista: [{ nome: 'Mísseis Mágicos' }], espacos: [] },
  };
  const f = normalizar(v1);
  assert.equal(f.classes.length, 1);
  const [c] = f.classes;
  assert.equal(c.classe, 'mago');
  assert.equal(c.nivel, 5);
  assert.equal(c.dvUsados, 2);
  assert.equal(c.atrConj, 'int');
  assert.equal(f.magia.lista[0].classeUid, c.uid, 'magias ficam ligadas à classe');
  assert.equal(f.magia.espacosAuto, true, 'sem espaços salvos, calcula sozinho');
  assert.ok(!('classe' in f) && !('nivel' in f) && !('dadosVida' in f));
});

test('classe desconhecida com magias vira conjurador completo', () => {
  const f = normalizar({ classe: 'Necromante', nivel: 3, magia: { lista: [{ nome: 'x' }] } });
  assert.equal(f.classes[0].classe, '');
  assert.equal(f.classes[0].nome, 'Necromante');
  assert.equal(f.classes[0].conj, 'completa');
});

test('limites: exaustão 0 a 6, testes contra a morte 0 a 3', () => {
  const f = normalizar({ exaustao: 9, morte: { sucessos: 5, falhas: -2 } });
  assert.equal(f.exaustao, 6);
  assert.equal(f.morte.sucessos, 3);
  assert.equal(f.morte.falhas, 0);
  assert.equal(normalizar({ exaustao: 'x' }).exaustao, 0);
});

test('números salvos como texto voltam a ser números', () => {
  const f = normalizar({ ca: '15', xp: 'abc', atr: { for: '18' } });
  assert.equal(f.ca, 15);
  assert.equal(f.xp, 0, 'inválido volta ao padrão');
  assert.equal(f.atr.for, 18);
});

test('raça pelo nome antigo', () => {
  assert.equal(normalizar({ raca: 'Anão da Colina' }).racaId, 'anao-colina');
  assert.equal(normalizar({ raca: 'Ciclope' }).racaId, 'outra');
});

test('texto livre de características vira item da lista', () => {
  const f = normalizar({ tracos: 'Ataque Furtivo' });
  assert.equal(f.tracos, '');
  assert.equal(f.caracteristicas.at(-1).descricao, 'Ataque Furtivo');
});

test('espaço duro (NBSP) vira espaço comum, menos em imagens data:', () => {
  const f = normalizar({ nome: 'Ana Maria', foto: 'data:image/png;base64,a b' });
  assert.equal(f.nome, 'Ana Maria');
  assert.equal(f.foto, 'data:image/png;base64,a b');
});

test('listas com lixo são limpas', () => {
  const f = normalizar({
    condicoes: ['cego', 3, null],
    recursos: [null, { nome: 'Fúria', max: '3', recarga: 'xyz' }],
    caAtiva: 'nao-existe',
  });
  assert.deepEqual(f.condicoes, ['cego']);
  assert.equal(f.recursos.length, 1);
  assert.equal(f.recursos[0].max, 3);
  assert.equal(f.recursos[0].recarga, 'longo');
  assert.equal(f.caAtiva, '');
});

test('bônus de item: formato antigo de um ataque só', () => {
  const f = normalizar({ inventario: [{ nome: 'Espada +1', bonus: { ataqueUid: 'abc' } }] });
  assert.equal(f.inventario[0].bonus.alcance, 'alguns');
  assert.deepEqual(f.inventario[0].bonus.ataques, ['abc']);
  assert.equal(normalizar({ inventario: [{ nome: 'Anel' }] }).inventario[0].bonus.alcance, 'todos');
});

test('normalizar duas vezes não muda nada', () => {
  const uma = normalizar({ classe: 'Clérigo', nivel: 4, tracos: 'x', exaustao: 2 });
  const duas = normalizar(structuredClone(uma));
  assert.deepEqual(duas, uma);
});

test('normalizar tira recursos ligados a característica apagada, sem nome ou sem usos', () => {
  const rec = (uid, hab, max, nome = 'X', preset = '') => ({ uid, nome, hab, max, preset, usados: 0, recarga: 'longo' });
  const f = normalizar({
    caracteristicas: [{ uid: 'a', nome: 'Boa' }, { uid: 'b', nome: '' }, { uid: 'c', nome: 'Zerada' }],
    recursos: [rec('1', 'a', 1), rec('2', 'b', 1), rec('3', 'c', 0), rec('4', 'sumiu', 1), rec('5', 'classe|x|y', 0), rec('6', '', 0, 'Manual'), rec('7', 'a', 0, 'Fúria', 'furia')],
  });
  assert.deepEqual(f.recursos.map((r) => r.uid), ['1', '5', '6', '7']);
});
