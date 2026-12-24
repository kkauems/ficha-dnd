// Sessão ao vivo (js/sessao/publico.js): código, resumo do jogador e o que os jogadores recebem do combate.
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { novoCodigo, lerCodigo, estadoDe, resumoDoJogador, lerResumo, vezPublica, montarPublico, lerPublico, minhaVez } = await import('../js/sessao/publico.js');

const mon = (uid, x = {}) => ({ uid, tipo: 'mon', ref: '', srd: 'goblin', nome: uid, ini: 12, desIni: 2, ca: '15', pv: 7, pvMax: 7, cond: [], oculto: false, apelido: '', ...x });
const pj = (uid, ref, x = {}) => ({ uid, tipo: 'pj', ref, srd: '', nome: uid, ini: 10, desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [], oculto: false, apelido: '', ...x });
const resumo = (x = {}) => lerResumo(JSON.stringify({ nome: 'Lia', classe: 'Maga 3', ca: '12', pvMax: 20, pv: 15, temp: 2, cond: ['caido'], conc: 'Bênção', perc: '13', ...x }));
const montar = (ordem, x = {}) => montarPublico({
  nome: 'Mina', combate: { vez: ordem[0]?.uid || null, rodada: 2 }, ordem, participantes: [{ conta: 'c1', resumo: resumo() }],
  contaDoCartao: (ref) => (ref === 'p1' ? 'c1' : ''), opcoes: { grupo: 'exato', inimigos: 'aprox' }, ...x,
});

test('código: 4 consoantes ao criar; ao digitar, aceita minúsculas e espaços', () => {
  for (let i = 0; i < 200; i++) assert.match(novoCodigo(), /^[BCDFGHJKLMNPQRSTVWXYZ]{4}$/);
  assert.equal(lerCodigo(' bk-t r '), 'BKTR');
  for (const ruim of ['BKT', 'BKTRS', 'BK1R', '', null]) assert.equal(lerCodigo(ruim), '');
});

test('estado aproximado dos PV', () => {
  assert.deepEqual([[10, 10], [9, 10], [5, 10], [1, 10], [0, 10], [0, 0]].map(([a, b]) => estadoDe(a, b)), ['ileso', 'ferido', 'muito-ferido', 'muito-ferido', 'caido', '']);
});

test('os jogadores não recebem PV, CA, iniciativa, origem nem nome real dos inimigos', () => {
  const p = montar([mon('Vampiro', { apelido: 'Nobre pálido', pv: 60, pvMax: 144, ca: '16', srd: 'vampire', ini: 23 }), pj('Lia', 'p1')]);
  assert.deepEqual(p.lista[0], { id: 'Vampiro', tipo: 'mon', nome: 'Nobre pálido', cond: [], estado: 'muito-ferido' });
  const texto = JSON.stringify(p.lista[0].nome) + JSON.stringify(p.grupo) + JSON.stringify(p.lista[1]);
  for (const segredo of ['144', '"16"', 'vampire', '23', 'Bênção']) assert.ok(!texto.includes(segredo), segredo);
  assert.equal(montar([mon('A', { pv: 3 })], { opcoes: { grupo: 'exato', inimigos: 'nada' } }).lista[0].estado, '');
  assert.equal(montar([mon('A', { pv: 0 })], { opcoes: { grupo: 'exato', inimigos: 'nada' } }).lista[0].estado, 'caido');
});

test('criatura escondida não aparece em lugar nenhum, nem na vez dela', () => {
  const ordem = [pj('Lia', 'p1'), mon('Emboscada', { oculto: true }), mon('Goblin')];
  const p = montar(ordem, { combate: { vez: 'Emboscada', rodada: 2 } });
  assert.ok(!JSON.stringify(p).includes('Emboscada'));
  assert.equal(p.vez, 'Lia');
  assert.equal(p.rodada, 2);
});

test('vez pública: volta a quem agiu antes, inclusive na rodada anterior, e pula quem caiu', () => {
  const ordem = [mon('x', { oculto: true }), mon('a'), mon('morto', { pv: 0 })];
  assert.deepEqual(vezPublica(ordem, 'x', 3), { vez: 'a', rodada: 2 });
  assert.deepEqual(vezPublica(ordem, 'x', 1), { vez: null, rodada: 1 });
  assert.deepEqual(vezPublica(ordem, 'a', 3), { vez: 'a', rodada: 3 });
  assert.deepEqual(vezPublica(ordem, 'sumiu', 3), { vez: null, rodada: 3 });
  assert.deepEqual(vezPublica([mon('x', { oculto: true })], 'x', 4), { vez: null, rodada: 3 });
});

test('antes de começar o combate, os jogadores não veem os inimigos preparados', () => {
  const p = montar([mon('Dragão')], { combate: { vez: null, rodada: 1 } });
  assert.equal(p.emCombate, false);
  assert.deepEqual(p.lista, []);
  assert.ok(!JSON.stringify(p).includes('Dragão'));
  assert.equal(p.grupo.length, 1);
});

test('PV do grupo: exato ou aproximado, e as condições do mestre e do jogador se somam', () => {
  const ordem = [pj('Lia', 'p1', { cond: ['envenenado'] }), pj('Papel', 'p2')];
  const p = montar(ordem);
  assert.deepEqual([p.lista[0].pv, p.lista[0].max, p.lista[0].temp, p.lista[0].conta], [15, 20, 2, 'c1']);
  assert.deepEqual([...p.lista[0].cond].sort(), ['caido', 'envenenado']);
  assert.equal('pv' in p.lista[1], false, 'quem joga no papel aparece só com o nome');
  const q = montar(ordem, { opcoes: { grupo: 'aprox', inimigos: 'aprox' } });
  assert.equal('pv' in q.lista[0] || 'pv' in q.grupo[0], false);
  assert.equal(q.grupo[0].estado, 'ferido');
});

test('dados recebidos são conferidos: tipos, tamanhos e condições inventadas', () => {
  const r = lerResumo(JSON.stringify({ nome: 'x'.repeat(500), pv: '12', pvMax: -3, cond: ['caido', '<img>'], exaustao: 99, ca: { a: 1 } }));
  assert.equal(r.nome.length, 80);
  assert.deepEqual([r.pv, r.pvMax, r.exaustao, r.cond], [12, 0, 6, ['caido']]);
  assert.equal(typeof r.ca, 'string');
  assert.deepEqual(lerResumo('lixo').cond, []);
  const p = lerPublico(JSON.stringify({ lista: [null, { nome: 'A', estado: 'x', pv: 'muito' }], vez: 5, rodada: 0 }));
  assert.deepEqual([p.lista.length, p.lista[0].estado, p.lista[0].pv, p.vez, p.rodada, p.grupo.length], [1, '', null, '5', 1, 0]);
  assert.equal(lerPublico('').emCombate, false);
});

test('o que o jogador manda cabe nas regras e tem os PV de agora', () => {
  const r = resumoDoJogador({ pv: { atual: 7, temp: 3 }, condicoes: ['caido'], concentracao: 'Voo', exaustao: 1, morte: { falhas: 3 } }, { nome: 'Lia', ca: '12', pvMax: '20' });
  assert.deepEqual([r.pv, r.temp, r.conc, r.morto, r.nome], [7, 3, 'Voo', true, 'Lia']);
  assert.ok(JSON.stringify(r).length < 6000);
});

test('minha vez: agora, próximo (pulando quem caiu) ou não', () => {
  const mesa = lerPublico(JSON.stringify(montar([mon('a'), mon('b', { pv: 0 }), pj('Lia', 'p1')])));
  assert.equal(minhaVez(mesa, 'c1'), 'proximo');
  assert.equal(minhaVez({ ...mesa, vez: 'Lia' }, 'c1'), 'agora');
  assert.equal(minhaVez(mesa, 'outra'), '');
  assert.equal(minhaVez({ ...mesa, emCombate: false }, 'c1'), '');
});

test('no fim da rodada, o "próximo" é quem abre a seguinte', () => {
  const mesa = { emCombate: true, vez: 'b', primeiro: 'b', lista: [{ id: 'a', tipo: 'pj', conta: 'c1' }, { id: 'b', tipo: 'pj', conta: 'c2' }] };
  assert.equal(minhaVez(mesa, 'c1'), '');
  assert.equal(minhaVez({ ...mesa, primeiro: null }, 'c1'), 'proximo');
});
