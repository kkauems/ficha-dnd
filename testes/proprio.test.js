// Conteúdo próprio: formato, acervo, catálogos, conteúdo dentro da ficha, sincronização e pacote.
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
const P = await import('../js/proprio/pacote.js');
const { conteudoDaFicha } = await import('../js/proprio/usados.js');
const { RACAS, fichaNova, racaPorId } = await import('../js/regras.js');
const { MAGIAS, magiaPorId } = await import('../js/nucleo/catalogo.js');
const { ARMAS, CRIATURAS, carregarDados } = await import('../js/dados/carregar.js');
const { EQUIPAMENTO } = await import('../js/dados/equipamento.js');
const { normalizar, salvarAgora, idsPersonagens } = await import('../js/armazenamento.js');
const { definirFicha } = await import('../js/nucleo/estado.js');
const { infoHabilidade } = await import('../js/nucleo/habilidades.js');
const { presetDe } = await import('../js/nucleo/calculos.js');
const { danoNoCirculo } = await import('../js/magias/conjurar.js');

const limpar = () => { guardado.clear(); A.relerAcervo(); definirFicha(null); C.aplicarConteudo(); };
beforeEach(limpar);
const novo = (categoria, extra = {}) => F.normalizarConteudo({ ...F.novoConteudo(categoria), ...extra });

test('conteúdo em branco de cada categoria é válido e não muda ao passar de novo pelo filtro', () => {
  for (const { id } of F.CATEGORIAS) {
    const x = F.novoConteudo(id);
    assert.ok(F.ehProprio(x.id));
    assert.deepEqual(F.normalizarConteudo(structuredClone(x)), x);
  }
});

test('o filtro descarta campos estranhos, tipos errados e valores fora do limite', () => {
  const x = F.normalizarConteudo({
    id: 'cp-abcdef1', categoria: 'monstro', nome: 'Lobo', html: '<b>', ca: 999, pv: 'abc', nd: '0.5', dv: '2d8 + 2',
    atr: { for: 40, des: 'x', __proto__: { con: 3 } }, acoes: [{ n: 'Mordida', dano: '1d6+<img>', acerto: '4', salva: 'xyz' }, 'lixo', null], tracos: 'nada', conj: [],
  });
  assert.equal(x.html, undefined);
  assert.equal(x.ca, 50);
  assert.equal(x.pv, 1);
  assert.equal(x.nd, 0.5);
  assert.equal(x.dv, '2d8+2');
  assert.equal(x.atr.for, 30);
  assert.equal(x.atr.des, 10);
  assert.equal(x.acoes.length, 1);
  assert.deepEqual([x.acoes[0].dano, x.acoes[0].acerto, x.acoes[0].salva], ['', 4, '']);
  assert.deepEqual(x.tracos, []);
  assert.equal(x.conj, null);
});

test('id fora do padrão ou categoria desconhecida não entram', () => {
  for (const id of ['x', 'cp-"><img src=x>', 'cp-', 'fireball', 5, null, 'cp-ABCDEF']) assert.equal(F.normalizarConteudo({ id, categoria: 'magia' }), null);
  for (const categoria of ['', 'constructor', '__proto__', 'toString', null]) assert.equal(F.normalizarConteudo({ id: 'cp-abcdef1', categoria }), null);
});

test('dados e bônus: só expressões que o app sabe rolar', () => {
  for (const [v, e] of [['2d6 + 3', '2d6+3'], ['d8', '1d8'], ['1D4+1d6', '1d4+1d6'], ['5', '5'], ['alert(1)', ''], ['2d7', ''], ['', ''], [{}, '']]) assert.equal(F.dados(v), e);
  assert.equal(F.bonus('-1'), '-1');
  assert.equal(F.bonus('+2'), '2');
  assert.equal(F.bonus('<x>'), '');
});

test('acervo: guarda, atualiza só o que mudou e lembra o que foi excluído', () => {
  const x = novo('raca', { nome: 'Povo-gato' });
  assert.equal(A.guardarProprio(x), '');
  assert.equal(A.listarProprios('raca').length, 1);
  const em = A.proprioPorId(x.id).em;
  A.guardarProprio({ ...x, em: 1 });
  assert.equal(A.proprioPorId(x.id).em, em);
  A.relerAcervo();
  assert.equal(A.proprioPorId(x.id).nome, 'Povo-gato');
  A.excluirProprios([x.id]);
  assert.equal(A.listarProprios().length, 0);
  assert.ok(JSON.parse(A.textoAcervo()).fora[x.id]);
});

test('acervo com texto estragado abre vazio, sem erro', () => {
  for (const t of ['{', '[]', '"x"', '{"itens":5,"fora":[1]}', 'null']) {
    guardado.set('ficha-dnd:proprio', t); A.relerAcervo();
    assert.deepEqual(A.listarProprios(), []);
    assert.equal(A.textoAcervo(), null);
  }
});

test('mesclar dois aparelhos: fica o mais novo de cada um, e o excluído não volta', () => {
  const a = novo('item', { nome: 'A' }), b = novo('item', { nome: 'B' }), c = novo('item', { nome: 'C' });
  A.guardarProprios([a, b]);
  const la = A.proprioPorId(a.id), lb = A.proprioPorId(b.id);
  const outro = { itens: [{ ...la, nome: 'A novo', em: la.em + 1000 }, { ...c, em: 5 }], fora: { [b.id]: lb.em + 1000 } };
  const final = JSON.parse(A.mesclarAcervo(JSON.stringify(outro)));
  assert.deepEqual(final.itens.map((x) => x.nome).sort(), ['A novo', 'C']);
  assert.ok(final.fora[b.id]);
  assert.equal(A.mesclarAcervo(JSON.stringify(final)), JSON.stringify(final));
});

test('raça própria: entra na lista, traz traços, usos e descrição', () => {
  const r = novo('raca', { nome: 'Povo-gato', bonus: { des: 2 }, tracos: [{ n: 'Garras', d: 'Ataque desarmado 1d4.', tipo: 'A', usos: 2, recarga: 'curto' }] });
  A.guardarProprio(r); C.aplicarConteudo();
  assert.equal(racaPorId(r.id).nome, 'Povo-gato');
  definirFicha({ ...fichaNova(), racaId: r.id });
  assert.deepEqual(infoHabilidade('Garras'), { tipo: 'A', recarga: 'c', resumo: 'Ataque desarmado 1d4.', proprio: true });
  const p = presetDe(`${r.id}-${A.proprioPorId(r.id).tracos[0].t}`);
  assert.equal(p.max(), 2);
  assert.equal(p.recarga(), 'curto');
  assert.equal(infoHabilidade('Fúria').tipo, 'B');
});

test('magia própria: ordem do catálogo, ataque, truque que cresce e dano no círculo maior', () => {
  const m = novo('magia', { nome: 'Raio Verde', nivel: 2, ataque: { modo: 'distancia', dano: '2d6', tipo: 'ácido', sobe: '1d6' } });
  const t = novo('magia', { nome: 'Fagulha', nivel: 0, ataque: { modo: 'resist', resist: 'des', dano: '1d8', tipo: 'fogo', cresce: true } });
  A.guardarProprios([m, t]); C.aplicarConteudo();
  assert.deepEqual(magiaPorId.get(t.id).ataque.porNivel, { 1: '1d8', 5: '2d8', 11: '3d8', 17: '4d8' });
  for (let i = 1; i < MAGIAS.length; i++) assert.ok(MAGIAS[i - 1].nivel <= MAGIAS[i].nivel);
  const f = { ...fichaNova(), ataques: [{ uid: 'u1', nome: 'x', atr: 'nenhum', dano: '2d6', tipoDano: 'ácido' }] };
  definirFicha(f);
  assert.match(danoNoCirculo(f.ataques[0], magiaPorId.get(m.id), 4), /^4d6/);
  A.excluirProprios([m.id, t.id]); C.aplicarConteudo();
  assert.equal(magiaPorId.has(m.id), false);
  assert.equal(MAGIAS.some((x) => x.proprio), false);
});

test('arma e monstro próprios entram nas listas do jogador e do mestre', async () => {
  const w = novo('item', { nome: 'Lança Dupla', tipo: 'Arma', arma: { dano: '1d8', versatil: '1d10', tipo: 'perfurante', propriedades: 'duas mãos' } });
  const g = novo('monstro', { nome: 'Gosma', nd: 0.25, pv: 12, atr: { des: 14 }, acoes: [{ n: 'Tapa', acerto: 3, dano: '1d6+1', tipo: 'ácido', cd: 11, salva: 'con', rec: '5-6' }, { n: 'Só texto', d: 'x' }] });
  A.guardarProprios([w, g]); C.aplicarConteudo();
  assert.deepEqual(ARMAS.find((x) => x.id === w.id).props, ['v', '2']);
  assert.equal(EQUIPAMENTO[0].id, w.id);
  assert.equal(CRIATURAS[0].id, g.id);
  const monstros = await carregarDados('monstros');
  assert.deepEqual(monstros[0], {
    id: g.id, nome: 'Gosma', en: '', nd: 0.25, xp: 50, ca: 10, pv: 12, dv: '', des: 2, tam: 'Médio', tipo: 'humanoide',
    at: [{ n: 'Tapa', a: 3, d: '1d6+1 ácido', cd: '11 CON', r: '5-6' }], proprio: true, fonte: 'Próprio',
  });
  const livros = monstros.length - 1;
  A.excluirProprios([g.id]); C.aplicarConteudo();
  assert.equal(monstros.length, livros);
});

test('a ficha leva o que usa: abre inteira em aparelho sem o acervo', () => {
  const r = novo('raca', { nome: 'Povo-gato' }), m = novo('magia', { nome: 'Raio Verde' }), solta = novo('magia', { nome: 'Outra' });
  A.guardarProprios([r, m, solta]);
  const f = normalizar({ ...fichaNova(), racaId: r.id, magia: { ...fichaNova().magia, lista: [{ srd: m.id, nome: 'Raio Verde', nivel: 0 }] } });
  salvarAgora(f);
  assert.deepEqual(f.proprio.map((x) => x.nome).sort(), ['Povo-gato', 'Raio Verde']);
  const texto = JSON.stringify(f);
  limpar();
  const la = normalizar(JSON.parse(texto));
  definirFicha(la);
  assert.equal(racaPorId(r.id).nome, 'Povo-gato');
  assert.equal(magiaPorId.get(m.id).nome, 'Raio Verde');
  assert.equal(C.listarEmprestados().length, 2);
  assert.equal(conteudoDaFicha(la).length, 2);
  definirFicha(fichaNova());
  assert.equal(racaPorId(r.id) ?? null, null);
  assert.equal(RACAS.some((x) => x.proprio), false);
});

test('a versão do acervo vale mais que a que veio na ficha', () => {
  const r = novo('raca', { nome: 'Nome novo' });
  A.guardarProprio(r);
  definirFicha({ ...fichaNova(), racaId: r.id, proprio: [{ ...r, nome: 'Nome velho' }] });
  assert.equal(racaPorId(r.id).nome, 'Nome novo');
});

test('o acervo guardado na nuvem nunca aparece como personagem', () => {
  guardado.set('ficha-dnd:personagens', JSON.stringify(['a', A.ID_ACERVO]));
  guardado.set('ficha-dnd:p:a', JSON.stringify(fichaNova()));
  guardado.set(`ficha-dnd:p:${A.ID_ACERVO}`, '{"nome":"Conteúdo próprio"}');
  assert.deepEqual(idsPersonagens(), ['a']);
});

test('pacote: ida e volta, com autor e com as magias dos monstros', () => {
  const m = novo('magia', { nome: 'Raio Verde' });
  const g = novo('monstro', { nome: 'Mago', conj: { cd: 13, aVontade: [m.id, 'light'] } });
  A.guardarProprios([m, g]); C.aplicarConteudo();
  const p = P.criarPacote([A.proprioPorId(g.id)], { nome: ' Minha   campanha ', autor: 'Ana' });
  assert.equal(p.itens.length, 2);
  const lido = P.lerPacote(JSON.stringify(p));
  assert.deepEqual([lido.nome, lido.autor, lido.descartados], ['Minha campanha', 'Ana', 0]);
  assert.ok(lido.itens.every((x) => x.autor === 'Ana' && x.pacote === 'Minha campanha'));
  assert.equal(P.compararPacote(lido.itens).jaTem.length, 2);
  lido.itens[0].nome = 'Outro';
  assert.equal(P.compararPacote(lido.itens).mudaram.length, 1);
  limpar();
  assert.equal(P.compararPacote(lido.itens).novos.length, 2);
  assert.equal(P.contar(lido.itens), '1 monstro, 1 magia');
});

test('pacote ruim é recusado com um motivo', () => {
  for (const t of ['', '{', '[]', '{"formato":"outro"}', JSON.stringify({ formato: P.FORMATO, versao: 1, itens: [] }), JSON.stringify({ formato: P.FORMATO, versao: 1, itens: [{ id: 'x' }] })]) assert.throws(() => P.lerPacote(t), Error);
  assert.throws(() => P.lerPacote({ formato: P.FORMATO, versao: 2, itens: [] }), /versão mais nova/);
  const lido = P.lerPacote({ formato: P.FORMATO, versao: 1, nome: {}, autor: 7, itens: [novo('item'), null, { id: 'cp-1' }, 5] });
  assert.deepEqual([lido.nome, lido.autor, lido.itens.length, lido.descartados], ['Pacote sem nome', '', 1, 3]);
});

test('nuvem: o acervo junta os dois lados em vez de criar cópia, e não some se este aparelho está vazio', async () => {
  const { sincronizar, ErroRev } = await import('../js/nuvem/sincronia.js');
  const { local } = await import('../js/nuvem/conta.js');
  globalThis.localStorage = new Proxy(globalThis.localStorage, { ownKeys: () => [...guardado.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
  const docs = new Map();
  const remoto = {
    listar: async () => [...docs].map(([id, d]) => ({ id, ...d })), obter: async (id) => (docs.has(id) ? { id, ...docs.get(id) } : null),
    enviar: async (id, dados, esperada) => {
      const rev = docs.get(id)?.rev ?? 0;
      if (rev !== esperada) throw new ErroRev();
      docs.set(id, { rev: rev + 1, dados, excluido: false });
      return rev + 1;
    },
    excluir: async () => assert.fail('não pode excluir o acervo da nuvem'),
  };
  guardado.set('ficha-dnd:personagens', '[]');
  A.guardarProprio(novo('item', { nome: 'Do celular' }));
  assert.deepEqual((await sincronizar({ local, remoto })).enviadas, [A.ID_ACERVO]);
  // outro aparelho, que já tinha conteúdo
  limpar(); guardado.set('ficha-dnd:personagens', '[]');
  A.guardarProprio(novo('item', { nome: 'Do computador' }));
  const rel = await sincronizar({ local, remoto });
  assert.deepEqual([rel.conflitos, rel.erros, rel.baixadas], [[], [], [A.ID_ACERVO]]);
  assert.equal(A.listarProprios().length, 2);
  assert.equal(JSON.parse(docs.get(A.ID_ACERVO).dados).itens.length, 2);
  // o acervo sumiu daqui (dados limpos), mas o registro da sincronização ficou
  guardado.delete('ficha-dnd:proprio'); A.relerAcervo();
  assert.deepEqual((await sincronizar({ local, remoto })).baixadas, [A.ID_ACERVO]);
  assert.equal(A.listarProprios().length, 2);
  assert.deepEqual(idsPersonagens(), []);
});
