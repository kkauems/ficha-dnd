import test from 'node:test';
import assert from 'node:assert/strict';
import { novoMapa, colocar, ligarNevoa } from '../js/mapa/regras.js';
import { acompanhar, copiarMapa, mapaVisto, temPendencia } from '../js/mapa/rascunho.js';
import { comNevoa } from '../js/sessao/mapa.js';

const heroi = { uid: 'h', tipo: 'pj' };
const goblin = { uid: 'g', tipo: 'mon', oculto: true };
function combate() {
  const mapa = novoMapa(10, 10);
  colocar(mapa, 'h', 1, 1);
  colocar(mapa, 'g', 5, 5);
  return { mapa, publicado: copiarMapa(mapa), lista: [heroi, { ...goblin }] };
}

test('mudança no rascunho só chega depois de confirmar', () => {
  const c = combate();
  colocar(c.mapa, 'h', 3, 3);
  acompanhar(c, false);
  assert.ok(temPendencia(c));
  assert.deepEqual(mapaVisto(c).pecas.h.slice(0, 2), [1, 1]);
});

test('peça escondida anda sem pedir confirmação', () => {
  const c = combate();
  colocar(c.mapa, 'g', 7, 7);
  acompanhar(c, false);
  assert.ok(!temPendencia(c));
  assert.deepEqual(mapaVisto(c).pecas.g.slice(0, 2), [7, 7]);
});

test('envio na hora acompanha; mapa apagado some; mapa novo espera', () => {
  const c = combate();
  colocar(c.mapa, 'h', 3, 3);
  acompanhar(c, true);
  assert.ok(!temPendencia(c));
  c.mapa = null;
  acompanhar(c, false);
  assert.equal(c.publicado, null);
  c.mapa = novoMapa(8, 8);
  acompanhar(c, false);
  assert.equal(mapaVisto(c), null);
  assert.ok(temPendencia(c));
});

test('quem só existe no rascunho, dentro da névoa, não aparece na iniciativa', () => {
  const mesa = novoMapa(10, 10);
  ligarNevoa(mesa);
  colocar(mesa, 'g', 5, 5);
  const visto = novoMapa(10, 10);
  assert.equal(comNevoa(visto, [{ uid: 'g', tipo: 'mon' }], mesa)[0].oculto, true);
});
