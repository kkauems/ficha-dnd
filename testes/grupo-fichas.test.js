// Grupo do mestre: a ficha do jogador e o cartão dele num lugar só, e a ficha aberta só para ler.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

class Memoria { // como o do navegador: as chaves guardadas são propriedades do objeto
  getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; }
  setItem(k, v) { this[k] = String(v); }
  removeItem(k) { delete this[k]; }
}
globalThis.localStorage = new Memoria();
globalThis.sessionStorage = new Memoria();

const { M } = await import('../js/mestre/estado.js');
const { normalizarCamp } = await import('../js/mestre/dados.js');
await import('../js/mestre.js');
const { cartaoPersonagem, juntar } = await import('../js/mestre/cartao-personagem.js');
const { adicionarFicha } = await import('../js/mestre/grupo.js');
const { guardarCopia, lerCopia, segueFicha, temFicha } = await import('../js/mestre/fichas-grupo.js');
const { fichaNova } = await import('../js/regras.js');
const { LIVRES } = await import('../js/leitura/so-leitura.js');
const { htmlVista } = await import('../js/leitura/vista.js');
const { definirFicha } = await import('../js/nucleo/estado.js');
const { normalizar } = await import('../js/armazenamento.js');

const TOKEN = 'abcdefghijklmnopqrstuvwx';
M.ctx = { render() {}, resumirFicha: (f) => ({ nome: f.nome, classe: 'Guerreiro 1', ca: '10', pvMax: '12', perc: '10', intu: '10', inv: '10', cd: '', cor: '' }) };
const fichaDe = (nome) => Object.assign(fichaNova(), { nome });
const mesa = (ligacoes) => ({ sala: 'campanha-x', codigo: 'ABCD', ligacoes });

test('juntar mantém o que é do mestre e traz a ficha, a ligação e o combate', () => {
  M.camp = normalizarCamp({
    id: 'c1', mesa: mesa({ ana: 'novo' }),
    pjs: [{ uid: 'velho', nome: 'Safira', jogador: 'Ana', notas: 'segredo', ca: '10', usos: [{ id: 'u', n: 'Fúria', max: 2 }] }, { uid: 'novo', nome: 'Safira Noite', ca: '17', pvMax: '40' }],
    combate: { lista: [{ uid: 'k', tipo: 'pj', ref: 'novo', nome: 'Safira Noite' }] },
  });
  guardarCopia('novo', { dados: '{}', nome: 'Safira Noite', em: 5 });
  const [velho, novo] = M.camp.pjs;
  juntar(novo, velho);
  assert.deepEqual(M.camp.pjs.map((p) => p.uid), ['velho']);
  assert.deepEqual([velho.nome, velho.ca, velho.pvMax, velho.jogador, velho.notas, velho.usos.length], ['Safira Noite', '17', '40', 'Ana', 'segredo', 1]);
  assert.equal(M.camp.mesa.ligacoes.ana, 'velho');
  assert.equal(M.camp.combate.lista[0].ref, 'velho');
  assert.equal(lerCopia('velho').em, 5);
  assert.equal(lerCopia('novo'), null);
});

test('juntar com os dois no combate deixa um só', () => {
  M.camp = normalizarCamp({
    id: 'c2', pjs: [{ uid: 'a', nome: 'Lia' }, { uid: 'b', nome: 'Lia Costa' }],
    combate: { lista: [{ uid: 'ka', tipo: 'pj', ref: 'a', nome: 'Lia' }, { uid: 'kb', tipo: 'pj', ref: 'b', nome: 'Lia Costa' }] },
  });
  juntar(M.camp.pjs[1], M.camp.pjs[0]);
  assert.deepEqual(M.camp.combate.lista.map((x) => [x.uid, x.nome]), [['ka', 'Lia Costa']]);
});

test('ficha por link entra no cartão de mesmo nome, sem perder notas, e o mesmo link acha o cartão com outro nome', () => {
  M.camp = normalizarCamp({ id: 'c3', pjs: [{ uid: 'a', nome: 'Lia', jogador: 'Ana', notas: 'fala élfico' }] });
  adicionarFicha(fichaDe('Lia'), { link: TOKEN, em: 9 });
  const [p] = M.camp.pjs;
  assert.deepEqual([M.camp.pjs.length, p.jogador, p.notas, p.link, p.ca], [1, 'Ana', 'fala élfico', TOKEN, '10']);
  assert.equal(lerCopia('a').em, 9);
  adicionarFicha(fichaDe('Lia Costa'), { link: TOKEN });
  assert.equal(M.camp.pjs.length, 1);
  assert.equal(normalizarCamp(structuredClone(M.camp)).pjs[0].link, TOKEN);
  assert.equal(normalizarCamp({ pjs: [{ link: '../x' }] }).pjs[0].link, '');
});

test('números só se editam no cartão que não segue uma ficha', () => {
  M.camp = normalizarCamp({ id: 'c4', mesa: mesa({ ana: 'a' }), pjs: [{ uid: 'a', nome: 'Lia', ca: '15', notas: 'x' }, { uid: 'b', nome: 'Bruna', ca: '12' }] });
  const [a, b] = M.camp.pjs;
  assert.equal(segueFicha(a), true);
  assert.doesNotMatch(cartaoPersonagem(a), /data-k="ca"/);
  assert.match(cartaoPersonagem(a), /data-k="notas"[\s\S]*Juntar com Bruna/);
  assert.match(cartaoPersonagem(a), /data-vista="app"[\s\S]*data-previa="a"/);
  assert.equal(temFicha(b), false);
  assert.match(cartaoPersonagem(b), /data-k="ca"/);
  assert.doesNotMatch(cartaoPersonagem(b), /ficha-abrir|data-previa|Juntar com/);
});

test('toda ação livre na leitura existe', () => {
  const pasta = new URL('../js/', import.meta.url);
  const codigo = readdirSync(pasta, { recursive: true }).filter((f) => /^(abas|combate|leitura|magias|ui)[\\/].*\.js$/.test(f)).map((f) => readFileSync(new URL(f, pasta), 'utf8')).join('');
  assert.deepEqual(LIVRES.filter((a) => !codigo.includes(`registrar('${a}'`)), []);
});

test('a visualização só tem o que se lê: nenhum campo, só ações livres, e só as partes com conteúdo', () => {
  const f = fichaDe('Safira <i>');
  Object.assign(f.classes[0], { classe: 'mago', nome: 'Mago', nivel: 5, conj: 'completo', atrConj: 'int' });
  f.pv = { ...f.pv, atual: 12, max: 27 };
  f.condicoes = ['envenenado'];
  f.pericias.arcanismo = 2;
  f.magia.lista.push({ uid: 'm1', srd: 'fireball', nome: 'Bola de Fogo', nivel: 3, preparada: false, classeUid: '' });
  definirFicha(normalizar(f));
  const html = htmlVista();
  assert.doesNotMatch(html, /<(input|select|textarea)|<i>/);
  assert.deepEqual([...html.matchAll(/data-acao="([^"]+)"/g)].map((x) => x[1]).filter((a) => !LIVRES.includes(a)), []);
  assert.match(html, /12<span>\/27/);
  assert.match(html, /Arcanismo<\/span><span class="so-leitor">, especialista/);
  assert.match(html, /3º nível[\s\S]*Bola de Fogo/);
  assert.match(html, /data-parte="magias"/);
  assert.doesNotMatch(html, /data-parte="(itens|companheiros|ataques)"/);
});

test('a ficha só para ler não enxerga nem grava no armazenamento do aparelho', () => {
  const doAparelho = new Map([['ficha-dnd:tema', '{"modo":"claro"}'], ['ficha-dnd:p:minha', '{}'], ['ficha-dnd:nuvem:ativa', '1']]);
  const real = { getItem: (k) => doAparelho.get(k) ?? null, setItem: (k, v) => doAparelho.set(k, v) };
  const janela = { frameElement: { fichaParaLer: '{"nome":"Lia"}' }, localStorage: real, sessionStorage: real, history: {} };
  const documento = { documentElement: { dataset: {} } };
  const codigo = readFileSync(new URL('../js/leitura/preparar.js', import.meta.url), 'utf8');
  vm.runInNewContext(codigo, { window: janela, document: documento });
  assert.equal(janela.FichaLeitura, true);
  assert.equal(janela.localStorage.getItem('ficha-dnd:tema'), '{"modo":"claro"}');
  assert.equal(janela.localStorage.getItem('ficha-dnd:p:minha'), null);
  assert.equal(janela.localStorage.getItem('ficha-dnd:nuvem:ativa'), null);
  janela.localStorage.setItem('ficha-dnd:p:leitura', 'mudou');
  assert.equal(doAparelho.size, 3);
  const normal = { frameElement: null, localStorage: real };
  vm.runInNewContext(codigo, { window: normal, document: documento });
  assert.equal(normal.FichaLeitura, undefined);
  assert.equal(normal.localStorage, real);
});
