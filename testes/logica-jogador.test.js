import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { fichaNova, novaClasse, nivelConjurador } = await import('../js/regras.js');
const { definirFicha } = await import('../js/nucleo/estado.js');
const { caEfetiva, deslocEfetivo, criarEfeito, encerrarEfeito } = await import('../js/combate/efeitos-ativos.js');
const { caComEfeitos } = await import('../js/efeitos.js');
const { ajusteForma } = await import('../js/nucleo/forma.js');
const { entrarNaFicha } = await import('../js/sessao/do-mestre.js');
const { tirarBonusDaRaca, aplicarBonusDaRaca } = await import('../js/nucleo/origem.js');
const { racaPorId } = await import('../js/regras.js');

const lobo = () => ({ id: 'wolf', nome: 'Lobo', ca: 13, pv: 11, pvMax: 11, desloc: '12 m', atr: { for: 12, des: 15, con: 12, int: 3, sab: 12, car: 6 }, sentidos: '', acoes: [] });
function druida(extra = {}) {
  const f = fichaNova();
  const c = novaClasse('druida'); c.nivel = 4;
  Object.assign(f, { classes: [c], ca: 17, deslocamento: '9 m' }, extra);
  f.pv = { atual: 30, max: 30, temp: 0 };
  definirFicha(f);
  return f;
}

test('na forma valem CA, deslocamento e FOR/DES/CON da fera', () => {
  const f = druida({ forma: lobo() });
  f.atr.con = 16;
  assert.equal(caEfetiva(), 13);
  assert.equal(deslocEfetivo(), '12 m');
  assert.equal(ajusteForma(f, 'con'), -2);
  assert.equal(ajusteForma(f, 'sab'), 0);
});

test('mestre desfaz um dano sem apagar o que veio depois na fera', () => {
  const f = druida({ forma: lobo() });
  entrarNaFicha({ id: 'a', tipo: 'dano', qtd: 3 });
  entrarNaFicha({ id: 'b', tipo: 'dano', qtd: 4 });
  entrarNaFicha({ id: 'c', tipo: 'desfaz', ref: 'a' });
  assert.equal(f.forma.pv, 7);
});

test('PV temporários desfeitos não devolvem a forma que o jogador já largou', () => {
  const f = druida({ forma: lobo() });
  entrarNaFicha({ id: 'a', tipo: 'temp', qtd: 5 });
  f.forma = null;
  entrarNaFicha({ id: 'b', tipo: 'desfaz', ref: 'a' });
  assert.equal(f.forma, null);
});

test('condição do mestre encerra concentração e forma, e desfazer devolve', () => {
  const f = druida({ forma: lobo(), concentracao: 'Bênção' });
  entrarNaFicha({ id: 'a', tipo: 'cond', cond: 'inconsciente', on: true });
  assert.equal(f.concentracao, '');
  assert.equal(f.forma, null);
  entrarNaFicha({ id: 'b', tipo: 'desfaz', ref: 'a' });
  assert.equal(f.concentracao, 'Bênção');
  assert.equal(f.forma.id, 'wolf');
});

test('Auxílio próprio e recebido dão o PV máximo uma vez, até o último acabar', () => {
  const f = druida();
  const meu = criarEfeito({ nome: 'Auxílio', srd: 'aid', alvos: [{ tipo: 'eu' }], nivel: 2 });
  const outro = criarEfeito({ nome: 'Auxílio', srd: 'aid', alvos: [{ tipo: 'eu' }], nivel: 2, proprio: false });
  assert.equal(f.pv.max, 35);
  encerrarEfeito(meu);
  assert.equal(f.pv.max, 35);
  encerrarEfeito(outro);
  assert.equal(f.pv.max, 30);
});

test('Armadura Arcana mantém o escudo', () => {
  assert.equal(caComEfeitos(14, [{ caMago: true }], 2), 17);
  assert.equal(caComEfeitos(12, [{ caMago: true }], 2), 15);
});

test('classe que ainda não conjura não tira espaços no multiclasse', () => {
  assert.equal(nivelConjurador([{ conj: 'terco', nivel: 7 }, { conj: 'meia', nivel: 1 }]), 3);
});

test('trocar de raça tira os bônus somados da anterior', () => {
  const f = druida();
  f.atr.con = 10;
  const anao = racaPorId('anao-colina');
  aplicarBonusDaRaca(f, anao);
  assert.equal(f.atr.con, 12);
  tirarBonusDaRaca(f, anao);
  assert.equal(f.atr.con, 10);
});

test('feiticeiro dracônico: o CAR do Raio Ardente entra num raio só', async () => {
  const { textoDano, expressaoDano } = await import('../js/nucleo/calculos.js');
  const { extrasDaRolagem, rolarExtras } = await import('../js/combate/efeitos-rolagem.js');
  const f = druida();
  const c = novaClasse('feiticeiro'); c.nivel = 6; c.subclasse = 'draconica';
  c.escolhas = { 'ancestral-feiticeiro': ['vermelho'] };
  f.classes = [c];
  f.atr.car = 18;
  const a = { uid: 'r', origem: 'magia:scorching-ray', classeUid: c.uid, dano: '2d6', vezes: 3, tipoDano: 'fogo' };
  f.ataques = [a];
  assert.equal(textoDano(expressaoDano(a)), '3× 2d6 fogo · +4 em um raio');
  const r = { tipo: 'dano', uid: 'r' };
  r.extras = extrasDaRolagem(r);
  assert.deepEqual([0, 1, 2].map((k) => rolarExtras(r, false, null, k).total), [4, 0, 0]);
  assert.equal(textoDano(expressaoDano({ ...a, vezes: 1 })), '2d6+4 fogo');
});
