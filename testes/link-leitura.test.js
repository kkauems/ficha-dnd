// Link de leitura (js/nuvem/sincronia.js e firestore.rules): o que vai para a nuvem e quem pode ler.
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { normalizar } = await import('../js/armazenamento.js');
const { fichaPublica } = await import('../js/nuvem/sincronia.js');

test('a ficha publicada vai sem id, foto e diário, e a original não muda', () => {
  const f = normalizar({ nome: 'Lia', atr: { for: 15 } });
  f.historia.foto = 'data:image/png;base64,AAAA';
  const p = JSON.parse(fichaPublica(f));
  assert.equal(p.nome, 'Lia');
  assert.equal(p.id, undefined);
  assert.equal(p.diario, undefined);
  assert.equal(p.historia.foto, '');
  assert.equal(f.historia.foto, 'data:image/png;base64,AAAA');
  assert.ok(f.diario);
  assert.equal(normalizar(p).atr.for, 15);
});

test('as regras abrem só a leitura direta da ficha compartilhada, nunca a lista', () => {
  const regras = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  assert.deepEqual(regras.match(/allow [^:]+: if true/g), ['allow get: if true']);
});
