// Testes das funções de cálculo de js/regras.js (Livro do Jogador 2014 / SRD 5.1).
import './apoio/fetch-local.js'; // regras.js lê data/regras.json
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  modificador, bonusProficiencia, nivelTotal, comSinal,
  nivelConjurador, espacosPorNivel, espacosPacto, circuloMaximo, listaDaClasse,
  novaClasse, classePorId, fichaNova, ATRIBUTOS, PERICIAS,
  CLASSES, RACAS, RESISTENCIAS_CLASSE, CONDICOES, EXAUSTAO, FONTE_CRIAR,
} from '../js/regras.js';

/** Classe mínima para as funções de conjuração. */
const cl = (id, nivel, extra = {}) => ({ ...novaClasse(id), nivel, ...extra });

test('modificador de atributo: (valor - 10) / 2 para baixo', () => {
  const casos = [[1, -5], [3, -4], [8, -1], [9, -1], [10, 0], [11, 0], [12, 1], [15, 2], [20, 5], [30, 10]];
  for (const [valor, mod] of casos) assert.equal(modificador(valor), mod, `valor ${valor}`);
  assert.equal(modificador('14'), 2, 'aceita texto numérico');
  assert.equal(modificador('abc'), 0, 'valor inválido vira 0');
  assert.equal(modificador(undefined), 0);
});

test('bônus de proficiência por nível total', () => {
  const esperado = [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6];
  esperado.forEach((b, i) => assert.equal(bonusProficiencia(i + 1), b, `nível ${i + 1}`));
  assert.equal(bonusProficiencia(0), 2, 'abaixo de 1 conta como 1');
  assert.equal(bonusProficiencia(25), 6, 'acima de 20 conta como 20');
  assert.equal(bonusProficiencia('x'), 2);
});

test('nível total soma as classes e nunca fica abaixo de 1', () => {
  assert.equal(nivelTotal([cl('guerreiro', 5), cl('mago', 3)]), 8);
  assert.equal(nivelTotal([]), 1);
  assert.equal(nivelTotal([cl('mago', 0)]), 1);
  assert.equal(nivelTotal([cl('mago', 30)]), 20, 'cada classe vai no máximo a 20');
});

test('comSinal usa o sinal de menos tipográfico', () => {
  assert.equal(comSinal(3), '+3');
  assert.equal(comSinal(0), '+0');
  assert.equal(comSinal(-1), '−1');
});

test('nível de conjurador com uma classe só usa a tabela da própria classe', () => {
  assert.equal(nivelConjurador([cl('mago', 5)]), 5);
  assert.equal(nivelConjurador([cl('paladino', 1)]), 0, 'paladino 1 não conjura');
  assert.equal(nivelConjurador([cl('paladino', 2)]), 1);
  assert.equal(nivelConjurador([cl('patrulheiro', 5)]), 3);
  assert.equal(nivelConjurador([cl('artifice', 1)]), 1, 'artífice arredonda para cima');
  assert.equal(nivelConjurador([cl('guerreiro', 2, { conj: 'terco' })]), 0);
  assert.equal(nivelConjurador([cl('guerreiro', 3, { conj: 'terco' })]), 1);
  assert.equal(nivelConjurador([cl('ladino', 20, { conj: 'terco' })]), 7);
  assert.equal(nivelConjurador([cl('guerreiro', 10)]), 0, 'não conjurador');
  assert.equal(nivelConjurador([cl('bruxo', 5)]), 0, 'pacto não entra nos espaços compartilhados');
});

test('nível de conjurador em multiclasse (regra do Livro do Jogador)', () => {
  assert.equal(nivelConjurador([cl('paladino', 5), cl('feiticeiro', 3)]), 5, 'meia arredonda para baixo');
  assert.equal(nivelConjurador([cl('paladino', 3), cl('patrulheiro', 3)]), 2);
  assert.equal(nivelConjurador([cl('guerreiro', 7, { conj: 'terco' }), cl('mago', 4)]), 6);
  assert.equal(nivelConjurador([cl('artifice', 3), cl('mago', 1)]), 3, 'artífice arredonda para cima');
  assert.equal(nivelConjurador([cl('bruxo', 5), cl('mago', 5)]), 5, 'bruxo fica de fora');
  assert.equal(nivelConjurador([cl('mago', 15), cl('clerigo', 15)]), 20, 'máximo 20');
});

test('espaços de magia por nível de conjurador (tabela do multiclasse)', () => {
  const tabela = {
    0: [], 1: [2], 2: [3], 3: [4, 2], 4: [4, 3], 5: [4, 3, 2], 6: [4, 3, 3], 7: [4, 3, 3, 1],
    8: [4, 3, 3, 2], 9: [4, 3, 3, 3, 1], 10: [4, 3, 3, 3, 2], 11: [4, 3, 3, 3, 2, 1], 12: [4, 3, 3, 3, 2, 1],
    13: [4, 3, 3, 3, 2, 1, 1], 14: [4, 3, 3, 3, 2, 1, 1], 15: [4, 3, 3, 3, 2, 1, 1, 1], 16: [4, 3, 3, 3, 2, 1, 1, 1],
    17: [4, 3, 3, 3, 2, 1, 1, 1, 1], 18: [4, 3, 3, 3, 3, 1, 1, 1, 1], 19: [4, 3, 3, 3, 3, 2, 1, 1, 1],
    20: [4, 3, 3, 3, 3, 2, 2, 1, 1],
  };
  for (const [nivel, linha] of Object.entries(tabela)) {
    const nove = Array.from({ length: 9 }, (_, i) => linha[i] || 0);
    assert.deepEqual(espacosPorNivel(Number(nivel)), nove, `nível ${nivel}`);
  }
  assert.equal(espacosPorNivel(25).length, 9);
  assert.deepEqual(espacosPorNivel(25), espacosPorNivel(20), 'acima de 20 usa 20');
  assert.deepEqual(espacosPorNivel('x'), Array(9).fill(0));
});

test('espaços de pacto do bruxo', () => {
  const casos = {
    0: [0, 0], 1: [1, 1], 2: [2, 1], 3: [2, 2], 4: [2, 2], 5: [2, 3], 7: [2, 4], 9: [2, 5],
    10: [2, 5], 11: [3, 5], 16: [3, 5], 17: [4, 5], 20: [4, 5],
  };
  for (const [n, [total, circulo]] of Object.entries(casos)) {
    assert.deepEqual(espacosPacto(Number(n)), { total, circulo }, `bruxo ${n}`);
  }
});

test('maior círculo de magia por tipo de conjurador', () => {
  const casos = [
    ['completa', [[1, 1], [2, 1], [3, 2], [5, 3], [9, 5], [17, 9], [20, 9]]],
    ['meia', [[1, 0], [2, 1], [4, 1], [5, 2], [9, 3], [13, 4], [17, 5], [20, 5]]],
    ['meia-cima', [[1, 1], [5, 2], [9, 3], [17, 5], [20, 5]]],
    ['terco', [[2, 0], [3, 1], [7, 2], [13, 3], [19, 4]]],
    ['pacto', [[1, 1], [5, 3], [9, 5], [10, 5], [11, 6], [13, 7], [15, 8], [17, 9]]],
    ['nenhuma', [[20, 0]]],
  ];
  for (const [conj, pares] of casos) {
    for (const [nivel, circ] of pares) assert.equal(circuloMaximo({ conj, nivel }), circ, `${conj} ${nivel}`);
  }
});

test('lista de magias da classe', () => {
  assert.equal(listaDaClasse(cl('clerigo', 1)), 'clerigo');
  assert.equal(listaDaClasse(cl('ladino', 3, { conj: 'terco' })), 'mago', 'Trapaceiro Arcano usa a lista de mago');
  assert.equal(listaDaClasse(cl('artifice', 1)), 'artifice', 'lista do Caldeirão de Tasha');
  assert.equal(listaDaClasse(cl('outra', 1)), null);
  assert.equal(listaDaClasse(null), null);
});

test('novaClasse copia dado de vida e conjuração do preset', () => {
  const m = novaClasse('mago');
  assert.equal(m.dv, 'd6');
  assert.equal(m.conj, 'completa');
  assert.equal(m.atrConj, 'int');
  assert.equal(m.nivel, 1);
  assert.equal(m.dvUsados, 0);
  const vazia = novaClasse();
  assert.equal(vazia.classe, '');
  assert.equal(vazia.dv, classePorId('outra').dv);
  assert.notEqual(novaClasse('mago').uid, m.uid, 'uid novo a cada chamada');
});

test('fichaNova tem todos os atributos, perícias e 9 círculos', () => {
  const f = fichaNova();
  assert.deepEqual(Object.keys(f.atr), ATRIBUTOS.map((a) => a.id));
  assert.ok(Object.values(f.atr).every((v) => v === 10));
  assert.deepEqual(Object.keys(f.pericias), PERICIAS.map((p) => p.id));
  assert.equal(f.magia.espacos.length, 9);
  assert.equal(f.classes.length, 1);
  assert.notEqual(fichaNova().magia.espacos, f.magia.espacos, 'cada ficha tem objetos próprios');
});

test('tabelas de data/regras.json chegam inteiras', () => {
  assert.equal(CLASSES.length, 14);
  assert.ok(CLASSES.every((c) => !('resist' in c)), 'resist sai das classes');
  assert.deepEqual(RESISTENCIAS_CLASSE.mago, ['int', 'sab']);
  assert.equal(RESISTENCIAS_CLASSE.outra, undefined);
  assert.equal(Object.keys(RESISTENCIAS_CLASSE).length, 13);
  assert.equal(RACAS.filter((r) => !['Guia de Volo', 'Monstros do Multiverso', 'Guia do Aventureiro Astral'].includes(r.fonte)).length, 16);
  assert.deepEqual(RACAS.find((r) => r.id === 'meio-elfo').bonus, { car: 2 });
  assert.equal(CONDICOES.length, 14);
  assert.equal(EXAUSTAO.length, 7);
  assert.deepEqual(FONTE_CRIAR.at(-1), { circulo: 5, custo: 7, nivelMin: 9 });
  assert.deepEqual(espacosPorNivel(20), [4, 3, 3, 3, 3, 2, 2, 1, 1]);
  assert.deepEqual(espacosPorNivel(0), [0, 0, 0, 0, 0, 0, 0, 0, 0]);
});
