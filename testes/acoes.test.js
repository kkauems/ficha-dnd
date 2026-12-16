// Testes do registro de ações (js/nucleo/acoes.js) e do estado compartilhado (js/nucleo/estado.js).
import './apoio/fetch-local.js'; // regras.js lê data/regras.json
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registrar, temAcao, executar } from '../js/nucleo/acoes.js';
import { ficha, definirFicha, abaAtual, definirAba, definirDesenho, desenhar } from '../js/nucleo/estado.js';

test('registrar e executar uma ação', async () => {
  const chamadas = [];
  registrar('teste-a', (alvo, ev) => { chamadas.push([alvo, ev]); return 'ok'; });
  registrar('teste-b', async () => 'depois');
  assert.ok(temAcao('teste-a'));
  assert.ok(!temAcao('nao-existe'));
  assert.equal(executar('teste-a', 'botao', 'clique'), 'ok');
  assert.deepEqual(chamadas, [['botao', 'clique']]);
  assert.equal(await executar('teste-b'), 'depois', 'devolve a promessa de ações assíncronas');
});

test('nome repetido ou ausente é erro', () => {
  registrar('teste-c', () => {});
  assert.throws(() => registrar('teste-c', () => {}), /duas vezes/);
  assert.throws(() => executar('nao-existe'), /não registrada/);
});

test('estado: ligação viva da ficha e da aba, e desenhar chama a função registrada', () => {
  const f = { nome: 'A' };
  definirFicha(f);
  assert.equal(ficha, f);
  definirAba('combate');
  assert.equal(abaAtual, 'combate');
  let n = 0;
  definirDesenho(() => { n++; });
  desenhar();
  assert.equal(n, 1);
});
