// Testes da mesa do mestre no computador: inimigos iguais juntos, turnos por grupo, dano em área,
// registro da sessão no Diário e busca do mestre.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.sessionStorage ??= globalThis.localStorage;
// Elemento falso (avisos) em que o texto acompanha o HTML, como a busca usa.
const falso = document.createElement;
document.createElement = () => {
  const el = falso();
  let texto = '';
  return new Proxy(el, {
    get: (_, k) => (k === 'textContent' ? texto : el[k]),
    set: (_, k, v) => { if (k === 'innerHTML') texto = String(v).replace(/<[^>]*>/g, ''); return true; },
  });
};

const { M, acoes, desenhos, quadros } = await import('../js/mestre/estado.js');
const Mestre = await import('../js/mestre.js');
const { normalizarCamp } = await import('../js/mestre/dados.js');
const { ordenados, proximoTurno, rolarIniciativas } = await import('../js/mestre/combate.js');
const { entradas, definirIniciativa } = await import('../js/mestre/entradas.js');
const { aplicarPv, aplicarEmVarios } = await import('../js/mestre/area.js');
const { registrarSessao, hojeISO } = await import('../js/mestre/diario.js');
const { acaoDaTecla } = await import('../js/mestre/atalhos.js');
const { procurar } = await import('../js/busca/indice.js');

const gob = (n, extra = {}) => ({ uid: `g${n}`, tipo: 'mon', srd: 'goblin', nome: `Goblin ${n}`, ini: 11, desIni: 2, pv: 7, pvMax: 7, ordem: n, ...extra });
const comLista = (lista, resto = {}) => { M.camp = normalizarCamp({ combate: { lista, ...resto } }); };

test('entradas juntam inimigos iguais com a mesma iniciativa, sem mudar a lista do celular', () => {
  comLista([gob(1), gob(2), gob(3, { ini: 5 }), { uid: 'k', tipo: 'mon', srd: 'bugbear', nome: 'Bugbear', ini: 11, desIni: 2, pv: 27, pvMax: 27, ordem: 4 }, { uid: 'p', tipo: 'pj', nome: 'Pip', ini: 21, ordem: 5 }]);
  const e = entradas();
  assert.deepEqual(e.map((x) => [x.nome, x.membros.map((m) => m.uid)]), [['Pip', ['p']], ['Goblin', ['g1', 'g2']], ['Bugbear', ['k']], ['Goblin 3', ['g3']]]);
  assert.equal(ordenados().length, 5);
});

test('personagens de mesmo nome nunca se juntam', () => {
  comLista([{ uid: 'a', tipo: 'pj', nome: 'Lia', ini: 10, ordem: 1 }, { uid: 'b', tipo: 'pj', nome: 'Lia', ini: 10, ordem: 2 }]);
  assert.equal(entradas().length, 2);
});

test('o turno passa pelo grupo inteiro de uma vez e pula o grupo que caiu', () => {
  comLista([gob(1), gob(2), { uid: 'p', tipo: 'pj', nome: 'Pip', ini: 21, ordem: 5 }, { uid: 'k', tipo: 'mon', srd: 'bugbear', nome: 'Bugbear', ini: 3, pv: 27, pvMax: 27, ordem: 6 }], { vez: 'p' });
  proximoTurno(1, true);
  assert.equal(M.camp.combate.vez, 'g1');
  proximoTurno(1, true);
  assert.equal(M.camp.combate.vez, 'k');
  proximoTurno(-1, true);
  assert.equal(M.camp.combate.vez, 'g1');
  // Vez parada no segundo goblin (veio do celular): o próximo já é o Bugbear.
  M.camp.combate.vez = 'g2';
  proximoTurno(1, true);
  assert.equal(M.camp.combate.vez, 'k');
  for (const x of M.camp.combate.lista) if (x.srd === 'goblin') x.pv = 0;
  proximoTurno(1, true);
  assert.equal(M.camp.combate.vez, 'p');
  assert.equal(M.camp.combate.rodada, 2);
  proximoTurno(1, true);
  assert.equal(M.camp.combate.vez, 'k');
});

test('no grupo, a vez vai para o primeiro que está de pé', () => {
  comLista([gob(1, { pv: 0 }), gob(2), { uid: 'p', tipo: 'pj', nome: 'Pip', ini: 21, ordem: 5 }], { vez: 'p' });
  proximoTurno(1, true);
  assert.equal(M.camp.combate.vez, 'g2');
});

test('iniciativa: um número por grupo no computador, um por inimigo no celular', () => {
  const novos = () => comLista([1, 2, 3, 4, 5, 6, 7, 8].map((n) => gob(n, { ini: '' })));
  novos();
  rolarIniciativas(true);
  assert.equal(new Set(M.camp.combate.lista.map((x) => x.ini)).size, 1);
  novos();
  let n = 0;
  rolarIniciativas(false, () => ++n);
  assert.deepEqual(M.camp.combate.lista.map((x) => x.ini), [3, 4, 5, 6, 7, 8, 9, 10]);
});

test('escrever a iniciativa do grupo vale para todos; a de um só o separa', () => {
  comLista([gob(1), gob(2), gob(3)]);
  definirIniciativa(['g1', 'g2', 'g3'], '15');
  assert.deepEqual(M.camp.combate.lista.map((x) => x.ini), [15, 15, 15]);
  definirIniciativa(['g2'], '4');
  assert.deepEqual(entradas().map((e) => e.membros.length), [2, 1]);
  definirIniciativa(['g2'], ' ');
  assert.equal(M.camp.combate.lista[1].ini, '');
});

test('dano, metade e cura respeitam 0 e o máximo', () => {
  const x = { pv: 20, pvMax: 27 };
  aplicarPv(x, 'metade', 15);
  assert.equal(x.pv, 13);
  aplicarPv(x, 'cura', 50);
  assert.equal(x.pv, 27);
  aplicarPv(x, 'dano', 99);
  assert.equal(x.pv, 0);
});

test('dano em área diz quem caiu e pode ser desfeito', () => {
  comLista([gob(1), gob(2, { pv: 0 }), gob(3)]);
  const r = aplicarEmVarios(['g1', 'g2', 'g3', 'nada'], 'dano', 14);
  assert.deepEqual(M.camp.combate.lista.map((x) => x.pv), [0, 0, 0]);
  assert.deepEqual(r.cairam, ['Goblin 1', 'Goblin 3']);
  assert.equal(r.quantos, 3);
  r.desfazer();
  assert.deepEqual(M.camp.combate.lista.map((x) => x.pv), [7, 0, 7]);
});

test('inimigo novo não repete o número de outro que continua na lista', () => {
  comLista([gob(2), gob(3)]);
  Mestre.adicionarMonstros({ nome: 'Goblin', ca: 15, pv: 7, des: 2, srd: 'goblin' }, 2);
  assert.deepEqual(M.camp.combate.lista.map((x) => x.nome), ['Goblin 2', 'Goblin 3', 'Goblin 4', 'Goblin 5']);
});

test('sessão jogada aproveita o registro das notas rápidas e não cria outro', () => {
  M.camp = normalizarCamp({ sessoes: [{ uid: 's1', titulo: 'A emboscada', tesouros: '50 po' }], diario: [{ uid: 'd1', data: hojeISO(), titulo: 'Sessão 1', resumo: '[20:41] Sildar sumiu' }] });
  const s = M.camp.sessoes[0];
  const d = registrarSessao(s);
  assert.equal(M.camp.diario.length, 1);
  assert.equal(d.uid, 'd1');
  assert.equal(d.titulo, 'A emboscada');
  assert.equal(d.tesouros, '50 po');
  assert.equal(d.resumo, '[20:41] Sildar sumiu');
  assert.equal(s.jogada, true);
  d.tesouros = 'só 20 po';
  assert.equal(registrarSessao(s).tesouros, 'só 20 po', 'registrar de novo não apaga o que foi escrito');
  assert.equal(M.camp.diario.length, 1);
  assert.equal(normalizarCamp(M.camp).diario[0].sessao, 's1');
});

test('sessão jogada não toma o registro de outra sessão nem troca um título escrito à mão', () => {
  M.camp = normalizarCamp({ sessoes: [{ uid: 's1', titulo: 'Um' }, { uid: 's2', titulo: 'Dois' }], diario: [{ uid: 'd1', data: hojeISO(), titulo: 'Noite na mina' }] });
  assert.equal(registrarSessao(M.camp.sessoes[0]).titulo, 'Noite na mina');
  assert.notEqual(registrarSessao(M.camp.sessoes[1]).uid, 'd1');
  assert.equal(M.camp.diario.length, 2);
});

test('busca do mestre acha a campanha, criaturas, armadilhas e regras, e não a ficha do jogador', () => {
  M.camp = normalizarCamp({
    mundo: [{ uid: 'm1', tipo: 'npc', nome: 'Klarg', texto: 'Bugbear vaidoso' }],
    pjs: [{ uid: 'p1', nome: 'Lia', jogador: 'Ana', notas: 'Fala élfico' }],
    sessoes: [{ uid: 's1', titulo: 'A emboscada', cenas: [{ t: 'Carroça tombada' }], encontros: [{ nome: 'Estrada', inimigos: [{ nome: 'Goblin', srd: 'goblin' }] }] }],
    diario: [{ uid: 'd1', titulo: 'Sessão 1', resumo: 'Sildar foi levado' }],
  });
  M.monstros = [{ id: 'goblin', nome: 'Goblin', en: 'Goblin', nd: 0.25, ca: 15, pv: 7, tipo: 'humanoide', at: [] }];
  const L = Mestre.indiceBusca();
  const acha = (q, grupo, titulo) => assert.ok(procurar(q, L).some((r) => r.e.grupo === grupo && r.e.titulo === titulo), `${q} em ${grupo}`);
  acha('klarg', 'Mundo', 'Klarg');
  acha('vaidoso', 'Mundo', 'Klarg');
  acha('elfico', 'Grupo', 'Lia');
  acha('carroca', 'Sessões', 'A emboscada');
  acha('sildar', 'Diário', 'Sessão 1');
  acha('goblin', 'Criaturas', 'Goblin');
  acha('caido', 'Condições', 'Caído');
  acha('cobertura', 'Regras', 'Cobertura e surpresa');
  acha('bola de fogo', 'Magias', 'Bola de Fogo');
  assert.ok(!procurar('percep', L).some((r) => r.e.grupo === 'Ficha'));
  assert.ok(L.every((e) => Mestre.GRUPOS_BUSCA.includes(e.grupo) && typeof e.depois === 'function'), 'todo resultado leva a algum lugar');
});

test('na mesa, a vez continua com o grupo quando sai o inimigo que a tinha', () => {
  comLista([gob(1), gob(2), { uid: 'p', tipo: 'pj', nome: 'Pip', ini: 3, ordem: 5 }], { vez: 'g1' });
  M.ctx = { render() {} };
  M.larga = true;
  try {
    acoes.tirar({}, 'g1');
    assert.equal(M.camp.combate.vez, 'g2');
    acoes.tirar({}, 'g2');
    assert.equal(M.camp.combate.vez, 'p');
  } finally { M.larga = false; }
});

test('teclas da mesa: começar, próximo, voltar e dano em área', () => {
  M.aba = 'combate';
  comLista([]);
  assert.equal(acaoDaTecla('n'), null);
  comLista([gob(1)]);
  assert.equal(acaoDaTecla('N'), 'comecar');
  assert.equal(acaoDaTecla('p'), null);
  assert.equal(acaoDaTecla('a'), 'area-alternar');
  M.camp.combate.vez = 'g1';
  assert.equal(acaoDaTecla('n'), 'proximo');
  assert.equal(acaoDaTecla('p'), 'voltar-turno');
  assert.equal(acaoDaTecla('m'), 'mapa-ver');
});

test('a mesa do computador desenha o combate e só usa ações registradas', () => {
  M.camp = normalizarCamp({
    pjs: [{ uid: 'p1', nome: 'Lia', ca: '18', pvMax: '44', perc: '14' }],
    sessoes: [{ uid: 's1', titulo: 'A emboscada', cenas: [{ t: 'Estrada' }], encontros: [{ nome: 'Goblins', inimigos: [{ nome: 'Goblin', srd: 'goblin' }] }] }],
    combate: { vez: 'g1', lista: [gob(1, { cond: ['caido'] }), gob(2, { pv: 0 }), { uid: 'c1', tipo: 'pj', ref: 'p1', nome: 'Lia', ini: 20, ordem: 3 }] },
  });
  M.monstros = [];
  M.larga = true;
  try {
    for (const area of [null, new Set(['g1'])]) {
      M.area = area;
      const html = desenhos.combate() + desenhos.topo();
      for (const [, nome] of html.matchAll(/data-m="([^"]+)"/g)) assert.ok(acoes[nome], `ação ${nome}`);
      for (const texto of ['Goblin', '×2', '1 de 2 de pé', 'Lia', 'PV máx. 44', 'Caído', 'A emboscada', 'Rodada 1']) assert.ok(html.includes(texto), texto);
      assert.ok(!/undefined|NaN|\[object/.test(html));
    }
    M.aoVivo = () => ({ pv: 12, pvMax: 44, ca: '19', cond: ['envenenado'] });
    const html = desenhos.combate();
    assert.ok(html.includes('<b>12</b>/44') && html.includes('Envenenado'), 'quem está na sessão ao vivo mostra o PV');
  } finally { M.larga = false; M.area = null; M.aoVivo = null; }
});

test('no celular a Mesa tem as mesmas partes do computador, em sub-abas', () => {
  M.monstros = [];
  M.ctx = { render() {} };
  M.larga = false;
  M.aba = 'combate';
  const abas = (html) => [...html.matchAll(/data-m="mesa-parte" data-id="(\w+)"[^>]*aria-selected="(\w+)"/g)].map(([, id, sim]) => (sim === 'true' ? `[${id}]` : id));
  const antes = globalThis.sessionStorage; // o do apoio não guarda nada
  globalThis.sessionStorage = globalThis.localStorage;
  try {
    M.camp = normalizarCamp({ pjs: [{ uid: 'p1', nome: 'Lia', perc: '14' }] });
    assert.deepEqual(abas(desenhos.combate()), ['mapa', '[combatentes]', 'sessao'], 'sem combate não há iniciativa, e o grupo aparece');
    M.camp = normalizarCamp({
      pjs: [{ uid: 'p1', nome: 'Lia' }], sessoes: [{ uid: 's1', titulo: 'A emboscada', cenas: [{ t: 'Estrada' }], tesouros: '600 pc' }],
      combate: { vez: 'g1', mapa: { col: 10, lin: 10, pecas: { g1: [1, 1, 1] } }, lista: [gob(1), { uid: 'c1', tipo: 'pj', ref: 'p1', nome: 'Lia', ini: 20, ordem: 3 }] },
    });
    for (const area of [null, new Set(['g1'])]) {
      M.area = area;
      const html = desenhos.combate();
      assert.deepEqual(abas(html), ['[ordem]', 'mapa', 'combatentes', 'sessao']);
      for (const texto of ['Ordem de iniciativa', 'mapa-quadro', 'mm-card', 'A emboscada', 'Estrada', '600 pc', 'id="m-nota"', 'data-m="proximo"']) assert.ok(html.includes(texto), texto);
      for (const [, nome] of html.matchAll(/data-m="([^"]+)"/g)) assert.ok(acoes[nome], `ação ${nome}`);
      assert.ok(!/undefined|NaN|\[object/.test(html));
    }
    // Deslizar passa pelas partes e, na última, deixa mudar de aba.
    assert.equal(quadros.passarParte(-1), false);
    assert.deepEqual([1, 1, 1, 1].map(quadros.passarParte), [true, true, true, false]);
    assert.deepEqual(abas(desenhos.combate()), ['ordem', 'mapa', 'combatentes', '[sessao]']);
    assert.match(quadros.combatente(M.camp.combate.lista[0]), /data-m="pv-aplicar"[\s\S]*Tirar do mapa/, 'a janela do celular tem a ficha inteira');
  } finally { M.area = null; sessionStorage.removeItem('ficha-dnd:mesaParte'); globalThis.sessionStorage = antes; }
});

test('o cartão do alto da Mesa diz o momento e a próxima ação', async () => {
  const { cartaoAgora } = await import('../js/mestre/agora.js');
  const { AV } = await import('../js/mestre/ao-vivo.js');
  M.larga = false;
  comLista([]);
  assert.match(cartaoAgora(), /Monte o combate/);
  comLista([gob(1, { ini: '' })]);
  assert.match(cartaoAgora(), /Falta a iniciativa de Goblin 1.*[\s\S]*data-m="comecar"/);
  comLista([gob(1, { oculto: true })], { vez: 'g1', rodada: 3 });
  assert.match(cartaoAgora(), /Vez de <b>Goblin 1[\s\S]*Rodada 3[\s\S]*data-m="proximo"/);
  M.larga = true; // o turno fica no topo: sem aviso, sem cartão
  assert.equal(cartaoAgora(), '');
  Object.assign(AV, { fase: 'aberta', sess: { camp: M.camp.id, codigo: 'ABCD', opcoes: {} } });
  assert.match(cartaoAgora(), /1 criatura escondida/);
  Object.assign(AV, { fase: 'fechada', sess: null });
  M.larga = false;
});
