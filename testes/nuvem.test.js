// Regras de sincronização com a nuvem (js/nuvem/sincronia.js) com adaptadores falsos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sincronizar, resumo, ErroRev } from '../js/nuvem/sincronia.js';

function aparelho() {
  const fichas = new Map(); const metas = new Map(); let n = 0;
  return {
    fichas, metas,
    ids: () => [...fichas.keys()], ler: (id) => fichas.get(id) ?? null, gravar: (id, t) => fichas.set(id, t),
    apagar: (id) => fichas.delete(id), meta: (id) => metas.get(id) ?? null,
    definirMeta: (id, m) => (m ? metas.set(id, m) : metas.delete(id)), metaIds: () => [...metas.keys()],
    copiar: (t) => { const id = `copia${++n}`; fichas.set(id, t); return id; },
  };
}
function nuvem() {
  const docs = new Map();
  return {
    docs,
    listar: async () => [...docs].map(([id, d]) => ({ id, ...d })),
    obter: async (id) => (docs.has(id) ? { id, ...docs.get(id) } : null),
    enviar: async (id, dados, esperada) => {
      const atual = docs.get(id)?.rev ?? 0;
      if (atual !== esperada) throw new ErroRev();
      docs.set(id, { rev: atual + 1, dados, excluido: false });
      return atual + 1;
    },
    excluir: async (id, esperada) => {
      if ((docs.get(id)?.rev ?? 0) !== esperada) throw new ErroRev();
      docs.set(id, { rev: esperada + 1, dados: null, excluido: true });
    },
  };
}
const sinc = (local, remoto, somente) => sincronizar({ local, remoto, somente });

test('primeiro login envia as fichas do aparelho e não apaga nada', async () => {
  const a = aparelho(); const r = nuvem();
  a.fichas.set('x', '{"nome":"A"}');
  const rel = await sinc(a, r);
  assert.deepEqual(rel.enviadas, ['x']);
  assert.equal(r.docs.get('x').dados, '{"nome":"A"}');
  assert.equal(a.fichas.get('x'), '{"nome":"A"}');
});

test('segundo aparelho baixa a ficha; sem mudanças, nada acontece', async () => {
  const a = aparelho(); const b = aparelho(); const r = nuvem();
  a.fichas.set('x', '{"nome":"A"}');
  await sinc(a, r);
  const rel = await sinc(b, r);
  assert.deepEqual(rel.baixadas, ['x']);
  assert.equal(b.fichas.get('x'), '{"nome":"A"}');
  const de_novo = await sinc(b, r);
  assert.equal(de_novo.baixadas.length + de_novo.enviadas.length, 0);
});

test('edição num aparelho chega ao outro', async () => {
  const a = aparelho(); const b = aparelho(); const r = nuvem();
  a.fichas.set('x', '1'); await sinc(a, r); await sinc(b, r);
  a.fichas.set('x', '2'); await sinc(a, r, ['x']);
  const rel = await sinc(b, r);
  assert.deepEqual(rel.baixadas, ['x']);
  assert.equal(b.fichas.get('x'), '2');
});

test('mudança nos dois aparelhos: o local fica e a nuvem vira cópia', async () => {
  const a = aparelho(); const b = aparelho(); const r = nuvem();
  a.fichas.set('x', 'base'); await sinc(a, r); await sinc(b, r);
  a.fichas.set('x', 'do-a'); await sinc(a, r);
  b.fichas.set('x', 'do-b');
  const rel = await sinc(b, r);
  assert.deepEqual(rel.conflitos, ['x']);
  assert.equal(b.fichas.get('x'), 'do-b');
  assert.ok([...b.fichas.values()].includes('do-a'), 'versão do outro aparelho preservada');
  assert.equal(r.docs.get('x').dados, 'do-b');
  assert.ok(r.docs.get('copia1'), 'cópia também foi para a nuvem');
});

test('excluir num aparelho exclui no outro só se ele não mudou', async () => {
  const a = aparelho(); const b = aparelho(); const r = nuvem();
  a.fichas.set('x', '1'); a.fichas.set('y', '1'); await sinc(a, r); await sinc(b, r);
  a.fichas.delete('x'); a.fichas.delete('y');
  await sinc(a, r);
  b.fichas.set('y', 'editada-em-b');
  await sinc(b, r);
  assert.equal(b.fichas.has('x'), false);
  assert.equal(b.fichas.get('y'), 'editada-em-b');
  assert.equal(r.docs.get('y').excluido, false, 'ficha editada é recriada na nuvem');
});

test('ficha da nuvem editada em outro aparelho volta mesmo se apagada aqui', async () => {
  const a = aparelho(); const b = aparelho(); const r = nuvem();
  a.fichas.set('x', '1'); await sinc(a, r); await sinc(b, r);
  b.fichas.set('x', '2'); await sinc(b, r);
  a.fichas.delete('x');
  const rel = await sinc(a, r);
  assert.deepEqual(rel.baixadas, ['x']);
  assert.equal(a.fichas.get('x'), '2');
});

test('somente: ficha sem mudança não consulta a nuvem', async () => {
  const a = aparelho(); const r = nuvem();
  a.fichas.set('x', '1'); await sinc(a, r);
  r.obter = async () => { throw new Error('não devia ler'); };
  const rel = await sinc(a, r, ['x']);
  assert.equal(rel.erros.length, 0);
});

test('rev mudou no meio do envio: tenta de novo sem perder', async () => {
  const a = aparelho(); const r = nuvem();
  a.fichas.set('x', '1'); await sinc(a, r);
  a.fichas.set('x', '2');
  const original = r.enviar; let falhou = false;
  r.enviar = async (...args) => {
    if (!falhou) { falhou = true; r.docs.set('x', { rev: 2, dados: '1b', excluido: false }); }
    return original(...args);
  };
  const rel = await sinc(a, r, ['x']);
  assert.equal(rel.erros.length, 0);
  assert.equal(a.fichas.get('x'), '2');
  assert.ok(rel.conflitos.length === 1 || rel.enviadas.includes('x'));
});

test('resumo muda com o texto', () => {
  assert.notEqual(resumo('a'), resumo('b'));
  assert.equal(resumo('abc'), resumo('abc'));
});
