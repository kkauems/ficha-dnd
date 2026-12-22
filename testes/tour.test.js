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
