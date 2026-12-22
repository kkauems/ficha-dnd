// Caldeirão de Tasha, etapa T6: talentos, Linhagem Personalizada e bônus da raça em outros atributos.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse, RACAS, racaPorId } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { TASHA, ligarLivro, filtrarFontes } from '../js/nucleo/fontes.js';
import { TALENTOS, talentoPorId, bloqueioTalento, adicionarTalento, definirAtrTalento, definirPericiaTalento } from '../js/nucleo/talentos.js';
import { HABILIDADES } from '../js/dados/carregar.js';
import { gruposDaRaca } from '../js/abas/escolhas.js';
import { cartaoTalentos } from '../js/abas/talentos.js';
import { cartaoRaca } from '../js/abas/raca.js';
import { normalizar } from '../js/armazenamento.js';
import { parcelasDaRaca, podeMoverBonus, ondeEntram, faltaEscolher, moverBonus, aplicarBonusDaRaca, guardarBonusDoGuia } from '../js/nucleo/origem.js';

const TCE = TALENTOS.filter((t) => t.fonte === TASHA);
let f;
beforeEach(() => {
  ligarLivro(TASHA, true);
  f = fichaNova();
  f.atr = { for: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 };
  definirFicha(f);
});

test('15 talentos, os que dão +1 e os que somem com o livro desligado', () => {
  assert.equal(TCE.length, 15);
  assert.deepEqual(TCE.filter((t) => !t.atr).map((t) => t.en).sort(),
    ['Artificer Initiate', 'Eldritch Adept', 'Fighting Initiate', 'Metamagic Adept', 'Poisoner']);
  assert.deepEqual(talentoPorId('tce-esmagador').atr, ['for', 'con']);
  assert.deepEqual(talentoPorId('tce-atirador-fogo').atr, ['des']);
  for (const t of TCE) assert.ok(t.nome && t.req && t.resumo, t.id);
  assert.match(cartaoTalentos(), /Caldeirão de Tasha/);
  ligarLivro(TASHA, false);
  assert.equal(filtrarFontes(TCE).length, 0);
  assert.ok(!cartaoTalentos().includes('Caldeirão de Tasha'), 'o cartão continua, com os do Livro do Jogador');
});

test('Especialista em Perícia soma o atributo e a perícia escolhidos', () => {
  const x = adicionarTalento(f, 'tce-especialista-pericia');
  assert.ok(definirAtrTalento(f, x.uid, 'sab'));
  assert.ok(definirPericiaTalento(f, x.uid, 'furtividade'));
  assert.deepEqual([f.atr.sab, f.pericias.furtividade], [11, 1]);
});

test('talentos com usos por descanso têm o botão de controlar', () => {
  for (const n of ['Adepto Metamágico', 'Cozinheiro', 'Iniciado em Artífice', 'Telepático', 'Tocado por Fadas', 'Tocado por Sombras']) {
    assert.ok(TCE.some((t) => t.nome === n) && HABILIDADES[n][3], n);
  }
  adicionarTalento(f, 'tce-cozinheiro');
  assert.match(cartaoTalentos(), /data-acao="hab-usos"[^>]*data-nome="Cozinheiro"/);
});

test('Linhagem Personalizada: +2 em um atributo, um talento e o traço variável', () => {
  const r = racaPorId('linhagem-personalizada');
  assert.ok(filtrarFontes(RACAS).includes(r));
  f.racaId = r.id;
  assert.deepEqual(gruposDaRaca().map((g) => g.id), ['traco-variavel']);
  assert.ok(faltaEscolher(f, r) && !aplicarBonusDaRaca(f, r), 'sem escolher, não soma');
  assert.match(cartaoRaca(), /Escolha os atributos do bônus/);
  moverBonus(f, r, 0, 'int');
  assert.ok(aplicarBonusDaRaca(f, r));
  assert.equal(f.atr.int, 12);
  assert.match(bloqueioTalento(talentoPorId('xge-prodigy'), f), /Requer/, 'não conta como humano');
  assert.ok(!podeMoverBonus(r));
  ligarLivro(TASHA, false);
  assert.ok(!filtrarFontes(RACAS).includes(r));
});

test('mover o bônus antes e depois de somar', () => {
  const r = racaPorId('tiefling'); // +2 CAR, +1 INT
  f.racaId = r.id;
  assert.deepEqual(parcelasDaRaca(r).map((p) => p.valor), [2, 1]);
  assert.deepEqual(ondeEntram(f, r), ['car', 'int']);
  moverBonus(f, r, 0, 'des');
  assert.equal(f.atr.des, 10, 'ainda não somou');
  assert.ok(aplicarBonusDaRaca(f, r));
  assert.ok(!aplicarBonusDaRaca(f, r), 'só uma vez');
  assert.deepEqual([f.atr.des, f.atr.int, f.atr.car], [12, 11, 10]);
  moverBonus(f, r, 0, 'int'); // os dois bônus trocam de lugar
  assert.deepEqual([f.atr.des, f.atr.int, f.atr.car], [11, 12, 10]);
});

test('ficha antiga, com os bônus já somados, também pode mover', () => {
  const r = racaPorId('meio-elfo'); // +2 CAR e +1 em dois à escolha, somados à mão
  f.racaId = r.id; f.racaBonusAplicado = r.id; f.atr = { ...f.atr, car: 12, des: 11, con: 11 };
  assert.ok(!faltaEscolher(f, r));
  moverBonus(f, r, 0, 'sab');
  assert.deepEqual(f.atr, { for: 10, des: 11, con: 11, int: 10, sab: 12, car: 10 });
  const volta = normalizar(JSON.parse(JSON.stringify(f)));
  assert.deepEqual(volta.racaBonusEm, f.racaBonusEm);
  delete volta.racaBonusEm;
  assert.deepEqual(normalizar(volta).racaBonusEm, { raca: '', em: [] });
});

test('escolha do Meio-Elfo e bônus vindos do guia de criação', () => {
  const r = racaPorId('meio-elfo');
  f.racaId = r.id;
  moverBonus(f, r, 1, 'des');
  assert.ok(faltaEscolher(f, r));
  moverBonus(f, r, 2, 'con');
  assert.ok(aplicarBonusDaRaca(f, r));
  assert.deepEqual([f.atr.car, f.atr.des, f.atr.con], [12, 11, 11]);
  const g = { ...fichaNova(), classes: [novaClasse('bardo')], racaId: r.id };
  guardarBonusDoGuia(g, r, ['for', 'int']);
  assert.deepEqual(ondeEntram(g, r), ['car', 'for', 'int']);
  assert.ok(!podeMoverBonus(racaPorId('humano')), 'o Humano já tem +1 em todos');
});
