// Testes da versão guardada no aparelho: as listas geradas por ferramentas/versao.js e o service worker (sw.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { gerar, modulosDoInicio, dadosDoInicio } from '../ferramentas/versao.js';

const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('sw.js e js/antecipar.js estão em dia (se falhar: node ferramentas/versao.js)', () => {
  for (const [f, texto] of Object.entries(gerar())) assert.ok(texto === ler(f), `${f} desatualizado: rode node ferramentas/versao.js`);
});

test('antecipar.js: pede tudo na primeira visita e nada com o app já guardado', () => {
  const pedidos = (controller) => {
    const links = [];
    const document = { createElement: () => ({}), createDocumentFragment: () => ({ append: (x) => links.push(x) }), head: { append: () => {} } };
    vm.runInNewContext(ler('js/antecipar.js'), { document, navigator: { serviceWorker: { controller } } });
    return links.map((l) => l.href).sort();
  };
  assert.deepEqual(pedidos(null), [...modulosDoInicio(), ...dadosDoInicio()].sort());
  assert.deepEqual(pedidos({}), []);
});

test('o início inclui os módulos e dados que o app espera, sem os que só carregam sob demanda', () => {
  const modulos = modulosDoInicio();
  for (const f of ['js/app.js', 'js/regras.js', 'js/ui/tela.js', 'js/dados/carregar.js']) assert.ok(modulos.includes(f), f);
  for (const f of ['js/vendor/firebase.js', 'js/importar/pdf.js']) assert.ok(!modulos.includes(f), f);
  const dados = dadosDoInicio(modulos);
  for (const f of ['data/regras.json', 'data/magias.json', 'data/talentos.json']) assert.ok(dados.includes(f), f);
  for (const f of ['data/monstros-fichas.json', 'data/descricoes-pt.json']) assert.ok(!dados.includes(f), f);
  for (const f of [...modulos, ...dados]) assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
});

const BASE = 'https://exemplo.test/ficha/';
const marca = (t) => createHash('sha256').update(t).digest('hex').slice(0, 10);

/** Um servidor e um aparelho de mentira: `site` é o que está publicado, `velho` o que o servidor ainda entrega. */
function aparelho() {
  const guardado = new Map();
  const chave = (x) => new URL(typeof x === 'string' ? x : x.url, BASE).href;
  const caches = {
    keys: async () => [...guardado.keys()],
    delete: async (n) => guardado.delete(n),
    open: async (n) => {
      if (!guardado.has(n)) guardado.set(n, new Map());
      const m = guardado.get(n);
      return { match: async (x) => m.get(chave(x))?.clone(), put: async (x, r) => { m.set(chave(x), r.clone()); } };
    },
    match: async (x) => { for (const m of guardado.values()) if (m.has(chave(x))) return m.get(chave(x)).clone(); },
  };
  return { guardado, caches, site: {}, velho: {}, pedidos: [], semRede: false };
}

/** Roda o sw.js com a lista trocada pelos arquivos do site. */
function publicar(ap, arquivos, sobDemanda = {}) {
  ap.site = { ...arquivos, ...sobDemanda };
  const lista = (o) => Object.entries(o).map(([f, t]) => `'${f}': '${marca(t)}',`).join('\n');
  const codigo = ler('sw.js')
    .replace(/(const ARQUIVOS = \{\n)[\s\S]*?(\}; \/\/ fim de ARQUIVOS)/, (_, a, b) => `${a}${lista(arquivos)}${b}`)
    .replace(/(const SOB_DEMANDA = \{\n)[\s\S]*?(\}; \/\/ fim de SOB_DEMANDA)/, (_, a, b) => `${a}${lista(sobDemanda)}${b}`);
  const sw = { ouvintes: {}, assumiu: false };
  const self = {
    addEventListener: (t, fn) => { sw.ouvintes[t] = fn; },
    skipWaiting: async () => { sw.assumiu = true; },
    clients: { claim: async () => {}, matchAll: async () => (ap.abertas || []).map((id) => ({ id })) }, registration: { scope: BASE },
  };
  const fetch = async (x) => {
    if (ap.semRede) throw new TypeError('sem rede');
    const u = new URL(typeof x === 'string' ? x : x.url, BASE);
    const f = `./${u.pathname.slice('/ficha/'.length)}`;
    ap.pedidos.push(f + u.search);
    const corpo = !u.search && f in ap.velho ? ap.velho[f] : ap.site[f];
    return new Response(corpo ?? '', { status: corpo === undefined ? 404 : 200 });
  };
  vm.runInNewContext(codigo, { self, caches: ap.caches, fetch, crypto: globalThis.crypto, location: new URL('sw.js', BASE), URL, Response });
  const esperar = (t, extra = {}) => { let p; sw.ouvintes[t]({ ...extra, waitUntil: (x) => { p = x; } }); return p; };
  sw.instalar = () => esperar('install');
  sw.ativar = () => esperar('activate');
  // `pagina` é quem pede; numa abertura (navigate), a página que vai nascer.
  sw.pedir = async (f, mode = 'cors', pagina = '') => {
    let r, anotado;
    const quem = mode === 'navigate' ? { resultingClientId: pagina } : { clientId: pagina };
    sw.ouvintes.fetch({ request: { url: new URL(f, BASE).href, method: 'GET', mode }, ...quem, respondWith: (x) => { r = x; }, waitUntil: (x) => { anotado = x; } });
    await anotado;
    return r && (await r).text();
  };
  return sw;
}

const V1 = { './index.html': 'pagina 1', './js/a.js': 'a1', './js/b.js': 'b1' };

test('primeira visita: guarda tudo, assume logo e abre sem internet', async () => {
  const ap = aparelho();
  const sw = publicar(ap, V1);
  await sw.instalar();
  assert.ok(sw.assumiu);
  await sw.ativar();
  ap.semRede = true;
  assert.equal(await sw.pedir('./', 'navigate'), 'pagina 1');
  assert.equal(await sw.pedir('./?x=1', 'navigate'), 'pagina 1');
  assert.equal(await sw.pedir('js/a.js'), 'a1');
});

test('com o app guardado, abrir não usa a internet', async () => {
  const ap = aparelho();
  const sw = publicar(ap, V1);
  await sw.instalar();
  await sw.ativar();
  ap.pedidos = [];
  for (const f of ['./', 'js/a.js', 'js/b.js']) await sw.pedir(f);
  assert.deepEqual(ap.pedidos, []);
});

test('versão nova: baixa só o que mudou e espera a pessoa aceitar', async () => {
  const ap = aparelho();
  const sw1 = publicar(ap, V1);
  await sw1.instalar();
  await sw1.ativar();
  ap.pedidos = [];
  const sw2 = publicar(ap, { ...V1, './js/a.js': 'a2', './js/c.js': 'c1' });
  await sw2.instalar();
  assert.deepEqual(ap.pedidos.sort(), ['./js/a.js', './js/c.js']);
  assert.equal(sw2.assumiu, false);
  assert.equal(await sw1.pedir('js/a.js'), 'a1', 'a página aberta continua na versão dela');
  sw2.ouvintes.message({ data: 'ativar' });
  assert.ok(sw2.assumiu);
  await sw2.ativar();
  assert.equal(ap.guardado.size, 1);
  assert.equal(await sw2.pedir('js/a.js'), 'a2');
  assert.equal(await sw2.pedir('js/b.js'), 'b1');
});

test('servidor ainda com a cópia antiga: pede de novo pelo endereço com a marca', async () => {
  const ap = aparelho();
  ap.velho = { './js/a.js': 'a0' };
  const sw = publicar(ap, V1);
  await sw.instalar();
  assert.equal(await sw.pedir('js/a.js'), 'a1');
});

test('servidor só com a cópia antiga: recusa a versão nova e a antiga continua', async () => {
  const ap = aparelho();
  const sw1 = publicar(ap, V1);
  await sw1.instalar();
  await sw1.ativar();
  const sw2 = publicar(ap, { ...V1, './js/a.js': 'a2' });
  ap.site['./js/a.js'] = 'a1';
  await assert.rejects(sw2.instalar());
  assert.equal(await sw1.pedir('js/a.js'), 'a1');
});

test('arquivo que falha ao baixar cancela a versão nova inteira', async () => {
  const ap = aparelho();
  const sw = publicar(ap, V1);
  delete ap.site['./js/b.js'];
  await assert.rejects(sw.instalar());
  assert.equal(sw.assumiu, false);
});

test('biblioteca sob demanda: só baixa quando usada e sobrevive à troca de versão', async () => {
  const ap = aparelho();
  const pdf = { './js/vendor/pdf.js': 'pdf' };
  const sw1 = publicar(ap, V1, pdf);
  await sw1.instalar();
  await sw1.ativar();
  assert.ok(!ap.pedidos.includes('./js/vendor/pdf.js'));
  assert.equal(await sw1.pedir('js/vendor/pdf.js'), 'pdf');
  const sw2 = publicar(ap, { ...V1, './js/a.js': 'a2' }, pdf);
  await sw2.instalar();
  await sw2.ativar();
  ap.semRede = true;
  assert.equal(await sw2.pedir('js/vendor/pdf.js'), 'pdf');
});

test('o que não é do app passa direto', async () => {
  const sw = publicar(aparelho(), V1);
  assert.equal(await sw.pedir('notas/estado.md'), undefined);
});

test('página aberta continua na versão dela depois de a nova assumir em outra aba', async () => {
  const ap = aparelho();
  const sw1 = publicar(ap, V1);
  await sw1.instalar();
  await sw1.ativar();
  await sw1.pedir('./', 'navigate', 'velha');
  const sw2 = publicar(ap, { ...V1, './js/a.js': 'a2' });
  await sw2.instalar();
  ap.abertas = ['velha', 'sem-anotacao'];
  await sw2.ativar();
  await sw2.pedir('./', 'navigate', 'nova');
  for (const pagina of ['velha', 'sem-anotacao']) assert.equal(await sw2.pedir('js/a.js', 'cors', pagina), 'a1', pagina);
  assert.equal(await sw2.pedir('js/a.js', 'cors', 'nova'), 'a2');
  // Fechadas as antigas, a versão velha sai do aparelho na próxima troca.
  ap.abertas = ['nova'];
  const sw3 = publicar(ap, { ...V1, './js/a.js': 'a3' });
  await sw3.instalar();
  await sw3.ativar();
  assert.equal([...ap.guardado.keys()].filter((k) => k.startsWith('ficha-')).length, 2, 'a da página nova e a atual');
});
