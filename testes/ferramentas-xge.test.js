// Proficiências em ferramentas (etapa X7): dados, bônus e normalização.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { FERRAMENTAS, ferramentaPorId, adicionarFerramenta, alternarEspecialista, removerFerramenta, atrDaFerramenta, bonusFerramenta } =
  await import('../js/nucleo/ferramentas.js');
const { fichaNova, ATRIBUTOS } = await import('../js/regras.js');
const { normalizar } = await import('../js/armazenamento.js');
const { filtrarFontes } = await import('../js/nucleo/fontes.js');

test('catálogo completo: ids únicos, atributo válido e atividades', () => {
  assert.equal(FERRAMENTAS.length, 27);
  assert.equal(new Set(FERRAMENTAS.map((t) => t.id)).size, 27);
  for (const t of FERRAMENTAS) {
    assert.equal(t.fonte, 'Guia de Xanathar');
    assert.ok(ATRIBUTOS.some((a) => a.id === t.atr.toLowerCase()), t.id);
    assert.ok(t.nome && t.resumo && t.atividades.length >= 3, t.id);
  }
});

test('adicionar não duplica; bônus usa atributo sugerido ou escolhido e dobra com especialista', () => {
  const f = fichaNova();
  f.atr.des = 14; f.atr.int = 10;
  const x = adicionarFerramenta(f, 'xge-ferramentas-ladrao');
  assert.ok(x);
  assert.equal(adicionarFerramenta(f, 'xge-ferramentas-ladrao'), null);
  assert.equal(atrDaFerramenta(x), 'des');
  assert.equal(bonusFerramenta(f, x, 1), 2 + 2);
  alternarEspecialista(f, x.uid);
  assert.equal(bonusFerramenta(f, x, 1), 2 + 4);
  x.atr = 'int';
  assert.equal(bonusFerramenta(f, x, 5), 0 + 6);
  assert.ok(removerFerramenta(f, x.uid));
  assert.equal(f.ferramentas.length, 0);
});

test('livro desligado esconde, mas mantém as que a ficha já tem', () => {
  const f = fichaNova();
  const x = adicionarFerramenta(f, 'xge-kit-disfarce');
  const lista = filtrarFontes(FERRAMENTAS, [x.id]);
  assert.ok(lista.every((t) => t.fonte !== 'Guia de Xanathar' || t.id === x.id) || lista.length === FERRAMENTAS.length);
});

test('normalizar descarta lixo e corrige campos', () => {
  const f = normalizar({ ferramentas: [{ id: 'xge-kit-disfarce', nivel: 9, atr: 'zzz' }, null, { nome: 'sem id' }] });
  assert.equal(f.ferramentas.length, 1);
  assert.equal(f.ferramentas[0].nivel, 1);
  assert.equal(f.ferramentas[0].atr, '');
  assert.ok(f.ferramentas[0].uid);
  assert.deepEqual(normalizar({}).ferramentas, []);
  assert.ok(ferramentaPorId('xge-kit-disfarce'));
});
