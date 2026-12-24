// Dados dos antecedentes do Livro do Jogador em data/guia-criacao.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dados = JSON.parse(readFileSync(new URL('../data/guia-criacao.json', import.meta.url), 'utf8'));
const ants = dados.filter((d) => d.tipo === 'antecedente' && !d.fonte); // os de outros livros têm teste próprio

test('antecedentes do livro, cada um com característica, equipamento e ouro', () => {
  assert.ok(ants.length >= 13);
  for (const a of ants) {
    assert.equal(a.caracteristica?.length, 2, a.nome);
    assert.ok(a.caracteristica[1].length > 20, a.nome);
    assert.ok(a.equip.length >= 2 && (a.po > 0 || a.fonte), a.nome); // o Atormentado (Van Richten) começa só com 1 pp
    for (const [nome, qtd] of a.equip) assert.ok(nome && qtd > 0, a.nome);
    assert.equal(typeof a.idiomas, 'number', a.nome);
  }
});

test('antecedentes que dão idiomas', () => {
  assert.equal(ants.find((a) => a.nome === 'Sábio').idiomas, 2);
  assert.equal(ants.find((a) => a.nome === 'Soldado').idiomas, 0);
});

test('variantes Espião, Cavaleiro e Pirata herdam perícias e têm característica própria', () => {
  const par = { Espião: 'Criminoso', Cavaleiro: 'Nobre', Pirata: 'Marinheiro' };
  assert.equal(ants.filter((a) => !a.fonte).length, 16);
  for (const [v, base] of Object.entries(par)) {
    const a = ants.find((x) => x.nome === v);
    const b = ants.find((x) => x.nome === base);
    assert.ok(a, v);
    assert.deepEqual(a.pericias, b.pericias, v);
    assert.equal(a.variante, base);
    assert.equal(a.caracteristica.length, 2);
  }
  assert.notEqual(ants.find((x) => x.nome === 'Pirata').caracteristica[0], 'Passagem de Navio');
  assert.equal(ants.find((x) => x.nome === 'Espião').caracteristica[0], 'Contato Criminoso');
});
