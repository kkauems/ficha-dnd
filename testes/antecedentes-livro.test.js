// Dados dos antecedentes do Livro do Jogador em data/guia-criacao.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dados = JSON.parse(readFileSync(new URL('../data/guia-criacao.json', import.meta.url), 'utf8'));
const ants = dados.filter((d) => d.tipo === 'antecedente');

test('13 antecedentes, cada um com característica, equipamento e ouro', () => {
  assert.equal(ants.length, 13);
  for (const a of ants) {
    assert.equal(a.caracteristica?.length, 2, a.nome);
    assert.ok(a.caracteristica[1].length > 20, a.nome);
    assert.ok(a.equip.length >= 2 && a.po > 0, a.nome);
    for (const [nome, qtd] of a.equip) assert.ok(nome && qtd > 0, a.nome);
    assert.equal(typeof a.idiomas, 'number', a.nome);
  }
});

test('antecedentes que dão idiomas', () => {
  assert.equal(ants.find((a) => a.nome === 'Sábio').idiomas, 2);
  assert.equal(ants.find((a) => a.nome === 'Soldado').idiomas, 0);
});
