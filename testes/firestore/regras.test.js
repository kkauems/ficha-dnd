// Testes de firestore.rules no emulador do Firestore (só REST, sem dependências).
// Como ligar o emulador: ferramentas/testar-regras.md. Rodar: node --test testes/firestore/regras.test.js
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
const PROJETO = 'demo-ficha-regras';
const RAIZ = `projects/${PROJETO}/databases/(default)/documents`;
const API = `http://${HOST}/v1/${RAIZ}`;
const SALA = 'sala-aleatoria-1234567890';
const DIA = 86400000;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (uid, provedor) => `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
  sub: uid, user_id: uid, aud: PROJETO, iss: `https://securetoken.google.com/${PROJETO}`, auth_time: 1, iat: 1,
  exp: Math.floor(Date.now() / 1000) + 3600, firebase: { sign_in_provider: provedor, identities: {} },
})}.`;
const mestre = token('mestre', 'google.com');
const outro = token('outro', 'google.com');
const lia = token('lia', 'anonymous');
const rui = token('rui', 'anonymous');
const admin = 'owner'; // o emulador deixa este passar por cima das regras

const valor = (v) => (v === null ? { nullValue: null } : typeof v === 'boolean' ? { booleanValue: v }
  : typeof v === 'number' ? { integerValue: String(v) }
    : Array.isArray(v) ? { arrayValue: { values: v.map(valor) } } : { stringValue: v });
const campos = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, valor(v)]));
async function pedir(quem, metodo, url, corpo) {
  const r = await fetch(url, {
    method: metodo, body: corpo && JSON.stringify(corpo),
    headers: { 'content-type': 'application/json', ...(quem ? { authorization: `Bearer ${quem}` } : {}) },
  });
  await r.text();
  return r.status;
}
const ler = (quem, doc) => pedir(quem, 'GET', `${API}/${doc}`);
const gravar = (quem, doc, dados) => pedir(quem, 'PATCH', `${API}/${doc}`, { fields: campos(dados) });
const apagar = (quem, doc) => pedir(quem, 'DELETE', `${API}/${doc}`);
const listar = (quem, col) => pedir(quem, 'GET', `${API}/${col}`);
const lote = (quem, escritas) => pedir(quem, 'POST', `${API}:commit`, {
  writes: escritas.map(([doc, dados]) => (dados
    ? { update: { name: `${RAIZ}/${doc}`, fields: campos(dados) } } : { delete: `${RAIZ}/${doc}` })),
});
const consultar = (quem, col, campo, igual) => pedir(quem, 'POST', `${API}:runQuery`, {
  structuredQuery: { from: [{ collectionId: col }], ...(campo ? { where: { fieldFilter: { field: { fieldPath: campo }, op: 'EQUAL', value: valor(igual) } } } : {}) },
});
const OK = 200;
const NEGADO = 403;

const agora = () => Date.now();
const sala = (x = {}) => ({ dono: 'mestre', tipo: 'sessao', nome: 'Mina', codigo: 'MINA', campanha: 'c1', entrada: true, removidos: [], expira: agora() + DIA / 2, em: agora(), ...x });
const codigo = (x = {}) => ({ sala: SALA, dono: 'mestre', nome: 'Mina', expira: agora() + DIA / 2, ...x });
const jogador = (x = {}) => ({ nome: 'Lia', resumo: '{"pv":10}', em: agora(), ...x });
const estado = (x = {}) => ({ dono: 'mestre', dados: '{"rodada":1}', em: agora(), ...x });

before(async () => {
  const regras = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  const r = await fetch(`http://${HOST}/emulator/v1/projects/${PROJETO}:securityRules`, {
    method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: regras }] } }),
  });
  assert.equal(r.status, 200, `as regras não compilam: ${await r.text()}`);
});
beforeEach(async () => {
  await fetch(`http://${HOST}/emulator/v1/${RAIZ}`, { method: 'DELETE' });
  assert.equal(await gravar(admin, `salas/${SALA}`, sala()), OK);
  assert.equal(await gravar(admin, 'codigos/MINA', codigo()), OK);
  assert.equal(await gravar(admin, `salas/${SALA}/estado/mesa`, estado()), OK);
});

test('fichas, campanhas e índices: só a própria pessoa', async () => {
  const guardado = { dados: '{}', rev: 1, excluido: false, nome: 'x', em: 1 };
  for (const col of ['fichas', 'campanhas', 'conteudo']) {
    assert.equal(await gravar(mestre, `users/mestre/${col}/a`, guardado), OK);
    assert.equal(await gravar(mestre, `users/mestre/${col}/a`, { ...guardado, dados: null, excluido: true }), OK);
    assert.equal(await ler(mestre, `users/mestre/${col}/a`), OK);
    assert.equal(await listar(mestre, `users/mestre/${col}`), OK);
    assert.equal(await ler(outro, `users/mestre/${col}/a`), NEGADO);
    assert.equal(await listar(outro, `users/mestre/${col}`), NEGADO);
    assert.equal(await gravar(outro, `users/mestre/${col}/a`, guardado), NEGADO);
    assert.equal(await gravar(mestre, `users/mestre/${col}/a`, { ...guardado, extra: 1 }), NEGADO);
    assert.equal(await ler(null, `users/mestre/${col}/a`), NEGADO);
  }
  for (const col of ['links', 'mesas']) {
    assert.equal(await gravar(mestre, `users/mestre/${col}/a`, { ficha: 'f', nome: 'n', em: 1 }), OK);
    assert.equal(await listar(mestre, `users/mestre/${col}`), OK);
    assert.equal(await listar(outro, `users/mestre/${col}`), NEGADO);
    assert.equal(await gravar(outro, `users/mestre/${col}/b`, { ficha: 'f', nome: 'n', em: 1 }), NEGADO);
  }
});

test('link de leitura continua como antes', async () => {
  const t = 'abcdefghijklmnopqrstuvwx';
  const pub = { dono: 'mestre', dados: '{}', nome: 'x', em: 1 };
  assert.equal(await gravar(mestre, `compartilhadas/${t}`, pub), OK);
  assert.equal(await ler(null, `compartilhadas/${t}`), OK);
  assert.equal(await listar(null, 'compartilhadas'), NEGADO);
  assert.equal(await listar(mestre, 'compartilhadas'), NEGADO);
  assert.equal(await gravar(outro, `compartilhadas/${t}`, { ...pub, dono: 'outro' }), NEGADO);
  assert.equal(await gravar(mestre, 'compartilhadas/curto', pub), NEGADO);
  assert.equal(await apagar(outro, `compartilhadas/${t}`), NEGADO);
  assert.equal(await apagar(mestre, `compartilhadas/${t}`), OK);
});

test('código: quem tem as letras lê, ninguém lista, e vencido não abre', async () => {
  assert.equal(await ler(lia, 'codigos/MINA'), OK);
  assert.equal(await ler(null, 'codigos/MINA'), NEGADO);
  assert.equal(await listar(lia, 'codigos'), NEGADO);
  assert.equal(await listar(mestre, 'codigos'), NEGADO);
  assert.equal(await consultar(lia, 'codigos'), NEGADO);
  assert.equal(await consultar(outro, 'codigos', 'nome', 'Mina'), NEGADO);
  await gravar(admin, 'codigos/MINA', codigo({ expira: agora() - 1000 }));
  assert.equal(await ler(lia, 'codigos/MINA'), NEGADO);
  assert.equal(await ler(mestre, 'codigos/MINA'), OK);
});

test('código: só conta Google cria, com 4 letras e no máximo 24 horas', async () => {
  assert.equal(await gravar(outro, 'codigos/ABCD', codigo({ dono: 'outro' })), OK);
  assert.equal(await gravar(lia, 'codigos/ABCE', codigo({ dono: 'lia' })), NEGADO);
  assert.equal(await gravar(outro, 'codigos/ABCE', codigo()), NEGADO, 'dono falso');
  assert.equal(await gravar(outro, 'codigos/ABC', codigo({ dono: 'outro' })), NEGADO);
  assert.equal(await gravar(outro, 'codigos/abcd', codigo({ dono: 'outro' })), NEGADO);
  assert.equal(await gravar(outro, 'codigos/ABCE', codigo({ dono: 'outro', expira: agora() + 2 * DIA })), NEGADO);
  assert.equal(await gravar(outro, 'codigos/ABCE', codigo({ dono: 'outro', expira: agora() - 1 })), NEGADO);
});

test('código em uso não pode ser tomado; vencido, pode', async () => {
  assert.equal(await gravar(outro, 'codigos/MINA', codigo({ dono: 'outro' })), NEGADO);
  assert.equal(await apagar(outro, 'codigos/MINA'), NEGADO);
  assert.equal(await gravar(mestre, 'codigos/MINA', codigo()), OK, 'o dono renova');
  await gravar(admin, 'codigos/MINA', codigo({ expira: agora() - 1000 }));
  assert.equal(await gravar(outro, 'codigos/MINA', codigo({ dono: 'outro' })), OK);
});

test('sala: só conta Google cria, e só o dono lê, muda, lista ou apaga', async () => {
  const nova = 'outra-sala-aleatoria-0987654321';
  assert.equal(await gravar(outro, `salas/${nova}`, sala({ dono: 'outro' })), OK);
  assert.equal(await gravar(lia, `salas/${nova}2`, sala({ dono: 'lia' })), NEGADO);
  assert.equal(await gravar(outro, 'salas/curta', sala({ dono: 'outro' })), NEGADO);
  assert.equal(await gravar(outro, `salas/${nova}3`, sala({ dono: 'outro', expira: agora() + 2 * DIA })), NEGADO);
  assert.equal(await gravar(outro, `salas/${nova}3`, sala({ dono: 'outro', tipo: 'campanha', expira: 4102444800000 })), OK);
  assert.equal(await ler(lia, `salas/${SALA}`), NEGADO);
  assert.equal(await gravar(outro, `salas/${SALA}`, sala({ dono: 'outro' })), NEGADO);
  assert.equal(await gravar(mestre, `salas/${SALA}`, sala({ tipo: 'campanha' })), NEGADO, 'o tipo não muda');
  assert.equal(await gravar(mestre, `salas/${SALA}`, sala({ entrada: false })), OK);
  assert.equal(await consultar(mestre, 'salas', 'dono', 'mestre'), OK);
  assert.equal(await consultar(outro, 'salas', 'dono', 'mestre'), NEGADO);
  assert.equal(await listar(lia, 'salas'), NEGADO);
  assert.equal(await apagar(outro, `salas/${SALA}`), NEGADO);
  assert.equal(await apagar(mestre, `salas/${SALA}`), OK);
});

test('o estado da mesa só aparece para quem entrou, e só o mestre grava', async () => {
  const doc = `salas/${SALA}/estado/mesa`;
  assert.equal(await ler(lia, doc), NEGADO, 'saber o código não basta: precisa entrar');
  assert.equal(await gravar(lia, `salas/${SALA}/jogadores/lia`, jogador()), OK);
  assert.equal(await ler(lia, doc), OK);
  assert.equal(await ler(rui, doc), NEGADO);
  assert.equal(await gravar(lia, doc, estado({ dono: 'lia' })), NEGADO);
  assert.equal(await gravar(lia, doc, estado()), NEGADO);
  assert.equal(await gravar(mestre, doc, estado()), OK);
  assert.equal(await gravar(mestre, `salas/${SALA}/estado/segredo`, estado()), NEGADO);
  assert.equal(await gravar(mestre, `salas/${SALA}/estado/mapa`, estado()), OK);
  assert.equal(await apagar(lia, doc), NEGADO);
  assert.equal(await apagar(mestre, doc), OK);
  assert.equal(await gravar(outro, doc, estado({ dono: 'outro' })), NEGADO, 'outro mestre não recria');
  assert.equal(await gravar(mestre, doc, estado()), OK);
});

test('jogador grava só o próprio resumo; o mestre lê todos e não altera', async () => {
  assert.equal(await gravar(lia, `salas/${SALA}/jogadores/lia`, jogador()), OK);
  assert.equal(await gravar(rui, `salas/${SALA}/jogadores/rui`, jogador({ nome: 'Rui' })), OK);
  assert.equal(await gravar(lia, `salas/${SALA}/jogadores/rui`, jogador()), NEGADO);
  assert.equal(await gravar(null, `salas/${SALA}/jogadores/x`, jogador()), NEGADO);
  assert.equal(await gravar(lia, `salas/${SALA}/jogadores/lia`, jogador({ extra: 'x' })), NEGADO);
  assert.equal(await gravar(lia, `salas/${SALA}/jogadores/lia`, jogador({ resumo: 'x'.repeat(6001) })), NEGADO);
  assert.equal(await ler(lia, `salas/${SALA}/jogadores/rui`), NEGADO);
  assert.equal(await listar(lia, `salas/${SALA}/jogadores`), NEGADO);
  assert.equal(await listar(mestre, `salas/${SALA}/jogadores`), OK);
  assert.equal(await listar(outro, `salas/${SALA}/jogadores`), NEGADO);
  assert.equal(await gravar(mestre, `salas/${SALA}/jogadores/lia`, jogador()), NEGADO, 'o mestre não altera');
  assert.equal(await apagar(rui, `salas/${SALA}/jogadores/lia`), NEGADO);
  assert.equal(await apagar(rui, `salas/${SALA}/jogadores/rui`), OK, 'sair');
});

test('quem foi removido não volta, e entrada fechada ou vencida não aceita ninguém novo', async () => {
  const doc = `salas/${SALA}/jogadores/lia`;
  await gravar(lia, doc, jogador());
  assert.equal(await lote(mestre, [[doc, null], [`salas/${SALA}/fichas/lia`, null], [`salas/${SALA}/rolagens/lia`, null],
    [`salas/${SALA}/segredos/lia`, null], [`salas/${SALA}/avisos/lia`, null], [`salas/${SALA}`, sala({ removidos: ['lia'] })]]), OK, 'mesmo sem os outros documentos existirem');
  assert.equal(await gravar(lia, doc, jogador()), NEGADO);
  assert.equal(await ler(lia, `salas/${SALA}/estado/mesa`), NEGADO);
  assert.equal(await gravar(rui, `salas/${SALA}/jogadores/rui`, jogador()), OK);
  await gravar(mestre, `salas/${SALA}`, sala({ entrada: false }));
  assert.equal(await gravar(rui, `salas/${SALA}/jogadores/rui`, jogador()), OK, 'quem já está continua');
  assert.equal(await gravar(lia, doc, jogador()), NEGADO);
  await gravar(admin, `salas/${SALA}`, sala({ expira: agora() - 1000 }));
  assert.equal(await gravar(lia, doc, jogador()), NEGADO);
  assert.equal(await gravar(lia, 'salas/sala-que-nao-existe-000/jogadores/lia', jogador()), NEGADO);
});

test('ficha da campanha: só o jogador que entrou grava, só ele e o mestre leem', async () => {
  const ficha = { nome: 'Lia', dados: '{}', em: 1 };
  assert.equal(await gravar(lia, `salas/${SALA}/fichas/lia`, ficha), NEGADO, 'precisa entrar antes');
  assert.equal(await lote(lia, [[`salas/${SALA}/jogadores/lia`, jogador()], [`salas/${SALA}/fichas/lia`, ficha]]), OK);
  assert.equal(await gravar(lia, `salas/${SALA}/fichas/lia`, ficha), OK);
  assert.equal(await gravar(rui, `salas/${SALA}/fichas/lia`, ficha), NEGADO);
  assert.equal(await gravar(mestre, `salas/${SALA}/fichas/lia`, ficha), NEGADO, 'o mestre não altera a ficha');
  assert.equal(await ler(mestre, `salas/${SALA}/fichas/lia`), OK);
  assert.equal(await ler(rui, `salas/${SALA}/fichas/lia`), NEGADO);
  assert.equal(await listar(rui, `salas/${SALA}/fichas`), NEGADO);
  assert.equal(await lote(lia, [[`salas/${SALA}/jogadores/lia`, null], [`salas/${SALA}/fichas/lia`, null]]), OK);
});

test('rolagens: cada um grava as suas; as secretas só o mestre e quem rolou leem', async () => {
  const r = { nome: 'Lia', dados: '[]', em: 1 };
  const s = `salas/${SALA}`;
  assert.equal(await gravar(lia, `${s}/rolagens/lia`, r), NEGADO, 'precisa entrar antes');
  await gravar(lia, `${s}/jogadores/lia`, jogador());
  await gravar(rui, `${s}/jogadores/rui`, jogador());
  assert.equal(await gravar(lia, `${s}/rolagens/lia`, r), OK);
  assert.equal(await gravar(mestre, `${s}/rolagens/mestre`, r), OK);
  assert.equal(await gravar(rui, `${s}/rolagens/lia`, r), NEGADO);
  assert.equal(await gravar(mestre, `${s}/rolagens/lia`, r), NEGADO);
  assert.equal(await gravar(lia, `${s}/rolagens/lia`, { ...r, dados: 'x'.repeat(20000) }), NEGADO);
  assert.equal(await listar(rui, `${s}/rolagens`), OK);
  assert.equal(await listar(outro, `${s}/rolagens`), NEGADO);
  assert.equal(await gravar(lia, `${s}/segredos/lia`, r), OK);
  assert.equal(await ler(rui, `${s}/segredos/lia`), NEGADO);
  assert.equal(await listar(rui, `${s}/segredos`), NEGADO);
  assert.equal(await listar(mestre, `${s}/segredos`), OK);
});

test('avisos do mestre: só o destinatário lê, e só o mestre grava', async () => {
  const s = `salas/${SALA}`;
  await gravar(lia, `${s}/jogadores/lia`, jogador());
  await gravar(rui, `${s}/jogadores/rui`, jogador());
  assert.equal(await gravar(mestre, `${s}/avisos/lia`, { dados: '[]', em: 1 }), OK);
  assert.equal(await gravar(rui, `${s}/avisos/lia`, { dados: '[]', em: 1 }), NEGADO);
  assert.equal(await ler(lia, `${s}/avisos/lia`), OK);
  assert.equal(await ler(rui, `${s}/avisos/lia`), NEGADO);
  assert.equal(await listar(lia, `${s}/avisos`), NEGADO);
});

test('imagens: só abre para quem o mestre mandou', async () => {
  const s = `salas/${SALA}`;
  const img = (para) => ({ nome: 'Carta', dados: 'data:,', para, em: 1 });
  await gravar(lia, `${s}/jogadores/lia`, jogador());
  await gravar(rui, `${s}/jogadores/rui`, jogador());
  assert.equal(await gravar(mestre, `${s}/imagens/a`, img(['lia'])), OK);
  assert.equal(await gravar(mestre, `${s}/imagens/b`, img(['todos'])), OK);
  assert.equal(await gravar(lia, `${s}/imagens/c`, img(['todos'])), NEGADO);
  assert.equal(await ler(lia, `${s}/imagens/a`), OK);
  assert.equal(await ler(rui, `${s}/imagens/a`), NEGADO);
  assert.equal(await ler(rui, `${s}/imagens/b`), OK);
  assert.equal(await ler(outro, `${s}/imagens/b`), NEGADO);
  assert.equal(await listar(rui, `${s}/imagens`), NEGADO);
});

test('conteúdo próprio: a mesa lê, quem pôs altera, o mestre pode tirar', async () => {
  const s = `salas/${SALA}`;
  const c = (quem) => ({ quem, nome: 'Bola de gelo', dados: '{}', em: 1 });
  assert.equal(await gravar(lia, `${s}/conteudo/x`, c('lia')), NEGADO);
  await gravar(lia, `${s}/jogadores/lia`, jogador());
  await gravar(rui, `${s}/jogadores/rui`, jogador());
  assert.equal(await gravar(lia, `${s}/conteudo/x`, c('lia')), OK);
  assert.equal(await gravar(lia, `${s}/conteudo/y`, c('rui')), NEGADO, 'autor falso');
  assert.equal(await gravar(rui, `${s}/conteudo/x`, c('rui')), NEGADO);
  assert.equal(await listar(rui, `${s}/conteudo`), OK);
  assert.equal(await listar(outro, `${s}/conteudo`), NEGADO);
  assert.equal(await apagar(rui, `${s}/conteudo/x`), NEGADO);
  assert.equal(await apagar(mestre, `${s}/conteudo/x`), OK);
});

test('encerrar: o mestre apaga tudo num lote só', async () => {
  await gravar(lia, `salas/${SALA}/jogadores/lia`, jogador());
  assert.equal(await lote(mestre, [
    [`salas/${SALA}/jogadores/lia`, null], [`salas/${SALA}/estado/mesa`, null], ['codigos/MINA', null], [`salas/${SALA}`, null],
  ]), OK);
  assert.equal(await gravar(lia, `salas/${SALA}/jogadores/lia`, jogador()), NEGADO);
});

test('qualquer outro caminho é negado', async () => {
  assert.equal(await gravar(mestre, 'qualquer/coisa', { a: 1 }), NEGADO);
  assert.equal(await ler(mestre, 'users/mestre'), NEGADO);
});
