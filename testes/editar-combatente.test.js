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
