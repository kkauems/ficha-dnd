// Testes de js/mestre/: formato da campanha, dificuldade dos encontros, ordem e turnos do combate
// e o registro de ações (todo botão data-m do modo mestre tem quem o trate).
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const memoria = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
globalThis.sessionStorage ??= memoria();
globalThis.localStorage ??= memoria();

const { M, acoes, editores, desenhos } = await import('../js/mestre/estado.js');
await import('../js/mestre.js');
const { normalizarCamp } = await import('../js/mestre/dados.js');
const { dificuldade, niveisDoGrupo, xpDaSessao } = await import('../js/mestre/encontros.js');
const { ordenados, proximoTurno, tirarDoCombate } = await import('../js/mestre/combate.js');
const { definirIniciativa } = await import('../js/mestre/entradas.js');
const { moverNaOrdem } = await import('../js/mestre/ordem.js');

test('normalizarCamp completa o que falta e descarta o que não serve', () => {
  const c = normalizarCamp({ nome: '', progressao: 'outra', mundo: [{ tipo: 'dragao', nome: 'X' }, null], combate: { rodada: 0, lista: [{ tipo: 'mon', ini: 'abc', cond: ['caido', 'inventada'] }] } });
  assert.equal(c.nome, 'Campanha');
  assert.equal(c.progressao, 'marcos');
  assert.equal(c.mundo.length, 1);
  assert.equal(c.mundo[0].tipo, 'npc');
  assert.equal(c.combate.rodada, 1);
  assert.equal(c.combate.lista[0].ini, '');
  assert.deepEqual(c.combate.lista[0].cond, ['caido']);
});

test('dificuldade usa os níveis dos cartões e o multiplicador pela quantidade', () => {
  M.camp = normalizarCamp({ pjs: [{ classe: 'Guerreiro 3' }, { classe: 'Mago 2 / Clérigo 1' }, { classe: 'Ladino 3' }, { classe: 'Bardo 3' }] });
  assert.deepEqual(niveisDoGrupo(), [3, 3, 3, 3]);
  // 4 goblins (50 XP) = 200 XP × 2 = 400 ajustado: passa do fácil (4 × 75) e não chega ao médio (4 × 150).
  const e = { inimigos: [{ qtd: 4, xp: 50 }] };
  assert.deepEqual(dificuldade(e), { xp: 200, ajustado: 400, nivel: 'fácil', lim: [300, 600, 900, 1600], semInfo: false });
  M.camp.nivelGrupo = '5';
  assert.equal(dificuldade({ inimigos: [{ qtd: 1, xp: 2300 }] }).nivel, 'médio'); // nível 5: médio a partir de 4 × 500
  assert.equal(xpDaSessao({ encontros: [e, { inimigos: [{ qtd: 2, xp: 100 }] }] }), 400);
  M.camp = normalizarCamp({});
  assert.equal(dificuldade(e).semGrupo, true);
});

test('ordem de iniciativa e turnos pulam quem caiu', () => {
  M.camp = normalizarCamp({ combate: { lista: [
    { uid: 'a', tipo: 'mon', nome: 'A', ini: 10, pv: 5, pvMax: 5, ordem: 1 },
    { uid: 'b', tipo: 'mon', nome: 'B', ini: 18, pv: 0, pvMax: 5, ordem: 2 },
    { uid: 'c', tipo: 'pj', nome: 'C', ini: '', ordem: 3 },
    { uid: 'd', tipo: 'mon', nome: 'D', ini: 10, desIni: 3, pv: 5, pvMax: 5, ordem: 4 },
  ] } });
  assert.deepEqual(ordenados().map((x) => x.uid), ['b', 'd', 'a', 'c']);
  M.camp.combate.vez = 'd';
  proximoTurno(1);
  assert.equal(M.camp.combate.vez, 'a');
  proximoTurno(1);
  assert.equal(M.camp.combate.vez, 'c');
  proximoTurno(-1);
  proximoTurno(-1);
  assert.equal(M.camp.combate.vez, 'd');
  proximoTurno(-1); // na rodada 1 não volta antes do primeiro
  assert.equal(M.camp.combate.vez, 'd');
});

// O aviso de "Rodada 2" desenha na tela, e aqui não há tela: com as confirmações desligadas ele só é anunciado.
const semAviso = (fn) => { const antes = globalThis.FichaTema; globalThis.FichaTema = { ler: () => ({ semConfirmacoes: true }) }; try { return fn(); } finally { globalThis.FichaTema = antes; } };

test('troca de ordem: só nesta rodada volta ao normal na seguinte, e a vez passa a quem ficou na frente', () => {
  const quem = (uid, ini) => ({ uid, tipo: 'mon', nome: uid.toUpperCase(), ini, pv: 5, pvMax: 5 });
  M.camp = normalizarCamp({ combate: { vez: 'a', lista: [quem('a', 20), quem('b', 15), quem('c', 10), quem('d', 5)] } });
  const ids = () => ordenados().map((x) => x.uid).join('');
  moverNaOrdem(['a'], 'c', true); // A prepara a ação e age depois de C
  assert.equal(ids(), 'bcad');
  assert.equal(M.camp.combate.vez, 'b');
  for (const esperado of 'cad') { proximoTurno(1); assert.equal(M.camp.combate.vez, esperado); }
  semAviso(() => proximoTurno(1));
  assert.equal(M.camp.combate.rodada, 2);
  assert.equal(M.camp.combate.vez, 'a');
  assert.equal(ids(), 'abcd');
  proximoTurno(-1); // voltando, a rodada anterior continua trocada
  assert.deepEqual([M.camp.combate.rodada, M.camp.combate.vez, ids()], [1, 'd', 'bcad']);
});

test('troca de ordem permanente segue nas outras rodadas; iniciativa nova e saída do combate a desfazem', () => {
  const quem = (uid, ini) => ({ uid, tipo: 'mon', nome: uid.toUpperCase(), ini, pv: 5, pvMax: 5 });
  M.camp = normalizarCamp({ combate: { lista: [quem('a', 20), quem('b', 15), quem('c', 10)] } });
  const ids = () => ordenados().map((x) => x.uid).join('');
  moverNaOrdem(['c'], '', false);
  moverNaOrdem(['a'], 'b', false);
  M.camp.combate.rodada = 3;
  assert.equal(ids(), 'cba');
  M.camp = normalizarCamp(structuredClone(M.camp)); // sobrevive a salvar e carregar
  assert.equal(ids(), 'cba');
  tirarDoCombate('b'); // A continua no lugar, atrás de quem vinha antes de B
  assert.equal(ids(), 'ca');
  definirIniciativa(['c'], '1');
  assert.equal(ids(), 'ac');
});

test('começar o combate não dá a vez a quem já está caído', () => {
  M.camp = normalizarCamp({ combate: { rodada: 3, movidos: [{ uids: ['c'], depois: '', rodada: 3 }], lista: [
    { uid: 'a', tipo: 'mon', nome: 'A', ini: 20, pv: 0, pvMax: 5, ordem: 1 },
    { uid: 'b', tipo: 'pj', nome: 'B', ini: 15, ordem: 2 },
    { uid: 'c', tipo: 'pj', nome: 'C', ini: 5, ordem: 3 },
  ] } });
  M.ctx = { render() {} };
  acoes.comecar();
  assert.equal(M.camp.combate.rodada, 1);
  assert.equal(M.camp.combate.vez, 'b', 'a troca era só da rodada 3 e A está caído');
});

test('na sessão: druida transformado usa a CA da fera, e iniciativa pedida desfaz a troca de ordem', async () => {
  const { AV, aoVivo } = await import('../js/mestre/ao-vivo.js');
  const { abrirPedidos, esquecerPedidos, receberRespostas } = await import('../js/mestre/ao-vivo-pedidos.js');
  M.camp = normalizarCamp({ id: 'camp1', pjs: [{ uid: 'p1', nome: 'Lia' }], combate: { movidos: [{ uids: ['x'], depois: 'y', rodada: 0 }], lista: [
    { uid: 'x', tipo: 'pj', ref: 'p1', nome: 'Lia', ini: 3, ordem: 1 },
    { uid: 'y', tipo: 'mon', nome: 'Goblin', ini: 12, pv: 5, pvMax: 5, ordem: 2 },
  ] } });
  const sess = { camp: M.camp.id, ligacoes: { c1: 'p1' }, pedidos: [{ id: 'i1', conta: 'c1', nome: 'Lia', tipo: 'teste', q: 'iniciativa', resp: null }] };
  AV.sess = sess;
  AV.participantes = [{ conta: 'c1', resumo: { nome: 'Lia', ca: '16', forma: { nome: 'Urso', pv: 10, max: 19, ca: 11 } } }];
  assert.equal(aoVivo('p1').ca, '11');
  abrirPedidos({ sess, guardar() {}, enviar: async () => {} });
  receberRespostas('c1', [{ id: 'i1', f: 'sim', v: '18' }]);
  assert.equal(M.camp.combate.lista[0].ini, 18);
  assert.deepEqual(M.camp.combate.movidos, [], 'número novo vale mais que a troca');
  esquecerPedidos();
  Object.assign(AV, { sess: null, participantes: [] });
});

test('todo botão do modo mestre tem ação registrada e toda sub-aba tem desenho', () => {
  const nomes = 'vrg-anotar vrg-guardar vrg-sortear aag-guardar-nave aba abrir-campanha abrir-pj abrir-sessao add-grupo add-monstro area-alternar area-aplicar area-grupo area-marcar atacar-abrir atacar-alvo atacar-rolar atacar-aplicar comecar cena-abrir-reg cena-encontro cena-feita cena-mapa-abrir cena-mapa-branco cena-mapa-imagem cena-mapa-mesa cena-mapa-tirar cena-mover cena-npc cena-tirar-reg cond cond-alternar dar-vez ordem-mover ordem-voltar convite-atualizar convite-codigo convite-copiar convite-criar convite-desligar convite-enviar convite-esquecer editar-comb editar-criatura encerrar encerrar-anotando encerrar-sem-anotar encontro-combate enviar-diario etiqueta excluir-campanha excluir-diario excluir-fato excluir-mundo excluir-pj excluir-sessao exportar feito-todas ficha-pj ficha-abrir previa-pagina ficha-soltar filtro-mundo grupo-m importar inimigo-encontro ir-combate limpar-busca lado lado-novo limpar-ini mapa-ajustes mapa-amplo mapa-apagar mapa-ferramenta mapa-imagem mapa-lado mapa-nevoa mapa-novo mapa-por-todos mapa-sem-imagem mapa-tirar mapa-zoom mapa-ver monstro-mao natural nota-mesa nova-campanha nova-cena nova-sessao nova-sessao-mesa novo-diario novo-encontro novo-mundo novo-pj or-mover or-padrao organizar painel pdf-monstro pegar-ficha pegar-monstro pj-local proximo pv pv-aplicar pv-cheio qtd ref-anotar-armadilha ref-anotar-encontro ref-guardar-armadilha ref-guardar-encontro ref-so ref-sortear ref-sortear-item regra regras retrato-escolher retrato-tirar rolar-ini sair saque-planejado sessao-jogada tce-anotar-conversa tce-anotar-regiao tce-guardar-ajudante tce-guardar-conversa tce-guardar-patrono tce-guardar-regiao tce-sessao-zero tce-sortear-regiao tirar tirar-cena tirar-encontro tirar-inimigo ver-criatura ver-ficha ver-magia ver-pj uso uso-todos uso-novo uso-tirar vivo-abrir vivo-antes vivo-copiar vivo-encerrar vivo-entregar vivo-enviar vivo-mapa vivo-mostrar vivo-remover vivo-revelar vivo-imagem vivo-mandar-entrega vivo-mandar-pista vivo-mandar-pv vivo-mandar-teste vivo-desfazer vivo-pedir vivo-pista vivo-pv vivo-pv-ja vivo-quanto vivo-quem vivo-sem-imagem vivo-rolagens vivo-tirar-pista vivo-tirar-pedido vivo-acao vivo-fim vivo-recado voltar-lista voltar-turno mapa-a-vista mapa-descartar mapa-janela mapa-publicar mapa-cor mapa-desenho-limpar mapa-desenho-ultimo mapa-forma mesa-parte vivo-descanso vivo-mandar-descanso'.split(' ');
  assert.deepEqual(Object.keys(acoes).sort(), nomes.sort());
  assert.deepEqual(Object.keys(desenhos).sort(), ['ajustes', 'campanha', 'combate', 'diario', 'grupo', 'guia', 'mundo', 'preparo', 'referencia', 'topo']);
  assert.equal(editores.length, 24);
});

test('campos de busca do mestre não redesenham a lista no "change" (o toque no resultado se perdia ao sair do campo)', () => {
  M.folha = { tipo: 'monstro', busca: 'gob', qtd: 1 };
  const tratar = (el, ev) => editores.some((fn) => fn(el, ev));
  const antes = { chamadas: 0 };
  const lista = { set innerHTML(_) { antes.chamadas++; } };
  const consulta = document.querySelector;
  document.querySelector = () => lista;
  try {
    assert.ok(tratar({ id: 'mf-busca', value: 'goblin' }, { type: 'change' }));
    assert.equal(M.folha.busca, 'gob', 'change não troca a busca');
    assert.ok(tratar({ id: 'm-busca-mundo', value: 'x' }, { type: 'change' }));
    assert.ok(tratar({ dataset: { mRef: 'busca-item' }, value: 'x' }, { type: 'change' }));
    assert.equal(antes.chamadas, 0, 'nenhuma lista foi redesenhada');
  } finally { document.querySelector = consulta; M.folha = null; }
});
