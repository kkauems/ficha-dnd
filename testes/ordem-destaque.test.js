// Testes de subirDestaque (js/ui/ordem.js): os cartões da Mesa com algo ativo sobem sozinhos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { subirDestaque } from '../js/ui/ordem.js';

const PV = 'Pontos de vida';
const NUM = 'Números da mesa';
const ATQ = 'Ataques';
const CONC = 'Concentração';
const EF = 'Efeitos ativos';

test('logo abaixo de Números da mesa quando a página começa por PV e números', () => {
  const original = [PV, NUM, ATQ, CONC, EF, 'Descanso'];
  assert.deepEqual(subirDestaque(original, [EF], original), [PV, NUM, EF, ATQ, CONC, 'Descanso']);
  assert.deepEqual(subirDestaque(original, [CONC, EF], original), [PV, NUM, CONC, EF, ATQ, 'Descanso']);
  assert.deepEqual(subirDestaque([NUM, PV, ATQ, EF, CONC], [CONC, EF], original), [NUM, PV, EF, CONC, ATQ]);
});

test('no topo quando a pessoa começa a página por outro cartão', () => {
  const original = [PV, NUM, ATQ, CONC, EF];
  assert.deepEqual(subirDestaque([ATQ, PV, NUM, CONC, EF], [CONC, EF], original), [CONC, EF, ATQ, PV, NUM]);
  assert.deepEqual(subirDestaque([PV, ATQ, NUM, EF, CONC], [EF], original), [EF, PV, ATQ, NUM, CONC]);
});

test('o que o app põe antes dos PV (sessão, Forma Selvagem) não conta como outro começo', () => {
  const original = ['Sessão', 'Forma Selvagem', PV, NUM, ATQ, EF];
  assert.deepEqual(subirDestaque(original, [EF], original), ['Sessão', 'Forma Selvagem', PV, NUM, EF, ATQ]);
});

test('quem a pessoa já pôs mais alto não desce', () => {
  const original = [PV, NUM, ATQ, CONC, EF];
  assert.deepEqual(subirDestaque([PV, CONC, NUM, ATQ, EF], [CONC, EF], original), [PV, CONC, NUM, EF, ATQ]);
});

test('sem nada ativo, a ordem fica como está', () => {
  const original = [PV, NUM, ATQ, EF];
  assert.deepEqual(subirDestaque([ATQ, EF, PV, NUM], [], original), [ATQ, EF, PV, NUM]);
});
