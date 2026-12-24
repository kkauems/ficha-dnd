import test from 'node:test';
import assert from 'node:assert/strict';
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';

const arm = await import('../js/armazenamento.js');
const { fichaNova } = await import('../js/regras.js');
const { sincronizar } = await import('../js/nuvem/sincronia.js');
const { criarLink, lerLink } = await import('../js/compartilhar.js');
globalThis.location = { origin: 'http://x', pathname: '/', hash: '' };

test('duplicar um personagem já salvo cria outro', () => {
  const a = arm.adicionarPersonagem(fichaNova());
  const lida = arm.lerPersonagem(a.id);
  lida.nome = 'Cópia';
  const nova = arm.adicionarPersonagem(lida);
  assert.equal(arm.listarPersonagens().length, 2);
  assert.ok(nova.id);
});

test('ficha que veio da nuvem sem foto mantém a foto daqui', () => {
  const a = fichaNova();
  a.historia.foto = 'data:image/png;base64,AAAA';
  arm.adicionarPersonagem(a);
  const b = JSON.parse(arm.lerTextoPersonagem(a.id));
  Object.assign(b.historia, { foto: '', fotoOmitida: true });
  arm.gravarTextoPersonagem(a.id, JSON.stringify(b));
  assert.equal(JSON.parse(arm.lerTextoPersonagem(a.id)).historia.foto, 'data:image/png;base64,AAAA');
});

test('envio que falha depois do conflito não multiplica as cópias', async () => {
  const metas = new Map();
  let copias = 0;
  const local = {
    ids: () => ['x'], metaIds: () => [...metas.keys()], ler: (id) => (id === 'x' ? 'aqui' : null),
    meta: (id) => metas.get(id) || null, definirMeta: (id, m) => metas.set(id, m), copiar: () => `c${++copias}`, gravar() {},
  };
  const remoto = { listar: async () => [{ id: 'x', rev: 2, dados: 'nuvem' }], obter: async () => null, enviar: async () => { throw new Error('sem rede'); } };
  for (let i = 0; i < 3; i++) await sincronizar({ local, remoto });
  assert.equal(copias, 1);
});

test('link não troca texto que parece um código interno', async () => {
  const f = fichaNova();
  f.ataques = [1, 2, 3].map((n) => ({ uid: `u${n}`, nome: `a${n}`, dano: '~1' }));
  f.historia.idade = '~2';
  const volta = await lerLink(new URL(await criarLink(f)).hash);
  assert.equal(volta.historia.idade, '~2');
  assert.equal(volta.ataques[0].dano, '~1');
});
