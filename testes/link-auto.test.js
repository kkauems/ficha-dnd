// Atualização automática do link de leitura (js/personagens/link-auto.js).
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const { criarLinkAuto } = await import('../js/personagens/link-auto.js');
const pausa = (ms = 30) => new Promise((r) => setTimeout(r, ms));

function montar(erro = null) {
  const m = { dados: 'a', enviados: [], uid: 'u1' };
  m.auto = criarLinkAuto({
    texto: () => m.dados,
    usuario: () => m.uid,
    links: { atualizar: async (token, dados) => { if (erro) throw erro; m.enviados.push([token, dados]); return 1; } },
    espera: 5,
  });
  return m;
}
beforeEach(() => localStorage.removeItem('ficha-dnd:links'));

test('várias mudanças seguidas viram uma gravação; sem mudança no link, nenhuma', async () => {
  const m = montar();
  m.auto.ligado('f1', 't1', 'a');
  m.auto.mudou('f1'); await pausa();
  assert.deepEqual(m.enviados, []);
  m.dados = 'b'; m.auto.mudou('f1');
  m.dados = 'c'; m.auto.mudou('f1'); await pausa();
  assert.deepEqual(m.enviados, [['t1', 'c']]);
  assert.equal(m.auto.pendente('f1'), false);
});

test('ficha sem link não grava nada', async () => {
  const m = montar();
  m.auto.mudou('f1'); await pausa();
  assert.deepEqual(m.enviados, []);
});

test('o que não foi enviado sai na próxima abertura, só na conta dona do link', async () => {
  const antes = montar(Object.assign(new Error('offline'), { code: 'unavailable' }));
  antes.auto.ligado('f1', 't1', 'a');
  antes.dados = 'b'; antes.auto.mudou('f1'); await pausa();
  assert.equal(antes.auto.pendente('f1'), true);
  const outra = montar(); outra.dados = 'b'; outra.uid = 'u2';
  outra.auto.retomar(); await pausa();
  assert.deepEqual(outra.enviados, []);
  const depois = montar(); depois.dados = 'b';
  depois.auto.retomar(); await pausa();
  assert.deepEqual(depois.enviados, [['t1', 'b']]);
});

test('link desligado em outro aparelho é esquecido; a consulta não envia sozinha', async () => {
  const m = montar(Object.assign(new Error('x'), { code: 'permission-denied' }));
  m.auto.ligado('f1', 't1', 'a');
  m.dados = 'b'; m.auto.mudou('f1'); await pausa();
  assert.equal(localStorage.getItem('ficha-dnd:links'), null);
  const n = montar();
  n.auto.conferir([{ ficha: 'f1', token: 't2' }]);
  n.auto.retomar(); await pausa();
  assert.deepEqual(n.enviados, []);
  n.auto.mudou('f1'); await pausa();
  assert.deepEqual(n.enviados, [['t2', 'a']]);
});
