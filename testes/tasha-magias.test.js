// Caldeirão de Tasha, etapa T5: magias novas e criaturas com números que seguem o personagem.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { TASHA, ligarLivro, filtrarFontes } from '../js/nucleo/fontes.js';
import { MAGIAS, magiaPorId, naLista } from '../js/nucleo/catalogo.js';
import { CRIATURAS_FORMULA } from '../js/dados/carregar.js';
import { EFEITOS_MAGIA } from '../js/efeitos.js';
import { ataqueDeMagia } from '../js/magias/ataques-prontos.js';
import { calcularUsos } from '../js/nucleo/usos.js';
import { criaturaPorId, danoDaFormula, atualizarEscala, formasDe, comFormula } from '../js/nucleo/criaturas.js';
import { rolarExpressao } from '../js/dados-rolagem/sorteio.js';

const TCE = MAGIAS.filter((m) => m.id.startsWith('tce-'));
const por = (classe) => TCE.filter((m) => naLista(m, classe)).length;
let ficha;
/** Ficha com atributos de modificador +3 (INT e SAB 16) e uma classe. */
function com(classe, nivel, conj = 'completa', atrConj = 'int') {
  ficha = fichaNova();
  ficha.atr = { for: 10, des: 14, con: 12, int: 16, sab: 16, car: 8 };
  ficha.classes = [{ ...novaClasse(classe), nivel, conj, atrConj }];
  definirFicha(ficha);
}
const companheiro = (criatura, circulo) => {
  const cp = { uid: 'x', criatura, circulo, nome: 'Eco', ca: 10, pv: 4, pvMax: 4, desloc: '', atr: {}, acoes: [] };
  atualizarEscala(cp);
  return cp;
};
beforeEach(() => { ligarLivro(TASHA, true); com('mago', 9); });

test('21 magias do Tasha, completas, e que somem com o livro desligado', () => {
  assert.equal(TCE.length, 21);
  assert.equal(new Set(MAGIAS.map((m) => m.id)).size, MAGIAS.length);
  assert.equal(new Set(MAGIAS.map((m) => m.nome)).size, MAGIAS.length, 'nomes repetidos');
  for (const m of TCE) {
    assert.equal(m.fonte, TASHA);
    for (const k of ['nome', 'en', 'escola', 'tempo', 'alcance', 'comp', 'duracao', 'resumo']) assert.ok(m[k], `${m.id}: ${k}`);
    assert.equal(Boolean(m.conc), m.duracao.startsWith('Concentração'), m.id);
  }
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => TCE.filter((m) => m.nivel === n).length), [5, 1, 2, 5, 3, 1, 2, 1, 0, 1]);
  ligarLivro(TASHA, false);
  assert.equal(filtrarFontes(TCE).length, 0);
});

test('quantas magias novas cada classe ganha', () => {
  const contagem = Object.fromEntries(['artifice', 'bardo', 'clerigo', 'druida', 'paladino', 'patrulheiro', 'feiticeiro', 'bruxo', 'mago'].map((c) => [c, por(c)]));
  assert.deepEqual(contagem, { artifice: 7, bardo: 2, clerigo: 2, druida: 3, paladino: 2, patrulheiro: 3, feiticeiro: 11, bruxo: 15, mago: 19 });
});

test('ataques prontos e efeitos das magias novas', () => {
  assert.deepEqual(ataqueDeMagia('tce-mind-sliver').porNivel, { 1: '1d6', 5: '2d6', 11: '3d6', 17: '4d6' });
  assert.equal(ataqueDeMagia('tce-blade-of-disaster').dano, '4d12');
  assert.equal(EFEITOS_MAGIA['tce-otherworldly-guise'].ca, 2);
  for (const id of Object.keys(EFEITOS_MAGIA)) if (id.startsWith('tce-')) assert.ok(magiaPorId.has(id), id);
});

test('toda criatura tem magia ou classe válida e formas que calculam', () => {
  for (const cr of CRIATURAS_FORMULA) {
    if (cr.magia) assert.equal(magiaPorId.get(cr.magia)?.nivel, cr.circulo, cr.id);
    else assert.ok(cr.classe && cr.quem, cr.id);
    for (const id of cr.formas ? formasDe(cr).map(([x]) => x) : [cr.id]) {
      const c = criaturaPorId(id);
      assert.ok(c.ca >= 11 && c.pv > 1 && c.desloc, id);
      assert.ok(c.acoes.some((a) => a.dano), `${id} tem o que rolar`);
      for (const a of c.acoes) {
        assert.ok(a.d && !/undefined|NaN|null/.test(a.d), `${id}: ${a.d}`);
        if (a.dano) assert.ok(rolarExpressao(a.dano).total > 0, `${id}: ${a.dano}`);
      }
    }
  }
  assert.equal(CRIATURAS_FORMULA.filter((c) => c.magia).length, TCE.filter((m) => m.en.startsWith('Summon')).length);
});

test('espírito cresce com o círculo do espaço', () => {
  // Mago 9: proficiência +4, INT +3, ataque mágico +7.
  const terra = criaturaPorId('tce-bestial:terra', 2);
  assert.deepEqual([terra.ca, terra.pv], [13, 30]);
  assert.deepEqual([terra.acoes[1].acerto, terra.acoes[1].dano], [7, '1d8+6']);
  assert.match(terra.acoes[0].d, /^1 ataque /);
  const ar = criaturaPorId('tce-bestial:ar', 4);
  assert.deepEqual([ar.ca, ar.pv, ar.acoes[1].dano], [15, 30, '1d8+8']);
  assert.match(ar.acoes[0].d, /^2 ataques /);
  assert.equal(criaturaPorId('tce-celestial:defensor', 5).ca, 18);
  assert.equal(criaturaPorId('tce-celestial:vingador', 5).ca, 16);
  assert.equal(criaturaPorId('tce-corruptor:yugoloth', 7).pv, 75);
  assert.equal(criaturaPorId('tce-feerico:alegre', 3).acoes.find((a) => a.dano).dano, '1d6+1d6+6');
  assert.equal(criaturaPorId('tce-bestial:terra', 1).ca, 13, 'nunca abaixo do círculo da magia');
});

test('companheiros de classe seguem o nível e a proficiência', () => {
  com('artifice', 9, 'meia-cima');
  const d = criaturaPorId('tce-defensor-aco');
  assert.deepEqual([d.ca, d.pv, d.acoes[0].dano, d.acoes[0].acerto], [15, 50, '1d8+4', 7]);
  assert.equal(criaturaPorId('tce-homunculo').pv, 13);
  assert.equal(criaturaPorId('tce-canhao-mistico:balista').acoes[0].dano, '3d8');
  assert.equal(criaturaPorId('tce-canhao-mistico:protetor').acoes[0].dano, '1d8+3');
  com('artifice', 15, 'meia-cima');
  assert.equal(criaturaPorId('tce-defensor-aco').ca, 17);
  com('artifice', 8, 'meia-cima');
  assert.equal(criaturaPorId('tce-canhao-mistico:balista').acoes[0].dano, '2d8');
  com('patrulheiro', 5, 'meia', 'sab');
  const ceu = criaturaPorId('tce-fera-primitiva:ceu');
  assert.deepEqual([ceu.nome, ceu.ca, ceu.pv, ceu.acoes[0].dano], ['Fera do Céu', 16, 24, '1d4+6']);
  assert.equal(criaturaPorId('tce-fera-primitiva:terra').pv, 30);
});

test('ao subir de nível os números mudam e o que o jogador fez fica', () => {
  com('artifice', 3, 'meia-cima');
  const cp = companheiro('tce-defensor-aco');
  assert.deepEqual([cp.pv, cp.pvMax, cp.acoes.length], [20, 20, 1]);
  cp.pvMax += 5; cp.pv = 12; // Auxílio e um ferimento
  cp.acoes.push({ n: 'Meu ataque', acerto: 1, dano: '1d4', tipo: '' });
  assert.equal(atualizarEscala(cp), false, 'nada muda sem a conta mudar');
  ficha.classes[0].nivel = 5;
  assert.equal(atualizarEscala(cp), true);
  assert.deepEqual([cp.pv, cp.pvMax], [12, 35]);
  assert.equal(cp.acoes[0].dano, '1d8+3');
  assert.equal(cp.acoes[1].n, 'Meu ataque');
});

test('trocar a forma troca ataques, atributos e deslocamento', () => {
  const cp = companheiro('tce-bestial:terra', 2);
  cp.criatura = 'tce-bestial:ar';
  atualizarEscala(cp);
  assert.deepEqual([cp.pv, cp.pvMax, cp.desloc], [20, 20, '9 m, voo 18 m']);
  assert.equal(comFormula('tce-bestial:ar').id, 'tce-bestial');
  assert.equal(comFormula('wolf'), undefined);
  assert.equal(criaturaPorId('wolf').en, 'Wolf');
});

test('fórmulas: círculo, degraus e modificador negativo', () => {
  const ctx = { nivel: 9, prof: 4, mod: () => -1, circulo: 4, acima: 2, semMinimo: true };
  assert.equal(calcularUsos('40+10acima', ctx), 60);
  assert.equal(calcularUsos('1+int+nivel', ctx), 9);
  assert.equal(danoDaFormula('2d8;9:3d8', ctx), '3d8');
  assert.equal(danoDaFormula('1d8+int', ctx), '1d8-1');
});
