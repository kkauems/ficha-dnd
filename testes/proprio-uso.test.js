// Conteúdo próprio em uso: o que vai para a mochila, a edição que chega às fichas, a campanha
// e a limpeza dos dados que vêm de fora.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const guardado = new Map();
globalThis.localStorage = {
  getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k),
};
const F = await import('../js/proprio/formato.js');
const A = await import('../js/proprio/acervo.js');
const C = await import('../js/proprio/catalogo.js');
const U = await import('../js/proprio/uso.js');
const { ataqueDaArma } = await import('../js/magias/ataques-prontos.js');
const { fichaNova } = await import('../js/regras.js');
const { aplicarBonusDaRaca } = await import('../js/nucleo/origem.js');
const { definirFicha } = await import('../js/nucleo/estado.js');
const { normalizar } = await import('../js/armazenamento.js');
const { bonusSeguro, fotoSegura, limparIds } = await import('../js/nucleo/ids.js');
const { normalizarCamp, salvarCamp, lerCamp } = await import('../js/mestre/dados.js');
const { M } = await import('../js/mestre/estado.js');
const { fichaDe, htmlCriatura } = await import('../js/mestre/ficha-criatura.js');

beforeEach(() => { guardado.clear(); A.relerAcervo(); definirFicha(null); C.aplicarConteudo(); });
const novo = (categoria, extra = {}) => F.normalizarConteudo({ ...F.novoConteudo(categoria), ...extra });
const XSS = '"><img src=x onerror=alert(1)>';

test('item próprio na mochila: arma leva o bônus só para o ataque dela', () => {
  const espada = novo('item', { nome: 'Lâmina', tipo: 'Arma', raridade: 'Raro', sintonia: true, bonus: { ataque: '1', dano: '1' }, arma: { dano: '1d8', tipo: 'cortante' } });
  const it = U.itemDaMochila(espada);
  assert.equal(it.nome, 'Lâmina');
  assert.ok(it.magico && it.sintonia);
  assert.equal(it.bonus.alcance, 'alguns');
  assert.match(it.descricao, /raro/);
  assert.equal(U.itemDaMochila(novo('item', { nome: 'Anel', bonus: { ca: 1 } })).bonus.alcance, 'todos');
  const cajado = U.itemDaMochila(novo('item', { nome: 'Cajado', bonus: { ataqueMagia: 2, cdMagia: 99 } }));
  assert.ok(cajado.magico, 'bônus de magia também faz o item ser mágico');
  assert.deepEqual([cajado.bonus.ataqueMagia, cajado.bonus.cdMagia], [2, 10]);
});

test('editar um item próprio muda as fichas, menos o que a pessoa mudou à mão', () => {
  const antes = novo('item', { nome: 'Lâmina', tipo: 'Arma', peso: 1, arma: { dano: '1d8', tipo: 'cortante' } });
  const depois = F.normalizarConteudo({ ...antes, nome: 'Lâmina Lunar', peso: 2, arma: { ...antes.arma, dano: '2d6' } });
  definirFicha(normalizar(fichaNova())); // o ataque pronto lê a ficha aberta
  const item = { uid: 'i1', qtd: 1, proprio: antes.id, ...U.itemDaMochila(antes) };
  const f = normalizar({
    ...fichaNova(), proprio: [antes], inventario: [item, { ...item, uid: 'i2', nome: 'A espada do meu pai' }],
    ataques: [{ uid: 'a1', ...ataqueDaArma(C.paraArma(antes)) }],
  });
  definirFicha(f);
  U.levarMudanca(f, antes, depois);
  assert.deepEqual(f.inventario.map((x) => [x.nome, x.peso]), [['Lâmina Lunar', 2], ['A espada do meu pai', 2]]);
  assert.equal(f.ataques[0].dano, '2d6');
  assert.equal(f.ataques[0].nome, 'Lâmina Lunar');
});

test('editar o bônus de uma raça própria corrige os atributos já somados', () => {
  const antes = novo('raca', { nome: 'Povo-raposa', bonus: { des: 2 } });
  const depois = F.normalizarConteudo({ ...antes, bonus: { des: 1, car: 1 } });
  const f = normalizar({ ...fichaNova(), proprio: [antes], racaId: antes.id, raca: antes.nome, racaBonusAplicado: antes.id, atr: { for: 10, des: 16, con: 10, int: 10, sab: 10, car: 10 } });
  U.levarMudanca(f, antes, depois);
  assert.equal(f.atr.des, 15);
  assert.equal(f.atr.car, 11);
});

test('o bônus de raça que a pessoa mudou de atributo continua onde ela pôs', () => {
  const antes = novo('raca', { nome: 'Povo-raposa', bonus: { des: 2, car: 1 }, escolha: 1 });
  const atr = { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 };
  const f = normalizar({ ...fichaNova(), proprio: [antes], racaId: antes.id, raca: antes.nome, atr });
  f.racaBonusEm = { raca: antes.id, em: ['int', 'car', 'con'] }; // o +2 de DES foi para INT; o livre, para CON
  aplicarBonusDaRaca(f, C.paraRaca(antes));
  assert.deepEqual([f.atr.int, f.atr.car, f.atr.con, f.atr.des], [12, 11, 11, 10]);
  U.levarMudanca(f, antes, F.normalizarConteudo({ ...antes, bonus: { des: 1, sab: 1 } }));
  assert.deepEqual([f.atr.int, f.atr.car, f.atr.con, f.atr.des, f.atr.sab], [11, 10, 11, 10, 11]);
});

test('a campanha leva os monstros próprios que usa e abre em aparelho sem o acervo', () => {
  const usado = novo('monstro', { nome: 'Guardião', ca: 15, pv: 45, acoes: [{ n: 'Pancada', d: 'Forte.', acerto: 5, dano: '2d8+3' }] });
  const solto = novo('monstro', { nome: 'Outro' });
  A.guardarProprio(usado);
  M.camp = normalizarCamp({ id: 'c1', nome: 'Mesa', proprio: [usado, solto], combate: { lista: [{ uid: 'x1', tipo: 'inimigo', srd: usado.id, nome: 'Guardião', pv: 45, pvMax: 45 }] } });
  salvarCamp();
  M.camp = null;
  guardado.delete('ficha-dnd:proprio');
  A.relerAcervo();
  const c = lerCamp('c1');
  assert.deepEqual(c.proprio.map((x) => x.nome), ['Guardião']);
  C.emprestar('campanha', c.proprio);
  const html = htmlCriatura(fichaDe({ id: usado.id, proprio: true }));
  assert.match(html, /Pancada/);
  assert.match(html, /\+5 para acertar, 2d8\+3/);
  C.emprestar('campanha', []);
  assert.equal(fichaDe({ id: usado.id, proprio: true }), null);
});

test('ids de fora perdem o que fecharia um atributo, e as referências continuam batendo', () => {
  const f = normalizar({
    ...fichaNova(), classes: [{ uid: `c${XSS}`, classe: 'mago', nivel: 1 }],
    ataques: [{ uid: `a${XSS}`, nome: XSS, dano: '1d6', classeUid: `c${XSS}` }],
  });
  assert.doesNotMatch(f.classes[0].uid + f.ataques[0].uid, /["'<>&`]/);
  assert.equal(f.ataques[0].classeUid, f.classes[0].uid);
  assert.equal(f.ataques[0].nome, XSS, 'texto livre fica como foi escrito; quem desenha usa esc()');
});

test('origem das características é texto livre e não perde o apóstrofo', () => {
  assert.deepEqual(limparIds({ caracteristicas: [{ uid: 'k1', origem: "Vestes d'água" }] }).caracteristicas[0].origem, "Vestes d'água");
});

test('foto: só imagem embutida; bônus de efeito: só números, dados e vantagens', () => {
  assert.equal(fotoSegura('data:image/jpeg;base64,/9j/4AA='), 'data:image/jpeg;base64,/9j/4AA=');
  for (const ruim of [`data:image/png;base64,AA${XSS}`, 'https://exemplo.com/a.png', 'javascript:alert(1)', 5, null]) assert.equal(fotoSegura(ruim), '');
  assert.deepEqual(
    bonusSeguro({ ca: XSS, ataque: `1d4${XSS}`, umaVez: true, vant: { ataque: 1, resist: ['des', XSS] }, outro: { a: 1 } }),
    { ca: 0, ataque: '1d4img src=x onerror=alert(1)', umaVez: true, vant: { ataque: true, teste: false, resist: ['des', 'img src=x onerror=alert(1)'] } },
  );
});
