// Versão da ficha, excluir e restaurar, descanso com o personagem morto e o backup de tudo.
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import './apoio/fetch-local.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const A = await import('../js/armazenamento.js');
const { fichaNova } = await import('../js/regras.js');
const E = await import('../js/nucleo/estado.js');
const D = await import('../js/combate/descansos.js');
const T = await import('../js/personagens/backup-tudo.js');

test('importar recusa ficha de versão mais nova', async () => {
  const nova = JSON.stringify({ ...fichaNova(), versao: 999 });
  await assert.rejects(A.importarJSON(new Blob([nova])), /mais nova/);
  assert.throws(() => A.gravarTextoPersonagem('x', nova), /mais nova/);
});

test('excluir e restaurar devolve o personagem à mesma posição', () => {
  A.carregar();
  const f = A.adicionarPersonagem({ ...fichaNova(), nome: 'Rurik' });
  A.adicionarPersonagem({ ...fichaNova(), nome: 'Ilda' });
  const nomes = () => A.listarPersonagens().map((p) => p.nome);
  const antes = nomes();
  const pos = A.excluirPersonagem(f.id);
  assert.ok(!nomes().includes('Rurik'));
  A.restaurarPersonagem(f, pos, null);
  assert.deepEqual(nomes(), antes);
});

test('descanso curto não mexe na ficha de quem morreu', () => {
  const f = A.normalizar({ ...fichaNova(), pv: { atual: 0, max: 10, temp: 0 }, morte: { sucessos: 0, falhas: 3 } });
  f.magia.pactoUsados = 1;
  E.definirFicha(f);
  D.concluirDescansoCurto();
  assert.equal(E.ficha.magia.pactoUsados, 1);
});

test('backup de tudo leva as fichas e volta como novas', async () => {
  const antes = A.listarPersonagens().length;
  const pacote = T.pacoteDeTudo();
  assert.equal(pacote.fichas.length, antes);
  const arquivo = new File([JSON.stringify(pacote)], 'tudo.json');
  assert.equal(await T.importarSeTudo(arquivo), true);
  assert.equal(A.listarPersonagens().length, antes * 2);
  assert.equal(await T.importarSeTudo(new File(['{}'], 'ficha.json')), false);
});
