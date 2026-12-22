import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

await import('../js/mestre.js');
const { rascunhoDe, aplicarEdicao } = await import('../js/mestre/editar-combatente.js');
const { normalizarCamp } = await import('../js/mestre/dados.js');

const ferido = () => ({ uid: 'a', tipo: 'mon', ref: '', srd: '', nome: 'Goblin 2', ini: 12, desIni: 2, ca: '15', pv: 3, pvMax: 7, xp: 50, cond: ['caido'], ordem: 1, aliado: false });

test('rascunho leva nome, CA, PV máximo e iniciativa do combatente', () => {
  const r = rascunhoDe(ferido(), null);
  assert.deepEqual([r.nome, r.ca, r.pv, r.atr.des], ['Goblin 2', 15, 7, 14]);
});

test('editar mantém o PV atual de quem está ferido, as condições e a iniciativa', () => {
  const x = ferido();
  const antes = rascunhoDe(x, null);
  aplicarEdicao(x, antes, { ...antes, ca: 18, pv: 20 });
  assert.deepEqual([x.ca, x.pv, x.pvMax, x.ini, x.cond, x.xp], ['18', 3, 20, 12, ['caido'], 50]);
});

test('quem estava com PV cheio continua cheio; máximo menor corta o PV atual', () => {
  const cheio = { ...ferido(), pv: 7 };
  const antes = rascunhoDe(cheio, null);
  aplicarEdicao(cheio, antes, { ...antes, pv: 30 });
  assert.deepEqual([cheio.pv, cheio.pvMax], [30, 30]);
  const x = ferido();
  aplicarEdicao(x, antes, { ...antes, pv: 2 });
  assert.deepEqual([x.pv, x.pvMax], [2, 2]);
});

test('a cópia editada sobrevive ao salvar e carregar a campanha', () => {
  const x = ferido();
  const antes = rascunhoDe(x, null);
  aplicarEdicao(x, antes, { ...antes, ca: 18 });
  const c = normalizarCamp({ id: 'c', combate: { lista: [x] } });
  assert.equal(c.combate.lista[0].ed.ca, 18);
});

const { M } = await import('../js/mestre/estado.js');
const { contadoresDe, gastar, sugerirUsos, normalizarUsos } = await import('../js/mestre/usos.js');

test('contador sai do texto "N/dia" ou da recarga, sem trocar o que já foi posto', () => {
  const f = sugerirUsos({ tracos: [{ n: 'Resistência Lendária (3/dia)' }, { n: 'Faro' }], acoes: [{ n: 'Sopro', rec: '5-6' }, { n: 'Grito (2/dia)', usos: 1 }] });
  assert.deepEqual([f.tracos[0].usos, f.tracos[1].usos, f.acoes[0].usos, f.acoes[1].usos], [3, undefined, 1, 1]);
});

test('cada combatente gasta os próprios usos; o do personagem fica no cartão', () => {
  const x = ferido();
  const antes = rascunhoDe(x, null);
  aplicarEdicao(x, antes, { ...antes, tracos: [{ n: 'Fuga', d: '', usos: 2 }] });
  gastar(x, 'Fuga', 1); gastar(x, 'Fuga', 1); gastar(x, 'Fuga', 1);
  assert.equal(contadoresDe(x)[0].gasto, 2);
  M.camp = normalizarCamp({ id: 'c', pjs: [{ uid: 'p', nome: 'Bruna', usos: [{ id: 'f', n: 'Fúria', max: 3 }] }], combate: { lista: [x, { uid: 'b', tipo: 'pj', ref: 'p' }] } });
  const pj = M.camp.combate.lista[1];
  gastar(pj, 'f', 1);
  assert.equal(M.camp.pjs[0].usos[0].gasto, 1);
  assert.equal(M.camp.combate.lista[0].gastos.Fuga, 2);
  assert.deepEqual(normalizarUsos([{ n: 'x', max: 99 }]).map((u) => u.max), [20]);
});
