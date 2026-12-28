// Testes do bônus recebido de outro jogador: busca por parte do nome (js/combate/busca-bonus.js),
// texto e link escritos à mão e o que sobra deles depois de guardar a ficha.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova } from '../js/regras.js';
import { normalizar } from '../js/armazenamento.js';
import { definirFicha, ficha } from '../js/nucleo/estado.js';
import { MAGIAS } from '../js/nucleo/catalogo.js';
import { bonusSeguro, urlSegura } from '../js/nucleo/ids.js';
import { criarEfeito, cartaoEfeitos } from '../js/combate/efeitos-ativos.js';
import { procurarBonus, acharBonus } from '../js/combate/busca-bonus.js';

const nomes = (busca) => procurarBonus(busca).map((x) => x.nome);

test('acha a magia por um pedaço do nome, sem acento e em qualquer ordem', () => {
  assert.ok(nomes('benc').includes('Bênção'));
  assert.ok(nomes('fe escudo').includes('Escudo da Fé'));
  assert.ok(nomes('inspira').includes('Inspiração de Bardo'));
});

test('acha pelo nome em inglês', () => {
  assert.equal(nomes('shield of f')[0], 'Escudo da Fé');
  assert.equal(nomes('bardic')[0], 'Inspiração de Bardo');
});

test('acha todas as magias do app, também as que não têm números prontos', () => {
  for (const m of MAGIAS) assert.ok(procurarBonus(m.nome, Infinity).some((x) => x.magia === m), m.nome);
  assert.equal(procurarBonus('bola de fogo')[0].efeito, null);
});

test('ordem: nome igual, começo do nome, começo de palavra, meio; com números antes', () => {
  assert.equal(nomes('luz')[0], 'Luz');
  const lista = procurarBonus('escudo', Infinity);
  const comeca = lista.map((x) => x.nome.startsWith('Escudo'));
  assert.ok(comeca.lastIndexOf(true) < (comeca.indexOf(false) < 0 ? Infinity : comeca.indexOf(false)));
});

test('sem texto mostra os bônus comuns; sem resultado, lista vazia', () => {
  assert.ok(nomes('').includes('Ação Ajudar'));
  assert.ok(procurarBonus('').every((x) => !x.magia));
  assert.deepEqual(nomes('xyzw'), []);
});

test('nome exato, em português ou inglês, reconhece o bônus', () => {
  assert.equal(acharBonus(' bencao ').magia.id, 'bless');
  assert.equal(acharBonus('Bless').magia.id, 'bless');
  assert.equal(acharBonus('Bên'), null);
  assert.equal(acharBonus(''), null);
});

test('endereço: só http e https; sem começo ganha https', () => {
  assert.equal(urlSegura(' https://a.com/x?b=1&c=2 '), 'https://a.com/x?b=1&c=2');
  assert.equal(urlSegura('javascript:alert(1)'), '');
  assert.equal(urlSegura('dndbeyond.com/spells/bless', true), 'https://dndbeyond.com/spells/bless');
  assert.equal(urlSegura('não é link', true), '');
  assert.equal(urlSegura('javascript:alert(1)', true), '');
});

test('texto e link sobrevivem a guardar e reabrir, com aspas e &', () => {
  const custom = { texto: 'Gota d\'água: "role de novo"\n1 vez', link: 'https://a.com/?a=1&b=2' };
  assert.deepEqual(bonusSeguro(custom), custom);
  assert.equal(bonusSeguro({ link: 'javascript:alert(1)' }).link, '');
  const f = normalizar({ efeitos: [{ nome: 'X', alvos: [{ tipo: 'eu' }], proprio: false, custom }] });
  assert.equal(f.efeitos[0].custom.texto, custom.texto);
  assert.equal(f.efeitos[0].custom.link, custom.link);
});

test('cartão mostra o texto, o link e a descrição da magia, sem deixar passar HTML', () => {
  definirFicha(fichaNova());
  const alvos = [{ tipo: 'eu' }];
  criarEfeito({ nome: 'Bênção', srd: 'bless', alvos, proprio: false, rodadas: 10, custom: { ataque: '1d4', texto: '<img src=x>', link: 'https://a.com/?a=1&b="' } });
  assert.equal(ficha.efeitos.length, 1);
  const html = cartaoEfeitos();
  assert.match(html, /&lt;img src=x&gt;/);
  assert.match(html, /href="https:\/\/a\.com\/\?a=1&amp;b=&quot;"/);
  assert.match(html, /data-acao="info-srd" data-id="bless"/);
  assert.doesNotMatch(html, /<img/);
});

test('Efeitos ativos ganha o destaque da Concentração só enquanto houver efeito', () => {
  definirFicha(fichaNova());
  assert.doesNotMatch(cartaoEfeitos(), /data-destaque|conc-cartao/);
  criarEfeito({ nome: 'Escudo da Fé', srd: 'shield-of-faith', alvos: [{ tipo: 'eu' }], proprio: false, rodadas: 100, custom: { ca: 2 } });
  const html = cartaoEfeitos();
  assert.match(html, /<section class="cartao efeitos-cartao conc-cartao ativa" data-destaque>/);
  assert.match(html, /data-acao="encerrar-efeito" data-uid="[^"]+" aria-label="Encerrar Escudo da Fé">Encerrar</);
  assert.match(html, /10 min/);
});
