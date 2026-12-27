// Caldeirão de Tasha, etapa T8: ajudantes (nas Tabelas e no companheiro), conversa, patronos, perigos, regiões e sessão zero.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

globalThis.sessionStorage ??= globalThis.localStorage;
window.scrollTo = () => {};
// Elemento falso (avisos) em que o texto acompanha o HTML, como a busca usa.
const falso = document.createElement;
document.createElement = () => {
  const el = falso();
  let texto = '';
  return new Proxy(el, {
    get: (_, k) => (k === 'textContent' ? texto : el[k]),
    set: (_, k, v) => { if (k === 'innerHTML') texto = String(v).replace(/<[^>]*>/g, ''); return true; },
  });
};
const { M, acoes, desenhos, editores } = await import('../js/mestre/estado.js');
const Mestre = await import('../js/mestre.js');
const { normalizarCamp } = await import('../js/mestre/dados.js');
const { LIVROS, TASHA, ligarLivro } = await import('../js/nucleo/fontes.js');
const { AJUDANTES, ajudanteNoNivel, htmlAjudante } = await import('../js/nucleo/ajudantes.js');
const T = await import('../js/dados/mestre-tasha.js');
const { magiaPorId } = await import('../js/nucleo/catalogo.js');
const { fichaNova } = await import('../js/regras.js');
const { definirFicha } = await import('../js/nucleo/estado.js');
const { abaCompanheiros } = await import('../js/abas/companheiros.js');
const { normalizar } = await import('../js/armazenamento.js');

const mudar = (campo, valor) => editores.some((fn) => fn({ dataset: { mTce: campo }, value: valor }, { type: 'change' }));
beforeEach(() => {
  for (const l of LIVROS) ligarLivro(l.fonte, true);
  M.camp = normalizarCamp({ nome: 'Teste' });
  M.aba = 'referencia';
  M.ctx = { render() {} };
});

test('ajudantes: características, aumentos e magias no nível certo', () => {
  assert.deepEqual(AJUDANTES.map((a) => a.id), ['combatente', 'especialista', 'conjurador']);
  const nomes = (id, n) => ajudanteNoNivel(id, n).caracs.map((c) => c.nome);
  assert.deepEqual(nomes('combatente', 1), ['Papel Marcial']);
  assert.ok(!nomes('combatente', 5).includes('Ataque Extra') && nomes('combatente', 6).includes('Ataque Extra'));
  assert.equal(nomes('combatente', 20).length, 7, 'melhoria troca a versão antiga, sem repetir');
  assert.match(ajudanteNoNivel('combatente', 15).caracs.find((c) => c.nome === 'Ataque Extra').texto, /Três/);
  assert.match(ajudanteNoNivel('especialista', 20).caracs.find((c) => c.nome === 'Ajuda Inspiradora').texto, /2d6/);
  assert.deepEqual(ajudanteNoNivel('especialista', 10).aumentos, [4, 8, 10]);
  assert.deepEqual(ajudanteNoNivel('conjurador', 20).aumentos, [4, 8, 12, 16, 18]);
  assert.equal(ajudanteNoNivel('especialista', 9).prof, 4);
  assert.equal(ajudanteNoNivel('especialista', 9).magias, null);
  assert.equal(ajudanteNoNivel('x', 1), null);
});

test('conjurador: truques, magias conhecidas e espaços de meio conjurador', () => {
  const m = (n) => { const { truques, conhecidas, espacos } = ajudanteNoNivel('conjurador', n).magias; return [truques, conhecidas, ...espacos]; };
  assert.deepEqual(m(1), [2, 1, 2]);
  assert.deepEqual(m(3), [2, 3, 3]);
  assert.deepEqual(m(5), [3, 4, 4, 2]);
  assert.deepEqual(m(10), [4, 6, 4, 3, 2]);
  assert.deepEqual(m(13), [4, 8, 4, 3, 3, 1]);
  assert.deepEqual(m(20), [4, 11, 4, 3, 3, 3, 2]);
  assert.match(htmlAjudante('conjurador', 1), /1 magia conhecida,/);
});

test('companheiro com classe de ajudante: segue o nível do personagem, guarda no salvar e respeita ND e livro', () => {
  const f = fichaNova();
  f.classes = [{ ...f.classes[0], nivel: 6 }];
  const comp = (extra) => ({ uid: 'c1', criatura: '', nome: 'Bento', papel: 'companheiro', ca: 12, pvMax: 9, pv: 9, desloc: '9 m', atr: {}, sentidos: '', notas: '', acoes: [], ...extra });
  f.companheiros = [comp({ ajudante: 'combatente' })];
  definirFicha(f);
  assert.match(abaCompanheiros(), /Ajudante: Combatente nível 6[\s\S]*Ataque Extra \(6º\)/);
  f.companheiros[0].ajudanteNivel = 3;
  assert.match(abaCompanheiros(), /Ajudante: Combatente nível 3/);
  assert.doesNotMatch(abaCompanheiros(), /Ataque Extra \(/);
  const salvo = normalizar(JSON.parse(JSON.stringify(f))).companheiros[0];
  assert.deepEqual([salvo.ajudante, salvo.ajudanteNivel], ['combatente', 3]);
  assert.ok(!('ajudante' in normalizar({ ...fichaNova(), companheiros: [comp()] }).companheiros[0]));
  f.companheiros = [comp()];
  assert.match(abaCompanheiros(), /Classe de ajudante/);
  f.companheiros = [comp({ criatura: 'brown-bear' })]; // ND 1
  assert.doesNotMatch(abaCompanheiros(), /Classe de ajudante/);
  f.companheiros = [comp()];
  ligarLivro(TASHA, false);
  assert.doesNotMatch(abaCompanheiros(), /Classe de ajudante/);
});

test('dados do mestre: tudo completo, CD da pesquisa e magias que existem', () => {
  assert.deepEqual([T.CONVERSAS, T.PATRONOS, T.PERIGOS, T.REGIOES, T.FENOMENOS].map((l) => l.length), [14, 8, 3, 7, 7]);
  assert.deepEqual([0, 0.5, 1, 13, '', -2].map(T.cdPesquisa), [10, 10, 11, 23, 10, 10]);
  for (const e of T.EQUIVALENTES) assert.ok(magiaPorId.get(e.magia), e.magia);
  for (const r of T.REGIOES) assert.equal(new Set(r.efeitos).size, 6, r.id);
  for (const c of T.CONVERSAS) assert.ok(c.pericia && c.quer.length === 3, c.id);
  for (const p of T.PATRONOS) assert.ok(p.resumo && p.vantagens.length >= 4 && p.missoes.length === 3, p.id);
});

test('Tabelas: as pílulas mostram um cartão só e o livro desligado tira os do Tasha', () => {
  const titulos = () => [...desenhos.referencia().matchAll(/<h2>([^<]+?) ?</g)].map((m) => m[1]);
  assert.equal(titulos().length, 13); // os 9 de antes, 2 do Aventureiro Astral e 2 do Van Richten
  acoes['ref-so']({ dataset: { id: 'regioes' } });
  assert.deepEqual(titulos(), ['Regiões sobrenaturais']);
  ligarLivro(TASHA, false);
  ligarLivro('Guia do Aventureiro Astral', false);
  ligarLivro('Guia de Van Richten', false);
  assert.deepEqual(titulos(), ['Armadilhas', 'Encontros aleatórios', 'Itens mágicos']);
  assert.ok(!Mestre.indiceBusca().some((e) => e.grupo === 'Tabelas'));
});

test('guardar, anotar, sortear e criar a sessão zero uma vez só', () => {
  mudar('conversa', 'dragao'); mudar('nd', '17');
  acoes['tce-guardar-conversa']();
  assert.match(M.camp.mundo[0].texto, /^Natureza CD 27/);
  acoes['tce-anotar-conversa']();
  assert.match(M.camp.diario[0].resumo, /Conversa com dragão: Natureza CD 27/);
  mudar('patrono', 'guilda');
  acoes['tce-guardar-patrono']();
  assert.deepEqual([M.camp.mundo[0].tipo, M.camp.mundo[0].nome], ['faccao', 'Patrono: guilda']);
  mudar('ajudante', 'conjurador'); mudar('nivel', '5');
  acoes['tce-guardar-ajudante']();
  assert.equal(M.camp.mundo[0].tipo, 'npc');
  assert.match(M.camp.mundo[0].texto, /Conjurador nível 5[\s\S]*4 de 1º, 2 de 2º/);
  mudar('regiao', 'espelhos');
  acoes['tce-sortear-regiao']();
  assert.ok(T.REGIOES.find((r) => r.id === 'espelhos').efeitos.some((e) => desenhos.referencia().includes(e)));
  acoes['tce-anotar-regiao']();
  assert.match(M.camp.diario[0].resumo, /Zona de espelhos: /);
  const n = M.camp.diario.length;
  acoes['tce-sessao-zero'](); acoes['tce-sessao-zero']();
  assert.equal(M.camp.diario.length, n + 1);
  assert.match(M.camp.diario[0].resumo, /LIMITES\n- /);
  assert.match(desenhos.diario(), /Sessão zero/, 'o Diário desenha o registro criado pelas Tabelas');
});
