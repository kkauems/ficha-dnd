// Apoio dos roteiros com navegadores separados contra os emuladores do Firebase (nada vai para o projeto de verdade).
// Cada roteiro usa um projeto próprio no emulador: dá para rodar vários ao mesmo tempo.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');

const [SDK, CAPTURAS] = process.argv.slice(2);
const APP = process.env.APP || 'http://localhost:8000/';
const FS = 'http://127.0.0.1:8085';
const LARGURA = Number(process.env.LARGURA) || 1366; // tela do mestre
const T = 8000;

/** Roda `passos(ajuda)` num projeto limpo e sai com erro se algum passo falhar ou se aparecer erro no console. */
exports.roteiro = async (nome, passos) => {
  const projeto = `demo-${nome}-${LARGURA}`;
  const raiz = `projects/${projeto}/databases/(default)/documents`;
  const erros = [];
  let n = 0;
  const ok = (texto) => console.log(`✓ ${++n}. ${texto}`);
  const admin = async (caminho) => (await fetch(`${FS}/v1/${raiz}/${caminho}`, { headers: { authorization: 'Bearer owner' } })).json();
  const regras = fs.readFileSync(path.join(__dirname, '../../firestore.rules'), 'utf8');
  /** Publica as regras do repositório, ou uma versão mudada por `trocar`. */
  const publicarRegras = async (trocar = (t) => t) => {
    const r = await fetch(`${FS}/emulator/v1/projects/${projeto}:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: trocar(regras) }] } }) });
    assert.equal(r.status, 200);
  };
  await publicarRegras();
  await fetch(`${FS}/emulator/v1/${raiz}`, { method: 'DELETE' });

  const b = await chromium.launch();
  /** Um navegador novo. `antes` roda uma vez só, antes do app abrir. */
  async function pessoa(quem, { largura = 390, altura = 844, antes } = {}) {
    const ctx = await b.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    for (const f of ['firebase.js', 'firebase-vivo.js', 'firebase-comum.js']) await ctx.route(`**/js/vendor/${f}`, (rota) => rota.fulfill({ path: path.join(SDK, f), contentType: 'text/javascript' }));
    const p = await ctx.newPage();
    p.setDefaultTimeout(T);
    p.on('pageerror', (e) => erros.push(`${quem}: ${e.message}`));
    // Gravação negada e queda de internet são parte do roteiro e o navegador as mostra no console.
    p.on('console', (m) => { if (m.type() === 'error' && !/403|ERR_INTERNET_DISCONNECTED|ERR_TUNNEL_CONNECTION_FAILED|RPC_ERROR|Could not reach Cloud Firestore|permission/i.test(m.text())) erros.push(`${quem}: ${m.text()}`); });
    await p.addInitScript(() => localStorage.setItem('ficha-dnd:tour', '1')); // sem a janela de boas-vindas
    await p.addInitScript((x) => { globalThis.PROJETO_TESTE = x; }, projeto);
    if (antes) await p.addInitScript(antes.fn, antes.arg);
    await p.goto(APP);
    await p.waitForSelector('#painel > *');
    return { p, ctx };
  }
  /** O mestre com uma campanha pronta (objeto) e a conta de mentira; ainda sem entrar nela. */
  const mestre = (campanha) => pessoa('mestre', {
    largura: LARGURA, altura: 800,
    antes: { arg: campanha, fn: (c) => {
      if (localStorage.getItem('teste:ok')) return; localStorage.setItem('teste:ok', '1');
      localStorage.setItem('teste:email', 'mestre@exemplo.com');
      localStorage.setItem(`ficha-dnd:c:${c.id}`, JSON.stringify(c));
      localStorage.setItem('ficha-dnd:campanhas', JSON.stringify([c.id])); localStorage.setItem('ficha-dnd:campanha', c.id); localStorage.setItem('ficha-dnd:modo', 'mestre');
    } },
  });
  /** Um jogador no celular, com nome e PV na ficha. */
  async function jogador(quem, nomeFicha, pv, tela = { largura: Number(process.env.JOGADOR) || 390 }) {
    const x = await pessoa(quem, tela);
    await x.p.evaluate(async ([nm, vida]) => {
      const e = await import('./js/nucleo/estado.js');
      e.ficha.nome = nm; Object.assign(e.ficha.pv, { atual: vida, max: vida, temp: 0 }); e.salvarAgora(); e.desenhar();
    }, [nomeFicha, pv]);
    return x;
  }
  const foto = async (p, arquivo) => { if (CAPTURAS) await p.screenshot({ path: path.join(CAPTURAS, `${arquivo}.png`) }); };
  try {
    await passos({ publicarRegras, pessoa, mestre, jogador, admin, ok, foto, assert, APP });
    assert.deepEqual(erros, []);
    ok('nenhum erro no console');
  } catch (e) {
    console.error(`✗ depois do passo ${n}: ${e.message}`);
    if (erros.length) console.error('console:', erros.slice(0, 5));
    if (CAPTURAS) for (const [i, c] of b.contexts().entries()) for (const p of c.pages()) await p.screenshot({ path: path.join(CAPTURAS, `falha-${nome}-${i}.png`) }).catch(() => {});
    process.exitCode = 1;
  } finally { await b.close(); }
};
const NUVEM = /127\.0\.0\.1:(8085|9099)/;
const piscar = async (ctx) => { await ctx.setOffline(true); await ctx.setOffline(false); };
/** Sem internet com o app podendo ser reaberto (como o instalado): só a nuvem some. `x` = { p, ctx }. */
exports.nuvemFora = async ({ ctx }) => { await ctx.route(NUVEM, (rota) => rota.abort('internetdisconnected')); await piscar(ctx); };
exports.nuvemVolta = async ({ ctx }) => { await ctx.unroute(NUVEM); await piscar(ctx); };
/** O app vai para o fundo do celular: o que esperava para ir à nuvem vai na hora. */
exports.irParaOFundo = (p) => p.evaluate(() => {
  const ver = (value) => Object.defineProperty(document, 'visibilityState', { value, configurable: true });
  ver('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  ver('visible');
});
/** A pessoa entra com a conta Google (de mentira) dela. */
exports.login = async (p, email) => {
  await p.evaluate((x) => localStorage.setItem('teste:email', x), email);
  await p.evaluate(async () => (await import('./js/nucleo/estado.js')).irPara('ajustes'));
  await p.click('[data-acao="nuvem-entrar"]');
  await p.getByText('Conectada como').first().waitFor();
};
/** waitForFunction não espera predicado assíncrono: repete até valer. */
exports.ate = async (p, fn) => {
  for (let i = 0; i < 100; i++) {
    if (await p.evaluate(fn)) return;
    await p.waitForTimeout(200);
  }
  throw new Error(`não aconteceu: ${fn}`);
};
exports.abaSessao = async (p) => { await p.click('nav.abas [data-grupo="aventura"]'); await p.locator('[role=tab][data-aba="sessao"]').evaluate((b) => b.click()); }; // um aviso pode estar por cima
exports.abaMesa = async (p) => { await p.click('nav.abas [data-grupo="aventura"]'); await p.locator('[role=tab][data-aba="mesa"]').evaluate((b) => b.click()); };
exports.entrar = async (p, codigo) => { await p.fill('#sv-codigo', codigo); await p.click('[data-acao="sessao-entrar"]'); };
/** A Mesa do mestre mostra uma parte por vez: 'ordem' (só no celular), 'mapa', 'combatentes' ou 'sessao'. */
exports.parteDaMesa = (m, id) => m.locator(`[data-m="mesa-parte"][data-id="${id}"]`).evaluate((b) => b.click()); // um aviso pode estar por cima
/** O mestre entra com a conta e abre a sessão. Devolve o código e fica na parte Sessão da Mesa. */
exports.abrirSessao = async (m) => {
  await exports.parteDaMesa(m, 'sessao');
  await m.click('.mv [data-acao="nuvem-entrar"]');
  await m.click('[data-m="vivo-abrir"]');
  return (await m.locator('.mv-codigo').innerText()).trim();
};
