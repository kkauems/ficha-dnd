// Recolher um cartão depende de uma regra de CSS: sem ela, tocar no título só muda o espaço.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('cartão recolhido esconde o conteúdo e o título tem a seta', () => {
  const pasta = new URL('../css/', import.meta.url);
  const css = readdirSync(pasta).map((f) => readFileSync(new URL(f, pasta), 'utf8')).join('\n');
  assert.match(css, /section\.recolhivel\.recolhido > :not\(h2\) \{ display: none !important; \}/);
  assert.match(css, /section\.recolhivel > h2::after \{\s*content: ""/);
});
