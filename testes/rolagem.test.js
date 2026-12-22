// Testes de js/dados-rolagem/: janela de rolagem (desvantagem por condição, vantagem e desvantagem,
// teste contra a morte) e bandeja livre. A página é trocada por elementos falsos guardados por seletor.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { executar } from '../js/nucleo/acoes.js';
import { abrirRolagem } from '../js/dados-rolagem/rolagem.js';
import { abrirDados } from '../js/dados-rolagem/bandeja.js';
import { lerCampos } from '../js/dados-rolagem/manual.js';

// Elementos falsos: o bastante para a janela e a bandeja escreverem e serem lidas.
let pagina;
function elemento() {
  const el = {
    textContent: '', innerHTML: '', value: '', hidden: false, open: false,
    classList: { add() {}, remove() {}, toggle() {} },
    showModal() { el.open = true; },
    close() { el.open = false; },
    closest: () => elemento(),
    querySelectorAll: () => [],
  };
  return el;
}
const el = (sel) => (pagina[sel] ??= elemento());
document.querySelector = el;
globalThis.matchMedia = () => ({ matches: true }); // movimento reduzido: sem animação
const guardado = new Map(); // o teste contra a morte salva a ficha na hora
globalThis.localStorage ??= {
  getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k),
};

/** Faz os próximos d20 saírem com estes valores. */
function d20s(t, ...valores) {
  let k = 0;
  t.mock.method(crypto, 'getRandomValues', (a) => { a[0] = valores[k++ % valores.length] - 1; return a; });
}

beforeEach(() => {
  pagina = {};
  const f = fichaNova();
  f.atr.des = 14;
  f.pv = { atual: 0, max: 10, temp: 0 };
  definirFicha(f);
});

test('rolar: perícia com o bônus da ficha e o histórico', (t) => {
  d20s(t, 12);
  executar('rolar', { dataset: { tipo: 'atr', arg: 'des' } });
  assert.equal(el('#rl-titulo').textContent, 'Teste de Destreza');
  assert.match(el('#rl-detalhe').innerHTML, /^d20 \[12\] \+ 2 = 14$/);
  assert.ok(el('#rolagem').open);
  assert.match(el('#rl-total').innerHTML, /<span>14<\/span>/);
});

test('rolagem: exaustão e condições dão desvantagem automática', (t) => {
  d20s(t, 5, 17);
  const f = fichaNova();
  f.exaustao = 1;
  definirFicha(f);
  abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: 'Teste', bonus: 0 });
  assert.match(el('#rl-detalhe').innerHTML, /2d20 \[5, 17\] → 5/);
  assert.match(el('#rl-nota').textContent, /Exaustão 1/);

  f.exaustao = 0;
  f.condicoes = ['contido'];
  abrirRolagem({ tipo: 'd20', categoria: 'resist', atr: 'des', titulo: 'Resistência', bonus: 0 });
  assert.match(el('#rl-nota').textContent, /Contido/);
  abrirRolagem({ tipo: 'd20', categoria: 'resist', atr: 'for', titulo: 'Resistência', bonus: 0 });
  assert.match(el('#rl-detalhe').innerHTML, /^d20 /);

  // Companheiro não herda as condições do personagem.
  f.condicoes = ['envenenado'];
  abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: 'Lobo', bonus: 4, compUid: 'lobo' });
  assert.match(el('#rl-detalhe').innerHTML, /^d20 /);
});

test('rl-modo troca para vantagem e rl-dano rola o dano crítico', (t) => {
  d20s(t, 20, 3);
  abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: 'Ataque', bonus: 5, danoExpr: '1d6+2 cortante' });
  executar('rl-modo', { dataset: { modo: 'van' } });
  assert.match(el('#rl-detalhe').innerHTML, /2d20 \[20, 3\] → 20 \+ 5 = 25/);
  assert.match(el('#rl-nota').textContent, /Acerto crítico/);
  assert.equal(el('#rl-dano').hidden, false);
  executar('rl-dano', {});
  assert.match(el('#rl-detalhe').innerHTML, /^2d6 \[/);
  assert.match(el('#rl-nota').textContent, /crítico/);
});

test('rolar-morte: 20 natural volta com 1 PV; 1 natural conta duas falhas', (t) => {
  d20s(t, 20);
  const f = fichaNova();
  f.pv = { atual: 0, max: 10, temp: 0 };
  definirFicha(f);
  executar('rolar-morte', {});
  assert.equal(f.pv.atual, 1);
  assert.equal(el('#rl-titulo').textContent, 'Teste contra a morte');

  f.pv.atual = 0;
  d20s(t, 1);
  executar('rolar-morte', {});
  assert.equal(f.morte.falhas, 2);
  assert.match(el('#rl-nota').textContent, /duas falhas/);
});

test('bandeja: junta dados e modificador e rola a expressão', (t) => {
  d20s(t, 4);
  abrirDados();
  assert.ok(el('#dados').open);
  executar('dd-add', { dataset: { f: '6' } });
  executar('dd-add', { dataset: { f: '6' } });
  executar('dd-add', { dataset: { f: '20' } });
  executar('dd-mod', { dataset: { d: '-1' } });
  assert.equal(el('#dd-expr').value, '2d6+1d20-1');
  executar('dd-rolar', {});
  assert.equal(el('#dados').open, false);
  assert.equal(el('#rl-titulo').textContent, 'Rolagem: 2d6+1d20-1');
  assert.match(el('#rl-detalhe').innerHTML, /= 11$/);
  executar('dd-limpar', {});
  assert.equal(el('#dd-expr').value, '');
});

test('Campeão: 19 natural é crítico a partir do nível 3, 18 a partir do 15; só em ataques', (t) => {
  const f = fichaNova();
  f.classes[0].classe = 'guerreiro';
  f.classes[0].subclasse = 'campeao';
  f.classes[0].nivel = 3;
  definirFicha(f);
  d20s(t, 19);
  abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: 'Ataque', bonus: 5, danoExpr: '1d8+3 cortante' });
  assert.match(el('#rl-nota').textContent, /Acerto crítico/);
  abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: 'Atletismo', bonus: 5 });
  assert.doesNotMatch(el('#rl-nota').textContent, /20 natural/);

  d20s(t, 18);
  abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: 'Ataque', bonus: 5 });
  assert.doesNotMatch(el('#rl-nota').textContent, /crítico/);
  f.classes[0].nivel = 15;
  abrirRolagem({ tipo: 'd20', categoria: 'ataque', titulo: 'Ataque', bonus: 5 });
  assert.match(el('#rl-nota').textContent, /Acerto crítico/);
});

/** Liga "digito o que saiu" e devolve a função que preenche os campos e confirma. */
function dadosDaMesa(t) {
  guardado.set('ficha-dnd:dados', JSON.stringify({ manual: true }));
  t.after(() => guardado.delete('ficha-dnd:dados'));
  return (...valores) => {
    el('#rl-manual').querySelectorAll = () => valores.map((value) => ({ value: String(value), focus() {} }));
    executar('rl-confirmar', { dataset: {} });
  };
}

test('meus dados: a rolagem só sai depois de digitar, com o bônus da ficha', (t) => {
  const digitar = dadosDaMesa(t);
  executar('rolar', { dataset: { tipo: 'atr', arg: 'des' } });
  assert.equal(el('#rl-resultado').hidden, true);
  assert.match(el('#rl-manual').innerHTML, /O que saiu no d20/);
  digitar(12);
  assert.equal(el('#rl-resultado').hidden, false);
  assert.match(el('#rl-detalhe').innerHTML, /^d20 \[12\] \+ 2 = 14$/);
});

test('meus dados: vantagem pede os dois d20 e o dano pede a soma, dobrada no crítico', (t) => {
  const digitar = dadosDaMesa(t);
  abrirRolagem({ tipo: 'd20', categoria: 'teste', titulo: 'Teste', bonus: 1, modo: 'van' });
  digitar(4, 20);
  assert.match(el('#rl-detalhe').innerHTML, /2d20 \[4, 20\] → 20 \+ 1 = 21/);
  abrirRolagem({ tipo: 'dano', titulo: 'Dano', expr: '1d8+3', modo: 'critico' });
  assert.match(el('#rl-manual').innerHTML, /Soma de 2d8/);
  digitar(11);
  assert.match(el('#rl-detalhe').innerHTML, /2d8 \[11\] \+ 3 = 14/);
});

test('meus dados: número fora do dado, vazio ou quebrado é recusado', () => {
  const campos = [{ min: 1, max: 20 }, { min: 2, max: 16 }];
  assert.deepEqual(lerCampos(campos, ['20', '2']), { valores: [20, 2] });
  assert.deepEqual(lerCampos(campos, ['21', '2']), { erro: 0 });
  assert.deepEqual(lerCampos(campos, ['3', '']), { erro: 1 });
  assert.deepEqual(lerCampos(campos, ['3', '4.5']), { erro: 1 });
});

test('meus dados: teste contra a morte só marca depois de digitar', (t) => {
  const digitar = dadosDaMesa(t);
  const f = fichaNova();
  f.pv = { atual: 0, max: 10, temp: 0 };
  definirFicha(f);
  executar('rolar-morte', { dataset: {} });
  assert.equal(f.morte.falhas, 0);
  digitar(1);
  assert.equal(f.morte.falhas, 2);
});
