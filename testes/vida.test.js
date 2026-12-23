// Vida e morte: estabilizar, Auxílio a 0 PV, exaustão.
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import './apoio/fetch-local.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const { definirFicha, ficha } = await import('../js/nucleo/estado.js');
const { fichaNova } = await import('../js/regras.js');
const { estadoVida, pvMaxEfetivo } = await import('../js/combate/vida.js');
const { criarEfeito, deslocEfetivo } = await import('../js/combate/efeitos-ativos.js');
const E = await import('../js/nucleo/estado.js');

const nova = () => { const f = fichaNova(); f.pv = { atual: 30, max: 40, temp: 0 }; f.deslocamento = '9 m'; definirFicha(f); return f; };

test('exaustão corta deslocamento e PV máximo, e no nível 6 mata', () => {
  const f = nova();
  f.exaustao = 2;
  assert.equal(deslocEfetivo(), '4,5 m');
  f.exaustao = 4;
  assert.equal(pvMaxEfetivo(), 20);
  f.exaustao = 5;
  assert.equal(deslocEfetivo(), '0 m');
  f.exaustao = 6;
  assert.equal(estadoVida(), 'morto');
});

test('contido zera o deslocamento', () => {
  nova().condicoes = ['contido'];
  assert.equal(deslocEfetivo(), '0 m');
});

test('Auxílio a 0 PV acorda', () => {
  const f = nova();
  f.pv.atual = 0;
  f.morte = { sucessos: 0, falhas: 2 };
  f.condicoes = ['inconsciente', 'caido'];
  criarEfeito({ nome: 'Auxílio', srd: 'aid', alvos: [{ tipo: 'eu' }], nivel: 2, proprio: false });
  assert.equal(E.ficha.pv.atual, 5);
  assert.deepEqual(E.ficha.morte, { sucessos: 0, falhas: 0 });
  assert.ok(!E.ficha.condicoes.includes('inconsciente'));
});
