// "Última ação": o que vai para os jogadores (js/sessao/feito.js e publico.js).
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { lerFeito, htmlFeito, GUARDADAS_FEITO } = await import('../js/sessao/feito.js');
const { montarPublico, lerPublico } = await import('../js/sessao/publico.js');

const e = (r, p = true) => ({ q: 'Lia', o: 'Espada', a: 'Goblin', r, em: 1, p });

test('os jogadores recebem só o que não envolve criatura escondida', () => {
  const combate = { vez: null, rodada: 1, lista: [] };
  const pub = montarPublico({ nome: 'x', combate, ordem: [], participantes: [], contaDoCartao: () => '', opcoes: {}, feito: [e('Errou'), e('Dano: 5', false)] });
  assert.deepEqual(lerPublico(JSON.stringify(pub)).feito.map((x) => x.r), ['Errou']);
  assert.ok(!JSON.stringify(pub).includes('Dano: 5'));
});

test('guarda as últimas, mostra a mais nova e esconde as anteriores', () => {
  const muitas = Array.from({ length: 30 }, (_, i) => e(`Dano: ${i}`));
  assert.equal(lerFeito(muitas).length, GUARDADAS_FEITO);
  assert.deepEqual(lerFeito([null, { q: 'x' }, 'y']), []);
  const so = htmlFeito(lerFeito(muitas), false, '');
  assert.ok(so.includes('Dano: 29') && !so.includes('Dano: 28'));
  assert.ok(htmlFeito(lerFeito(muitas), true, '').includes('Dano: 28'));
  assert.equal(htmlFeito([], false, ''), '');
  assert.ok(htmlFeito([e('<img>')], false, '').includes('&lt;img&gt;'));
});
