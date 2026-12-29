// Arquivo de fichas: a marca vai dentro da ficha (e por isso segue para a nuvem e o backup de tudo).
import test from 'node:test';
import assert from 'node:assert/strict';
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';

const A = await import('../js/armazenamento.js');
const { fichaNova } = await import('../js/regras.js');
const { fichaPublica } = await import('../js/nuvem/sincronia.js');
const { pacoteDeTudo, importarSeTudo } = await import('../js/personagens/backup-tudo.js');

const nova = (nome) => A.adicionarPersonagem({ ...fichaNova(), nome });
const nomes = (l) => l.map((f) => f.nome);
const separar = () => { const l = A.listarPersonagens(); return [nomes(l.filter((f) => !f.arquivada)), nomes(l.filter((f) => f.arquivada))]; };

const a = nova('Ana'), b = nova('Bruno'), c = nova('Caio');

test('arquivar guarda a marca na ficha, e tirar volta ao mesmo lugar da lista', () => {
  const antes = JSON.stringify(A.lerPersonagem(a.id));
  assert.ok(A.marcarArquivada(A.lerPersonagem(a.id), true));
  assert.deepEqual(separar(), [['Bruno', 'Caio'], ['Ana']]);
  assert.ok(A.marcarArquivada(A.lerPersonagem(a.id), false));
  assert.deepEqual(separar(), [['Ana', 'Bruno', 'Caio'], []]);
  assert.equal(A.lerTextoPersonagem(a.id), antes); // sem sobra: a ficha de quem nunca usou o arquivo não muda
});

test('arquivar avisa a sincronização', () => {
  const avisos = [];
  const antes = window.dispatchEvent;
  window.dispatchEvent = (ev) => { avisos.push([ev.type, ev.detail]); return true; };
  try { A.marcarArquivada(A.lerPersonagem(b.id), true); } finally { window.dispatchEvent = antes; }
  assert.ok(avisos.some(([t, id]) => t === 'ficha-gravada' && id === b.id), JSON.stringify(avisos));
});

test('valor estranho vindo de fora não arquiva', () => {
  assert.equal('arquivada' in A.normalizar({ ...fichaNova(), arquivada: 'sim' }), false);
});

test('sem a ficha atual, abre primeiro uma que não está no arquivo', () => {
  A.marcarArquivada(A.lerPersonagem(a.id), true); // sobra só o Caio fora do arquivo
  A.definirAtual('sumiu');
  assert.equal(A.carregar().id, c.id);
  assert.equal(A.primeiraDaLista().id, c.id);
  A.marcarArquivada(A.lerPersonagem(c.id), true);
  assert.equal(A.primeiraDaLista().id, a.id); // todas arquivadas: serve a primeira
  A.marcarArquivada(A.lerPersonagem(c.id), false);
});

test('a marca não sai no link nem entra com um arquivo importado, e volta no backup de tudo', async () => {
  const f = A.lerPersonagem(a.id);
  assert.equal(f.arquivada, true);
  assert.equal('arquivada' in JSON.parse(fichaPublica(f)), false);
  assert.equal('arquivada' in await A.importarJSON(new Blob([JSON.stringify(f)])), false);
  const tudo = new File([JSON.stringify(pacoteDeTudo())], 'tudo.json');
  assert.ok(await importarSeTudo(tudo));
  assert.deepEqual(separar(), [['Caio', 'Caio'], ['Ana', 'Bruno', 'Ana', 'Bruno']]);
});
