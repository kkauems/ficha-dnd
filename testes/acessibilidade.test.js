// Testes da acessibilidade: paleta para daltônicos (contraste e distância entre os estados), letra maior e estados em palavras.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { nivelPV, palavraPV, sinal, sinalPV } from '../js/nucleo/sinais.js';

const ler = (caminho) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');
const base = ler('css/base.css');
const css = ler('css/acessibilidade.css');

/** Variáveis de cor (#rrggbb) do primeiro bloco com o seletor exato. */
function cores(texto, seletor) {
  const inicio = texto.indexOf(`${seletor} {`);
  assert.ok(inicio >= 0, `bloco ${seletor}`);
  const bloco = texto.slice(inicio, texto.indexOf('}', inicio));
  return Object.fromEntries([...bloco.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]));
}

// ---- contas de cor: contraste (WCAG) e simulação de daltonismo (Machado, Oliveira e Fernandes, 2009, severidade total) ----
const linear = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const brilho = (hex) => { const [r, g, b] = linear(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [brilho(a), brilho(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const VISOES = {
  comum: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
function oklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** Diferença percebida entre duas cores (OKLab × 100) para quem tem aquela visão. */
function distancia(a, b, visao) {
  const ver = (hex) => { const c = linear(hex); return oklab(VISOES[visao].map((l) => Math.min(1, Math.max(0, l[0] * c[0] + l[1] * c[1] + l[2] * c[2])))); };
  const [x, y] = [ver(a), ver(b)];
  return 100 * Math.hypot(...x.map((v, i) => v - y[i]));
}

const ESTADOS = ['perigo', 'sucesso', 'aviso', 'info'];
for (const [tema, blocoBase, blocoSinais] of [['escuro', ':root', ':root[data-sinais]'], ['claro', ':root[data-tema="claro"]', ':root[data-sinais][data-tema="claro"]']]) {
  test(`cores para daltônicos no tema ${tema}: legíveis e distintas em toda visão`, () => {
    const fundos = cores(base, blocoBase);
    const nova = cores(css, blocoSinais);
    for (const nome of [...ESTADOS, 'suave']) {
      for (const fundo of ['fundo', 'cartao', 'cartao-2']) {
        const c = contraste(nova[nome], fundos[fundo]);
        assert.ok(c >= 4.5, `${nome} sobre ${fundo}: contraste ${c.toFixed(2)}`);
      }
    }
    for (const visao of Object.keys(VISOES)) {
      ESTADOS.forEach((a, i) => ESTADOS.slice(i + 1).forEach((b) => {
        const d = distancia(nova[a], nova[b], visao);
        assert.ok(d >= 12, `${a} e ${b} com ${visao}: distância ${d.toFixed(1)}`);
      }));
    }
  });
}

test('letra maior: o tamanho comum não muda e todo texto da tela usa os tokens', () => {
  assert.match(base, /--letra:\s*1;/);
  assert.match(base, /--letra-numero:\s*1;/);
  assert.match(base, /--t-corpo:\s*calc\(17px \* var\(--letra\)\)/);
  // pdf.css e as peças .pd- são a folha impressa, que não segue a letra da tela.
  const soltos = readdirSync(new URL('../css/', import.meta.url)).filter((f) => f.endsWith('.css') && !['pdf.css', 'acessibilidade.css'].includes(f))
    .flatMap((f) => ler(`css/${f}`).split('\n').map((linha, i) => [linha, `${f}:${i + 1}`]))
    .filter(([linha]) => !linha.trim().startsWith('.pd-') && /font-size:\s*[\d.]+(px|rem)|font:[^;]*\s[\d.]+(px|rem)/.test(linha))
    .map(([linha, onde]) => `${onde} ${linha.trim().slice(0, 80)}`);
  assert.deepEqual(soltos, [], 'tamanho de letra em px: use um token --t-* de css/base.css, ou calc(Npx * var(--letra))');
});

test('PV em palavras: metade, um quarto e zero', () => {
  assert.equal(nivelPV(30, 40), '');
  assert.equal(nivelPV(20, 40), 'baixo');
  assert.equal(nivelPV(10, 40), 'critico');
  assert.equal(nivelPV(0, 40), 'caido');
  assert.equal(nivelPV('3', '7'), 'baixo', 'aceita o texto dos campos');
  assert.equal(nivelPV(5, 0), '', 'sem máximo não há estado');
  assert.equal(nivelPV('', ''), '');
  assert.equal(palavraPV(20, 40), 'PV baixo');
  assert.equal(palavraPV(40, 40), '');
  assert.equal(sinalPV(40, 40), '', 'sem estado, nada na tela');
  assert.equal(sinal('<b>', 'x'), '<span class="sinal x">&lt;b&gt;</span>');
});

test('a paleta e os sinais só valem com a opção ligada', () => {
  const parte = css.slice(css.indexOf('3. cores e sinais'));
  const seletores = parte.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}]+(?=\{)/g).map((s) => s.trim());
  for (const s of seletores) assert.ok(s.includes('[data-sinais]'), `regra sem [data-sinais]: ${s}`);
});

test('todo estilo da página está no service worker', () => {
  const sw = ler('sw.js');
  for (const [, arquivo] of ler('index.html').matchAll(/href="(css\/[^"]+)"/g)) assert.ok(sw.includes(`./${arquivo}`), arquivo);
});
