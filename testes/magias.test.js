// Testes de js/magias/: dano em círculo superior, quando o botão de conjurar aparece,
// magias prontas (preparo), notas e inclusão de magias da lista e a janela de escolher.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse } from '../js/regras.js';
import { definirFicha, ficha } from '../js/nucleo/estado.js';
import { magiaPorId } from '../js/nucleo/catalogo.js';
import { danoNoCirculo, podeConjurar } from '../js/magias/conjurar.js';
import { magiaPronta, classeSemPreparo } from '../js/magias/lista.js';
import { notasBaseMagia, incluirMagia, linkMagia } from '../js/magias/seletor.js';
import { ataqueDeMagia } from '../js/magias/ataques-prontos.js';
import { abrirEscolha, registrarLista } from '../js/nucleo/janela-escolha.js';

function fichaCom(classe, nivel = 5) {
  const f = fichaNova();
  f.classes = [Object.assign(novaClasse(classe), { nivel })];
  definirFicha(f);
  return f;
}

const ataque = (origem, dano, extra = {}) => ({
  uid: `a-${origem}`, nome: origem, origem, atr: 'conj', prof: true, bonus: 0, modo: 'resist',
  dano, tipoDano: 'fogo', somarMod: false, bonusDano: 0, escala: '', ...extra,
});

test('dano no círculo: Bola de Fogo, Mísseis Mágicos, Raio Ardente e Arma Espiritual', () => {
  const f = fichaCom('mago');
  const bola = ataque('magia:fireball', '8d6');
  const misseis = ataque('magia:magic-missile', '3d4+3');
  const raio = ataque('magia:scorching-ray', '2d6', { escala: 'raios', vezes: 3 });
  const arma = ataque('magia:spiritual-weapon', '1d8');
  f.ataques.push(bola, misseis, raio, arma);
  assert.equal(danoNoCirculo(bola, magiaPorId.get('fireball'), 3), null);
  assert.match(danoNoCirculo(bola, magiaPorId.get('fireball'), 5), /^10d6/);
  assert.match(danoNoCirculo(misseis, magiaPorId.get('magic-missile'), 3), /^5d4\+3\+2/);
  const raios = (c) => Number(danoNoCirculo(raio, magiaPorId.get('scorching-ray'), c).match(/^(\d+)×/)[1]);
  assert.equal(raios(4), raios(3) + 1, 'um raio a mais por círculo');
  assert.equal(danoNoCirculo(arma, magiaPorId.get('spiritual-weapon'), 3), null); // sobe a cada 2 círculos
  assert.match(danoNoCirculo(arma, magiaPorId.get('spiritual-weapon'), 4), /^2d8/);
});

test('botão de conjurar: magias com nível sempre; truque só com algo a fazer', () => {
  const f = fichaCom('mago');
  assert.equal(podeConjurar({ nome: '', nivel: 1 }), false);
  assert.equal(podeConjurar({ nome: 'Qualquer', nivel: 1 }), true);
  assert.equal(podeConjurar({ nome: 'Raio de Fogo', srd: 'fire-bolt', nivel: 0 }), false);
  f.ataques.push(ataque('magia:fire-bolt', '1d10'));
  assert.equal(podeConjurar({ nome: 'Raio de Fogo', srd: 'fire-bolt', nivel: 0 }), true);
});

test('magia pronta: truque, preparada, classe sem preparo ou sem classe', () => {
  const f = fichaCom('clerigo');
  const uidClerigo = f.classes[0].uid;
  assert.equal(magiaPronta({ nivel: 0, classeUid: uidClerigo }), true);
  assert.equal(magiaPronta({ nivel: 1, classeUid: uidClerigo, preparada: false }), false);
  assert.equal(magiaPronta({ nivel: 1, classeUid: uidClerigo, preparada: true }), true);
  assert.equal(magiaPronta({ nivel: 1, classeUid: 'nenhuma' }), true);
  const g = fichaCom('bruxo');
  assert.equal(classeSemPreparo({ classeUid: g.classes[0].uid }), true);
});

test('incluir magia da lista: notas, etiqueta de ritual e magia de domínio sempre preparada', () => {
  const f = fichaCom('clerigo', 1);
  f.classes[0].subclasse = 'vida';
  f.etiquetas.push({ id: 'ritual', nome: 'Ritual', cor: '#123456' });
  const s = magiaPorId.get('bless');
  incluirMagia(s, f.classes[0].uid);
  const m = ficha.magia.lista.at(-1);
  assert.equal(m.srd, 'bless');
  assert.ok(m.notas.startsWith(notasBaseMagia(s)));
  assert.equal(m.preparada, true, 'Bênção é magia do Domínio da Vida');
  assert.match(m.notas, /sempre preparada/);
  incluirMagia(magiaPorId.get('detect-magic'), f.classes[0].uid);
  assert.deepEqual(ficha.magia.lista.at(-1).tags, ['ritual']);
  assert.match(linkMagia('Bênção', 'Bless'), /q=B%C3%AAn%C3%A7%C3%A3o\+magia/);
});

test('ataques prontos: dados das magias do SRD e do Livro do Jogador', () => {
  assert.equal(ataqueDeMagia('fireball').resist, 'des');
  assert.equal(ataqueDeMagia('phb-hex').dano, '1d6');
  assert.equal(ataqueDeMagia('bless'), undefined);
});

test('janela de escolher: tipo registrado duas vezes é erro', () => {
  registrarLista('teste', () => '');
  assert.throws(() => registrarLista('teste', () => ''), /duas vezes/);
  assert.equal(typeof abrirEscolha, 'function');
});

test('proficiência com armas marciais por classe (ladino, bardo, monge, druida)', async () => {
  const { proficienteComArma } = await import('../js/magias/ataques-prontos.js');
  const arma = (id, simples = false) => ({ id, simples });
  const com = (classe) => [{ classe }];
  assert.equal(proficienteComArma(arma('rapieira'), com('ladino')), true);
  assert.equal(proficienteComArma(arma('machado-grande'), com('ladino')), false);
  assert.equal(proficienteComArma(arma('espada-curta'), com('monge')), true);
  assert.equal(proficienteComArma(arma('cimitarra'), com('druida')), true);
  assert.equal(proficienteComArma(arma('rapieira'), com('mago')), false);
  assert.equal(proficienteComArma(arma('adaga', true), com('mago')), true);
  assert.equal(proficienteComArma(arma('machado-grande'), [{ classe: 'mago' }, { classe: 'guerreiro' }]), true);
});
