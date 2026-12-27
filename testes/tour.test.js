import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = (c) => readFileSync(new URL(`../${c}`, import.meta.url), 'utf8');

test('todo texto do tour tem tradução', () => {
  const codigo = ler('js/ui/tour.js');
  const en = JSON.parse(ler('data/idioma/en-interface.json'));
  const textos = [
    ...[...codigo.matchAll(/titulo: '([^']+)'/g)].map((m) => m[1]),
    ...[...codigo.matchAll(/<(?:p class="dica"|h2|li|button[^>]*|span)>([^<$]+)</g)].map((m) => m[1].trim()),
    ...[...codigo.matchAll(/^\s+(?:\? |: )?'([A-ZÀ-Ú][^']+ [^']+)'[,)]?/gm)].map((m) => m[1]),
  ];
  assert.ok(textos.length > 25, `achou só ${textos.length}`);
  assert.deepEqual(textos.filter((t) => !en[t]), []);
});

const { ehPrimeiraVisita } = await import('../js/ui/tour.js');
const branca = { nome: '', racaId: '', classes: [{ classe: '' }] };
const base = { visto: false, hash: false, fichas: [branca], mestre: false };

test('boas-vindas só para quem chega sem nada no aparelho', () => {
  assert.equal(ehPrimeiraVisita(base), true);
  assert.equal(ehPrimeiraVisita({ ...base, fichas: [] }), true);
});

test('quem já viu, chegou por outro link, é mestre ou tem ficha não recebe', () => {
  assert.equal(ehPrimeiraVisita({ ...base, visto: true }), false);
  assert.equal(ehPrimeiraVisita({ ...base, hash: true }), false);
  assert.equal(ehPrimeiraVisita({ ...base, mestre: true }), false);
  assert.equal(ehPrimeiraVisita({ ...base, fichas: [branca, { ...branca, nome: 'Lia' }] }), false);
});
