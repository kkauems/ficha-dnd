// Rolagens na sessão ao vivo: js/sessao/rolagens.js, minhas-rolagens.js e a escolha "Quem vê" de js/dados-rolagem/mesa.js.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const guardado = new Map();
globalThis.localStorage = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, String(v)), removeItem: (k) => guardado.delete(k) };
const { LIMITE, fraseDa, htmlRolagens, juntarRolagens, lerRolagens, novaRolagem, textoDas } = await import('../js/sessao/rolagens.js');
const { criarMinhas } = await import('../js/sessao/minhas-rolagens.js');
const { htmlQuemVe, mandarRolagem, registrarLado } = await import('../js/dados-rolagem/mesa.js');

const rol = (titulo, x = {}) => ({ titulo, valor: '18', detalhe: 'd20 [13] + 5 = 18', modo: '', natural: 0, ...x });

test('a secreta vai só no documento do mestre, e a marca não viaja', () => {
  const lista = [{ ...novaRolagem(rol('Furtividade')), s: true }, { ...novaRolagem(rol('Percepção')), s: false }];
  assert.deepEqual(lerRolagens(textoDas(lista, false)).map((r) => r.t), ['Percepção']);
  assert.deepEqual(lerRolagens(textoDas(lista, true)).map((r) => r.t), ['Furtividade']);
  assert.ok(!('s' in JSON.parse(textoDas(lista, true)).r[0]));
  const muitas = Array.from({ length: 30 }, (_, i) => novaRolagem(rol(`${i}`.repeat(200), { detalhe: 'x'.repeat(900) })));
  assert.equal(lerRolagens(textoDas(muitas, false)).length, LIMITE);
  assert.ok(textoDas(muitas, false).length < 20000, 'cabe no limite das regras');
});

test('o que chega de outra pessoa é conferido', () => {
  for (const ruim of ['', 'x', 'null', '[]', '{"r":5}', '{"r":[null,3,{}]}']) assert.deepEqual(lerRolagens(ruim), []);
  const [r] = lerRolagens(JSON.stringify({ r: [{ id: 1, t: '<b>', v: 12, n: 7, m: 'constructor', em: 'x' }] }));
  assert.deepEqual(r, { id: '1', t: '<b>', v: '12', d: '', m: '', n: 0, em: 0, p: '' });
  const html = htmlRolagens([{ ...r, nome: '<img>', conta: 'c', secreta: true, hora: 0 }], { rotuloSecreta: 'só o mestre vê' });
  assert.ok(!html.includes('<img>') && html.includes('&lt;b&gt;') && html.includes('só o mestre vê'));
});

test('a ordem é a de chegada neste aparelho, sem repetir', () => {
  const vistas = new Map();
  const de = (nome, ...r) => ({ conta: nome, nome, secreta: false, r });
  const a = { ...novaRolagem(rol('A'), 5000) };
  const b = { ...novaRolagem(rol('B'), 999999) }; // relógio adiantado
  assert.deepEqual(juntarRolagens([de('ana', a), de('bia', b)], vistas, { agora: 6000, primeira: true }).map((r) => [r.t, r.hora]), [['B', 6000], ['A', 5000]]);
  const c = { ...novaRolagem(rol('C'), 10) }; // relógio atrasado
  const lista = juntarRolagens([de('ana', c, a), de('bia', b), { ...de('ana', a), secreta: true }], vistas, { agora: 9000 });
  assert.deepEqual(lista.map((r) => r.t), ['C', 'B', 'A']);
  assert.equal(fraseDa({ nome: 'Lia', t: 'Percepção', v: '25', n: 20 }), 'Lia: Percepção, 25, 20 natural');
});

test('minhas rolagens: manda só o documento que mudou, depois que o dado para, e volta ao reabrir', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const idas = [];
  const sessao = { sala: 's1', enviar: async (x) => { idas.push(x); } };
  const m = criarMinhas('teste');
  m.abrir(sessao);
  m.nova(rol('Ataque'), false);
  assert.equal(idas.length, 0);
  t.mock.timers.tick(700);
  assert.deepEqual(Object.keys(idas[0]), ['mesa']);
  m.nova(rol('Enganação'), true);
  t.mock.timers.tick(700);
  assert.deepEqual(Object.keys(idas[1]), ['segredos']);
  m.trocarUltima(false);
  t.mock.timers.tick(700);
  assert.deepEqual(lerRolagens(idas[2].mesa).map((r) => r.t), ['Enganação', 'Ataque']);
  assert.deepEqual(lerRolagens(idas[2].segredos), []);
  const outra = criarMinhas('teste');
  outra.abrir(sessao);
  assert.equal(outra.lista().length, 2);
  outra.abrir({ ...sessao, sala: 's2' });
  assert.equal(outra.lista().length, 0, 'sessão nova começa vazia');
});

test('"Quem vê" só existe numa sessão, e a rolagem leva o natural', () => {
  assert.equal(htmlQuemVe(), '');
  const idas = [];
  let ativo = true;
  registrarLado({ ativo: () => ativo, segredo: 'Só o mestre', secreta: () => true, nova: (r) => idas.push(r), mudar() {} });
  assert.match(htmlQuemVe(), /data-v="segredo" aria-pressed="true">Só o mestre/);
  mandarRolagem({ tipo: 'd20', titulo: 'Raio', modo: 'van', naturais: [1, 20] }, [5, 24], ['a', 'b']);
  mandarRolagem({ tipo: 'livre', titulo: 'Rolagem: d20', modo: 'normal' }, [1], ['1d20 [1] = 1']);
  mandarRolagem({ tipo: 'livre', titulo: 'Rolagem: 2d20', modo: 'normal' }, [21], ['2d20 [20, 1] = 21']);
  mandarRolagem({ tipo: 'morte', titulo: 'Morte', resultado: 20 }, [20], ['d20 [20]']);
  mandarRolagem({ tipo: 'dano', titulo: 'Dano', modo: 'critico', naturais: [] }, [20], ['2d10 [10, 10] = 20']);
  assert.deepEqual(idas.map((r) => [r.valor, r.modo, r.natural]), [['5 · 24', 'van', 20], ['1', '', 1], ['21', '', 0], ['20', '', 20], ['20', 'critico', 0]]);
  ativo = false;
  mandarRolagem({ tipo: 'd20', titulo: 'Fora', naturais: [3] }, [3], ['']);
  assert.equal(idas.length, 5);
});
