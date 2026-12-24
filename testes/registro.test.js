// Testes do resumo da sessão no Diário (js/mestre/registro.js e registro-texto.js): texto do combate,
// quem caiu, XP dividido, rolagens marcantes, sessão que passa da meia-noite e o que vai para o grupo.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.sessionStorage ??= globalThis.localStorage;
const { M } = await import('../js/mestre/estado.js');
await import('../js/mestre.js');
const { normalizarCamp } = await import('../js/mestre/dados.js');
const { adicionarMonstros, esvaziarCombate } = await import('../js/mestre/combate.js');
const { hojeISO, registrarSessao, sessaoDeHoje, textoWhatsApp } = await import('../js/mestre/diario.js');
const { anotarRolagem, registrarCombate } = await import('../js/mestre/registro.js');
const { contarFatos, houveCombate, mudarFatos, notarDerrotado, notarQuedas, textoDoCombate, xpDoCombate } = await import('../js/mestre/registro-texto.js');

const gob = (n, x = {}) => ({ uid: `g${n}`, tipo: 'mon', srd: 'goblin', nome: `Goblin ${n}`, ini: 12, pv: 0, pvMax: 7, xp: 50, ...x });
const pj = (n, x = {}) => ({ uid: `c-${n}`, tipo: 'pj', ref: n, nome: n, ini: 10, ...x });
const abrir = (combate, camp = {}) => { M.aoVivo = () => null; M.camp = normalizarCamp({ ...camp, combate }); return M.camp.combate; };

test('texto do combate junta os iguais e diz quem caiu', () => {
  const cb = abrir({ rodada: 3, vez: 'g1', lista: [gob(1), gob(2), pj('Lia'), { uid: 'b', tipo: 'mon', nome: 'Bugbear', pv: 0, pvMax: 27 }] });
  assert.equal(textoDoCombate(cb), '2× Goblin e Bugbear, 3 rodadas. Todos os inimigos caíram.');
  cb.lista[0].pv = 4;
  assert.equal(textoDoCombate(cb), '2× Goblin (1 caiu) e Bugbear (caiu), 3 rodadas.');
  cb.lista[1].pv = 4;
  cb.lista[3].pv = 4;
  cb.rodada = 1;
  assert.equal(textoDoCombate(cb), '2× Goblin e Bugbear, 1 rodada.');
});

test('inimigo escondido não aparece no texto e o apelido troca o nome', () => {
  const cb = abrir({ rodada: 2, vez: 'g1', lista: [gob(1, { apelido: 'Vulto 1' }), gob(2, { oculto: true })] });
  assert.equal(textoDoCombate(cb), 'Vulto, 2 rodadas. O inimigo caiu.');
  assert.equal(xpDoCombate(cb), 100, 'o XP conta os dois');
  cb.lista[0].oculto = true;
  assert.equal(textoDoCombate(cb), 'Combate de 2 rodadas.');
});

test('quem cai e se levanta continua no texto, e inimigo caído tirado da lista também', () => {
  const cb = abrir({ rodada: 4, vez: 'g1', lista: [gob(1), gob(2), pj('Lia'), pj('Toren')] });
  cb.lista[2].cond = ['inconsciente'];
  assert.equal(notarQuedas(), true);
  cb.lista[2].cond = [];
  assert.equal(notarQuedas(), false);
  M.aoVivo = (ref) => (ref === 'Toren' ? { pv: 0, pvMax: 30, cond: [] } : null);
  notarQuedas();
  notarDerrotado(cb.lista[1]);
  cb.lista.splice(1, 1);
  assert.equal(textoDoCombate(normalizarCamp(M.camp).combate), '2× Goblin, 4 rodadas. Todos os inimigos caíram. No grupo, caíram Lia e Toren.');
  assert.equal(xpDoCombate(cb), 100);
});

test('só conta como combate depois de começar ou de alguém cair', () => {
  assert.equal(houveCombate(abrir({ lista: [gob(1, { pv: 7 }), pj('Lia')] })), false);
  assert.equal(houveCombate(abrir({ vez: 'c-Lia', lista: [pj('Lia')] })), false);
  assert.equal(houveCombate(abrir({ vez: 'g1', lista: [gob(1, { pv: 7 })] })), true);
  assert.equal(houveCombate(abrir({ lista: [gob(1)] })), true);
});

test('inimigo entra no combate com o XP, e encerrar limpa quem caiu', () => {
  const cb = abrir({}, { pjs: [{ nome: 'Lia' }] });
  adicionarMonstros({ nome: 'Goblin', ca: 15, pv: 7, srd: 'goblin', xp: 50 }, 2);
  cb.lista.forEach((x) => { x.pv = 0; });
  cb.quedas.push('Lia');
  assert.equal(xpDoCombate(normalizarCamp(M.camp).combate), 100);
  esvaziarCombate();
  assert.deepEqual([M.camp.combate.lista, M.camp.combate.quedas, M.camp.combate.derrotados], [[], [], []]);
});

test('combate vai para o Diário de hoje com o saque e soma o XP de cada um', () => {
  abrir({}, { progressao: 'xp', pjs: [{}, {}, {}], diario: [{ uid: 'd1', data: hojeISO(), tesouros: '50 po', resumo: '[20:41] Sildar sumiu' }] });
  registrarCombate({ texto: '2× Goblin, 3 rodadas.', saque: 'adaga\nanel', xp: '100' });
  const d = registrarCombate({ texto: 'Bugbear, 2 rodadas.', xp: '200' });
  assert.equal(M.camp.diario.length, 1);
  assert.equal(d.tesouros, '50 po; adaga; anel');
  assert.equal(d.resumo, '[20:41] Sildar sumiu', 'o que o mestre escreveu fica como está');
  assert.equal(d.xp, '100', '300 dividido por 3');
  mudarFatos(d, d.fatos.slice(1));
  assert.equal(d.xp, '66');
  d.xp = '500';
  registrarCombate({ texto: 'Lobo', xp: '50' });
  assert.equal(d.xp, '500', 'número trocado à mão não muda');
  assert.equal(contarFatos(normalizarCamp(M.camp).diario[0]), '2 combates');
});

test('XP planejado em "Sessão jogada" dá lugar ao XP dos combates', () => {
  abrir({}, { progressao: 'xp', pjs: [{}, {}], sessoes: [{ uid: 's1', titulo: 'Mina', encontros: [{ uid: 'e1', nome: 'E', inimigos: [{ uid: 'i1', nome: 'Orc', qtd: 4, xp: 100 }] }] }] });
  const d = registrarSessao(M.camp.sessoes[0]);
  assert.equal(d.xp, '200', 'sem combate anotado, vale o planejado');
  registrarCombate({ texto: 'Lobo', xp: '100' });
  assert.equal(d.xp, '50');
});

test('na campanha por marcos o XP não aparece no registro', () => {
  abrir({}, { pjs: [{}] });
  assert.equal(registrarCombate({ texto: 'Lobo', xp: 50 }).xp, '');
});

test('só 20 e 1 naturais entram, e rolagem secreta não', () => {
  abrir({});
  assert.equal(anotarRolagem({ nome: 'Lia', titulo: 'Furtividade', natural: 19, total: 26 }), null);
  assert.equal(anotarRolagem({ nome: 'Lia', titulo: 'Furtividade', natural: 20, total: 27, secreta: true }), null);
  assert.equal(M.camp.diario.length, 0, 'não cria registro à toa');
  assert.equal(anotarRolagem({ nome: 'Lia', titulo: 'Furtividade', natural: 20, total: 27 }).texto, 'Lia: 20 natural em Furtividade, total 27');
  assert.equal(anotarRolagem({ nome: 'Bugbear', natural: 1 }).texto, 'Bugbear: 1 natural');
  assert.equal(contarFatos(M.camp.diario[0]), '2 rolagens');
  M.camp = null;
  assert.equal(anotarRolagem({ nome: 'Lia', natural: 20 }), null, 'sem campanha aberta não faz nada');
});

test('sessão que passa da meia-noite continua no registro de ontem', () => {
  abrir({}, { sessoes: [{ uid: 's1', titulo: 'A mina' }], diario: [{ uid: 'd1', data: '2026-12-21', titulo: 'Sessão 1' }] });
  assert.equal(sessaoDeHoje(false, new Date(2026, 11, 22, 1, 30)).uid, 'd1');
  assert.equal(sessaoDeHoje(false, new Date(2026, 11, 22, 5, 0)), null);
  assert.equal(sessaoDeHoje(true, new Date(2026, 11, 22, 19, 0)).data, '2026-12-22');
  assert.equal(sessaoDeHoje(false, new Date(2026, 11, 22, 1, 30)).data, '2026-12-22', 'o do próprio dia vem antes');
  assert.equal(registrarSessao(M.camp.sessoes[0]).titulo, 'A mina');
});

test('resumo para o grupo leva combates e rolagens, sem linha vazia', () => {
  abrir({}, { diario: [{ titulo: 'A emboscada', resumo: 'O grupo seguiu a trilha.', tesouros: '50 po', fatos: [
    { tipo: 'combate', texto: '4× Goblin, 3 rodadas.' }, { tipo: 'rolagem', texto: 'Lia: 20 natural' }, { tipo: 'rolagem', texto: '  ' }, null,
  ] }] });
  assert.equal(textoWhatsApp(M.camp.diario[0]), '*A emboscada*\n\nO grupo seguiu a trilha.\n\n*Combates*\n• 4× Goblin, 3 rodadas.\n\n*Rolagens marcantes*\n• Lia: 20 natural\n\nTesouros: 50 po');
});
