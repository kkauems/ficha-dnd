// Testes da ficha completa das criaturas (js/mestre/ficha-criatura.js) e dos dados gerados em data/monstros-fichas.json.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.sessionStorage ??= globalThis.localStorage;
const { M } = await import('../js/mestre/estado.js');
const { htmlCriatura, htmlResumo, linhaTipo, fichaDe, carregarFichas } = await import('../js/mestre/ficha-criatura.js');
const { magiaPorId } = await import('../js/nucleo/catalogo.js');
const ler = (nome) => JSON.parse(readFileSync(new URL(`../data/${nome}.json`, import.meta.url)));
const fichas = ler('monstros-fichas');
const monstros = ler('monstros');

test('toda criatura da lista tem ficha, com os mesmos números', () => {
  assert.equal(Object.keys(fichas).length, monstros.length);
  for (const m of monstros) {
    const x = fichas[m.id];
    assert.ok(x, m.id);
    assert.deepEqual([x.nome, x.ca, x.pv, x.nd, x.tamanho], [m.nome, m.ca, m.pv, m.nd, m.tam], m.id);
    assert.equal(Math.floor((x.atr.des - 10) / 2), m.des, m.id);
  }
});

test('os textos estão em português, sem marcas do gerador', () => {
  for (const x of Object.values(fichas)) {
    const textos = [...x.tracos, ...x.acoes, ...x.reacoes, ...x.lendarias].flatMap((a) => [a.n, a.d]).concat(x.sentidos, x.idiomas, x.caDesc, x.resistencias, x.imunidades);
    for (const t of textos) {
      assert.ok(!/[<>{}|~¶]|undefined|None/.test(t), `${x.id}: ${t}`);
      assert.ok(!/\b(the|and|with|target|creature|hit|damage|feet|speak)\b/i.test(t), `${x.id}: ${t}`);
    }
  }
});

test('as magias das criaturas existem no catálogo', () => {
  for (const x of Object.values(fichas)) {
    if (!x.conj) continue;
    const ids = [...x.conj.aVontade, ...x.conj.porDia.flatMap((d) => d.m), ...x.conj.espacos.flatMap(([, m]) => m)];
    assert.ok(ids.length, x.id);
    for (const id of ids) assert.ok(magiaPorId.has(id), `${x.id}: ${id}`);
    for (const [qtd, m] of x.conj.espacos) assert.ok(qtd > 0 || !m.length, x.id);
  }
});

test('tipo, tamanho e tendência na ordem e no gênero do português', () => {
  assert.equal(linhaTipo(fichas.goblin), 'Humanoide Pequeno (goblinoide), neutro e mau');
  assert.equal(linhaTipo(fichas.aboleth), 'Aberração Grande, leal e má');
  assert.equal(linhaTipo(fichas['swarm-of-rats']), 'Enxame Médio de bestas Miúdas, sem tendência');
  assert.equal(linhaTipo({ tipo: '', tamanho: '', tendencia: '' }), '');
});

test('nomes masculinos e femininos concordam no texto', () => {
  assert.match(fichas.harpy.acoes.map((a) => a.d).join(' '), /se a harpia ficar incapacitada/i);
  assert.match(fichas['minotaur'].tracos.map((a) => a.d).join(' '), /o minotauro/i);
});

test('htmlCriatura: ataque sem repetir números, magias viram botões só quando pedido', () => {
  const html = htmlCriatura(fichas.goblin);
  assert.match(html, /Fuga Ágil/);
  assert.equal(html.match(/\+4 para acertar/g).length, 2); // cimitarra e arco curto
  const mago = htmlCriatura(fichas.mage);
  assert.ok(!mago.includes('data-m='));
  assert.match(mago, /Bola de Fogo/);
  assert.match(htmlCriatura(fichas.mage, { abrirMagia: true }), /data-m="ver-magia" data-id="fireball"/);
  assert.ok(!htmlCriatura(fichas.goblin, { semNumeros: true }).includes('Desafio'));
});

test('htmlCriatura escapa o que veio de fora', () => {
  const x = structuredClone(fichas.goblin);
  x.tracos[0].d = '<img src=x onerror=alert(1)>';
  x.idiomas = '<b>oi</b>';
  assert.ok(!/<img|<b>oi/.test(htmlCriatura(x) + htmlResumo(x)));
});

test('as fichas chegam uma vez e fichaDe acha pelo id', async () => {
  M.fichas = null;
  assert.equal(fichaDe({ id: 'goblin' }), null);
  assert.equal(await carregarFichas(), true);
  assert.equal(await carregarFichas(), false);
  assert.equal(fichaDe({ id: 'goblin' }).nome, 'Goblin');
  assert.equal(fichaDe({ id: 'nao-existe' }), null);
  assert.equal(fichaDe(null), null);
});
