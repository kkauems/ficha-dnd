// Conteúdo do Livro do Jogador que aparece sozinho na ficha precisa ter texto, em português e em inglês.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url), 'utf8'));
const en = ler('idioma/en-conteudo');

test('magias do Livro do Jogador têm componentes, resumo e tradução', () => {
  for (const m of ler('livro')) {
    assert.ok(m.comp && m.resumo, m.id);
    assert.ok(en[m.resumo], `sem inglês: ${m.id}`);
  }
});

test('toda característica de classe, subclasse e raça tem resumo', () => {
  const hab = ler('habilidades');
  const tem = (n) => hab[n] || hab[n.replace(/\s*\(.*\)\s*$/, '')] || /^(Canalizar Divindade:|Característica d|Proficiência)/.test(n);
  const nomes = [
    ...Object.values(ler('caracteristicas')).flat().map(([, n]) => n),
    ...Object.values(ler('subclasses').classes).flat().flatMap((s) => s.caracteristicas.map(([, n]) => n)),
    ...ler('regras').racas.flatMap((r) => r.tracos),
  ];
  assert.deepEqual(nomes.filter((n) => !tem(n)), []);
});

test('equipamento de aventura tem resumo e tradução', () => {
  for (const e of ler('equipamento').filter((x) => x.cat === 'aventura')) assert.ok(en[e.resumo], e.id);
});

test('item antigo, sem o resumo na descrição, mostra o do catálogo', async () => {
  const { descricaoItem } = await import('../js/abas/descricao-item.js');
  assert.match(descricaoItem({ nome: 'Tocha', descricao: '1 pc' }), /^Luz plena.*\n1 pc$/);
  assert.equal(descricaoItem({ nome: 'Coisa minha', descricao: 'x' }), 'x');
});
