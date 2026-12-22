// Testes de js/combate/ e js/dados-rolagem/sorteio.js: CA (base, alternativa, efeitos, Defesa),
// deslocamento, criar e encerrar efeitos, passar o tempo, extras nas rolagens e o sorteio de dados.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import {
  caBase, caEfetiva, deslocEfetivo, criarEfeito, encerrarEfeito, avancarTempo, valeParaMim,
} from '../js/combate/efeitos-ativos.js';
import { extrasDaRolagem, vantagemPorEfeito } from '../js/combate/efeitos-rolagem.js';
import { estadoVida, ajustarQueda } from '../js/combate/vida.js';
import { dado, rolarExpressao } from '../js/dados-rolagem/sorteio.js';

/** Clériga com DES 14, CA 16, uma CA alternativa e um lobo companheiro. */
function fichaTeste() {
  const f = fichaNova();
  f.atr.des = 14;
  f.ca = 16;
  f.deslocamento = '9 m';
  f.pv = { atual: 20, max: 20, temp: 0 };
  f.caAlt = [{ uid: 'esc', nome: 'Com escudo', valor: 18 }];
  f.companheiros = [{ uid: 'lobo', nome: 'Lobo', ca: 13, desloc: '12 m', pv: 11, pvMax: 11, atr: { des: 15 } }];
  definirFicha(f);
  return f;
}

test('caBase: campo CA ou a alternativa escolhida', () => {
  const f = fichaTeste();
  assert.equal(caBase(), 16);
  f.caAtiva = 'esc';
  assert.equal(caBase(), 18);
  f.caAtiva = 'nao-existe';
  assert.equal(caBase(), 16);
});

test('caEfetiva: Escudo da Fé soma só em quem foi alvo', () => {
  const f = fichaTeste();
  criarEfeito({ nome: 'Escudo da Fé', srd: 'shield-of-faith', alvos: [{ tipo: 'outro', nome: 'Aliado' }], nivel: 1 });
  assert.equal(caEfetiva(), 16);
  criarEfeito({ nome: 'Escudo da Fé', srd: 'shield-of-faith', alvos: [{ tipo: 'eu' }], nivel: 1 });
  assert.equal(caEfetiva(), 18);
  f.caAtiva = 'esc';
  assert.equal(caEfetiva(), 20);
  assert.equal(caEfetiva('lobo'), 13);
});

test('caEfetiva: estilo Defesa soma 1, menos sem armadura', () => {
  const f = fichaTeste();
  f.classes = [{ ...novaClasse('guerreiro'), uid: 'cg', nivel: 1, escolhas: { 'estilo-guerreiro': ['defesa'] } }];
  assert.equal(caEfetiva(), 17);
  f.semArmadura = true;
  assert.equal(caEfetiva(), 16);
});

test('deslocEfetivo: Passos Largos no companheiro não muda o seu', () => {
  fichaTeste();
  criarEfeito({ nome: 'Passos Largos', srd: 'longstrider', alvos: [{ tipo: 'comp', uid: 'lobo' }], nivel: 1 });
  assert.equal(deslocEfetivo(), '9 m');
  assert.equal(deslocEfetivo('lobo'), '15 m');
});

test('Auxílio: sobe o PV máximo e volta ao encerrar', () => {
  const f = fichaTeste();
  const ef = criarEfeito({ nome: 'Auxílio', srd: 'aid', alvos: [{ tipo: 'eu' }, { tipo: 'comp', uid: 'lobo' }], nivel: 3, duracao: '8 horas' });
  assert.deepEqual([f.pv.max, f.pv.atual], [30, 30]);
  assert.deepEqual([f.companheiros[0].pvMax, f.companheiros[0].pv], [21, 21]);
  assert.equal(encerrarEfeito(ef), 'Auxílio terminou.');
  assert.deepEqual([f.pv.max, f.pv.atual], [20, 20]);
  assert.equal(f.companheiros[0].pvMax, 11);
  assert.equal(f.efeitos.length, 0);
});

test('avancarTempo: o efeito termina quando a duração acaba', () => {
  const f = fichaTeste();
  criarEfeito({ nome: 'Bênção', srd: 'bless', alvos: [{ tipo: 'eu' }], nivel: 1, conc: true, rodadas: 10 });
  assert.deepEqual(avancarTempo(9), []);
  assert.equal(f.efeitos[0].restam, 1);
  assert.deepEqual(avancarTempo(1), ['Bênção terminou.']);
  assert.equal(f.efeitos.length, 0);
});

test('extras e vantagem dos efeitos nas rolagens', () => {
  fichaTeste();
  const bencao = criarEfeito({ nome: 'Bênção', srd: 'bless', alvos: [{ tipo: 'eu' }], nivel: 1 });
  assert.ok(valeParaMim(bencao));
  assert.deepEqual(extrasDaRolagem({ tipo: 'd20', categoria: 'resist', atr: 'sab' }).map((x) => x.expr), ['1d4']);
  assert.deepEqual(extrasDaRolagem({ tipo: 'd20', categoria: 'teste' }), []);
  assert.equal(vantagemPorEfeito({ categoria: 'ataque' }), null);
  criarEfeito({ nome: 'Ajuda', alvos: [{ tipo: 'eu' }], proprio: false, rodadas: 1, custom: { vant: { ataque: true }, umaVez: true } });
  assert.equal(vantagemPorEfeito({ categoria: 'ataque' }).texto, 'Ajuda: vantagem.');
});

test('cair a 0 PV e acordar', () => {
  const f = fichaTeste();
  f.concentracao = 'Bênção';
  f.pv.atual = 0;
  assert.equal(ajustarQueda(5), 'caiu');
  assert.ok(f.condicoes.includes('inconsciente') && f.condicoes.includes('caido'));
  assert.equal(f.concentracao, '');
  assert.equal(estadoVida(), 'caido');
  f.pv.atual = 3;
  assert.equal(ajustarQueda(0), 'acordou');
  assert.ok(!f.condicoes.includes('inconsciente') && f.condicoes.includes('caido'));
  assert.equal(estadoVida(), 'ok');
});

test('sorteio: dado e expressões, com crítico e mínimo 0', (t) => {
  const seq = [3, 5, 0, 1];
  let k = 0;
  t.mock.method(crypto, 'getRandomValues', (a) => { a[0] = seq[k++ % seq.length]; return a; });
  assert.equal(dado(6), 4); // 1 + 3 % 6
  k = 0;
  assert.deepEqual(rolarExpressao('2d6+3'), { total: 4 + 6 + 3, detalhe: '2d6 [4, 6] + 3' });
  k = 0;
  assert.equal(rolarExpressao('1d8', true).detalhe, '2d8 [4, 6]');
  k = 2;
  assert.equal(rolarExpressao('1d4 − 5').total, 0);
});

test('dano em quem estava estável (3 sucessos) volta a contar falhas', async () => {
  const f = fichaTeste();
  f.pv = { atual: 0, max: 20, temp: 0 };
  f.morte = { sucessos: 3, falhas: 0 };
  assert.equal(estadoVida(), 'estavel');
  const guardado = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k) } });
  globalThis.window ??= { dispatchEvent(e) { if (e.type === 'ficha-erro') throw new Error(e.detail); }, matchMedia: () => ({ matches: true }) };
  // Elemento falso que aceita qualquer chamada: o aviso (toast) e o desenhar() só precisam não quebrar.
  const falso = () => new Proxy(function () {}, { get: (_, k) => (k === 'value' ? '3' : k === 'dataset' ? {} : k === Symbol.toPrimitive ? () => '' : falso()), apply: () => falso(), set: () => true });
  globalThis.document.createElement = falso;
  globalThis.document.body = falso();
  globalThis.document.querySelector = () => ({ value: '3', focus() {}, classList: { add() {}, remove() {} } });
  const { executar } = await import('../js/nucleo/acoes.js');
  executar('dano', {});
  assert.deepEqual(f.morte, { sucessos: 0, falhas: 1 });
  assert.equal(estadoVida(), 'caido');
});
