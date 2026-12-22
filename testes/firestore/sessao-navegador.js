// Sessão ao vivo de ponta a ponta: um mestre e três jogadores em navegadores separados, contra os emuladores
// do Firebase (nada vai para o projeto de verdade). Como preparar: ferramentas/testar-regras.md
// Uso: node testes/firestore/sessao-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');

const [SDK, CAPTURAS] = process.argv.slice(2);
const APP = process.env.APP || 'http://localhost:8000/';
const FS = 'http://127.0.0.1:8085';
const RAIZ = 'projects/demo-ficha/databases/(default)/documents';
const T = 8000;
const erros = [];
let n = 0;
const ok = (texto) => console.log(`✓ ${++n}. ${texto}`);

const admin = async (caminho) => (await fetch(`${FS}/v1/${RAIZ}/${caminho}`, { headers: { authorization: 'Bearer owner' } })).json();
async function prepararNuvem() {
  const regras = fs.readFileSync(path.join(__dirname, '../../firestore.rules'), 'utf8');
  const r = await fetch(`${FS}/emulator/v1/projects/demo-ficha:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: regras }] } }) });
  assert.equal(r.status, 200);
  await fetch(`${FS}/emulator/v1/${RAIZ}`, { method: 'DELETE' });
}

async function pessoa(b, nome, { largura = 390, altura = 844, antes } = {}) {
  const ctx = await b.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  for (const f of ['firebase.js', 'firebase-vivo.js', 'firebase-comum.js']) await ctx.route(`**/js/vendor/${f}`, (r) => r.fulfill({ path: path.join(SDK, f), contentType: 'text/javascript' }));
  const p = await ctx.newPage();
  p.setDefaultTimeout(T);
  p.on('pageerror', (e) => erros.push(`${nome}: ${e.message}`));
  // Gravação negada e queda de internet são parte do roteiro e o navegador as mostra no console.
  p.on('console', (m) => { if (m.type() === 'error' && !/403|ERR_INTERNET_DISCONNECTED|Could not reach Cloud Firestore|permission/i.test(m.text())) erros.push(`${nome}: ${m.text()}`); });
  if (antes) await p.addInitScript(antes.fn, antes.arg);
  await p.goto(APP);
  await p.waitForSelector('#painel > *');
  return { p, ctx, nome };
}
const fichaDe = (nome, pv) => ({
  fn: ([nm, vida]) => { if (localStorage.getItem('teste:ok')) return; localStorage.setItem('teste:ok', '1'); sessionStorage.setItem('teste:ficha', JSON.stringify({ nome: nm, pv: { atual: vida, max: vida, temp: 0 } })); }, arg: [nome, pv],
});
/** Dá nome e PV à ficha aberta, pelos próprios módulos do app. */
const vestir = (p) => p.evaluate(async () => {
  const e = await import('./js/nucleo/estado.js');
  const d = JSON.parse(sessionStorage.getItem('teste:ficha'));
  e.ficha.nome = d.nome; Object.assign(e.ficha.pv, d.pv); e.salvarAgora(); e.desenhar();
});
const abaSessao = async (p) => { await p.click('nav.abas [data-grupo="aventura"]'); await p.click('[role=tab][data-aba="sessao"]'); };
const entrar = async (p, codigo) => { await p.fill('#sv-codigo', codigo); await p.click('[data-acao="sessao-entrar"]'); };
const foto = async (p, nome) => { if (CAPTURAS) await p.screenshot({ path: path.join(CAPTURAS, `${nome}.png`) }); };

(async () => {
  await prepararNuvem();
  const b = await chromium.launch();
  try {
    const mestre = await pessoa(b, 'mestre', {
      largura: Number(process.env.LARGURA) || 1366, altura: 800,
      antes: { fn: () => {
        if (localStorage.getItem('teste:ok')) return; localStorage.setItem('teste:ok', '1');
        localStorage.setItem('teste:email', 'mestre@exemplo.com');
        localStorage.setItem('ficha-dnd:c:t1', JSON.stringify({ id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia', jogador: 'Ana', perc: '9' }, { uid: 'pTho', nome: 'Thorin' }] }));
        localStorage.setItem('ficha-dnd:campanhas', '["t1"]'); localStorage.setItem('ficha-dnd:campanha', 't1'); localStorage.setItem('ficha-dnd:modo', 'mestre');
      } },
    });
    const m = mestre.p;
    const abrirPainel = async (nome) => { await m.locator('.mm-card, .m-info').filter({ hasText: nome }).first().click(); };
    await m.click('.mv [data-acao="nuvem-entrar"]');
    await m.click('[data-m="vivo-abrir"]');
    const codigo = (await m.locator('.mv-codigo').innerText()).trim();
    assert.match(codigo, /^[A-Z]{4}$/);
    ok(`mestre entrou com a conta e abriu a sessão ${codigo}`);

    const [ana, bia, caio] = await Promise.all([pessoa(b, 'ana', { antes: fichaDe('Lia', 20) }), pessoa(b, 'bia', { antes: fichaDe('Thorin Escudo', 30) }), pessoa(b, 'caio', { antes: fichaDe('Caio', 8) })]);
    for (const x of [ana, bia, caio]) await vestir(x.p);
    await abaSessao(ana.p);
    await foto(ana.p, 'jogador-entrar');
    await entrar(ana.p, 'abc');
    await ana.p.getByText('O código tem 4 letras.').waitFor();
    await entrar(ana.p, codigo === 'BBBB' ? 'CCCC' : 'BBBB');
    await ana.p.getByText('Não encontrei essa sessão').waitFor();
    await entrar(ana.p, codigo.toLowerCase());
    await ana.p.getByText('Fora de combate').waitFor();
    ok('código errado avisa; código certo, em minúsculas, entra sem conta');

    await bia.p.goto(`${APP}#sessao=${codigo}`);
    assert.equal(await bia.p.inputValue('#sv-codigo'), codigo);
    await bia.p.click('[data-acao="sessao-entrar"]');
    await m.locator('.mv-pessoa').filter({ hasText: 'Thorin Escudo' }).waitFor();
    await m.locator('.mv-pessoa').filter({ hasText: 'PV 20/20' }).waitFor();
    ok('link abre com o código preenchido, e o mestre vê os dois com PV');

    await m.selectOption('.mv-pessoa:has-text("Thorin Escudo") select', 'pTho');
    await m.waitForFunction(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).pjs[1].pvMax === '30');
    const pjs = await m.evaluate(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).pjs);
    assert.equal(pjs[0].pvMax, '20'); assert.equal(pjs[0].jogador, 'Ana'); assert.equal(pjs[1].nome, 'Thorin'); assert.equal(pjs[1].pvMax, '30');
    ok('Lia ligou sozinha pelo nome, Thorin pela escolha do mestre, e o cartão pegou os números');

    await m.click('[data-m="add-grupo"]');
    const inimigo = async (nome, pv) => {
      await m.locator('[data-m="add-monstro"]').first().click();
      await m.locator('.m-mao').evaluate((d) => { d.open = true; });
      await m.fill('#mf-nome', nome); await m.fill('#mf-ca', '16'); await m.fill('#mf-pv', String(pv));
      await m.click('[data-m="monstro-mao"]');
    };
    await inimigo('Vampiro', 61);
    await abrirPainel('Vampiro');
    await m.fill('[data-m-vivo="apelido"]', 'Nobre pálido');
    await m.keyboard.press('Tab');
    if (await m.locator('#mestre-folha').evaluate((d) => d.open)) await m.click('#mestre-folha .fechar-x');
    const ini = async (nome, v) => { const c = m.locator('.mm-linha, .m-comb').filter({ hasText: nome }).locator('.m-ini'); await c.fill(String(v)); await c.press('Enter'); };
    await ini('Vampiro', 20); await ini('Lia', 15); await ini('Thorin', 10);
    await ana.p.waitForTimeout(1200);
    assert.equal(await ana.p.getByText('Nobre pálido').count(), 0);
    await m.locator('[data-m="comecar"]').first().click();
    await ana.p.getByText('Vez de Nobre pálido').waitFor();
    await ana.p.getByText('Você é o próximo.').waitFor();
    ok('antes de começar, os jogadores não veem o inimigo; depois, veem com o nome que o mestre deu');

    const sala = (await admin('salas')).documents[0].name.split('/').pop();
    const publico = async () => (await admin(`salas/${sala}/estado/mesa`)).fields.dados.stringValue;
    assert.deepEqual(Object.keys(JSON.parse(await publico()).lista.find((x) => x.tipo === 'mon')), ['id', 'tipo', 'nome', 'cond', 'estado']);
    assert.ok(!(await publico()).includes('Vampiro'));
    ok('o que vai para a nuvem não tem nome real, PV, CA nem iniciativa do inimigo');

    await abrirPainel('Vampiro');
    await m.locator('#mf-qtd').fill('40'); await m.locator('[data-m="pv-aplicar"][data-t="dano"]').click();
    if (await m.locator('#mestre-folha').evaluate((d) => d.open)) await m.click('#mestre-folha .fechar-x');
    await ana.p.locator('.sv-linha.mon').filter({ hasText: 'Muito ferido' }).waitFor();
    ok('dano no inimigo chega como "Muito ferido"');

    await ana.p.click('nav.abas [data-grupo="acoes"]');
    await ana.p.locator('.sv-faixa', { hasText: 'Você é o próximo' }).waitFor();
    await foto(ana.p, 'jogador-faixa');
    await ana.p.fill('#pv-qtd', '12'); await ana.p.click('[data-acao="dano"]');
    await m.locator('.mv-pessoa', { hasText: 'PV 8/20' }).waitFor();
    await bia.p.locator('.sv-linha', { hasText: 'Lia' }).filter({ hasText: '8/20' }).first().waitFor();
    ok('dano na ficha da Lia chega ao mestre e ao outro jogador');

    await inimigo('Assassino', 78);
    await m.getByText('entrou escondido dos jogadores').waitFor();
    await foto(m, 'mestre');
    await ana.p.waitForTimeout(1500);
    assert.ok(!(await publico()).includes('Assassino'));
    await ini('Assassino', 17); // logo depois do Vampiro, antes da Lia
    await m.locator('[data-m="proximo"]').first().click();
    await ana.p.waitForTimeout(1200);
    await ana.p.locator('.sv-faixa', { hasText: 'Você é o próximo' }).waitFor();
    assert.ok(!(await publico()).includes('Assassino'));
    ok('na vez da criatura escondida, a mesa continua mostrando quem agiu antes');
    await m.locator('[data-m="proximo"]').first().click();
    await ana.p.locator('.sv-faixa.minha', { hasText: 'É a sua vez' }).waitFor();
    await foto(ana.p, 'jogador-minha-vez');
    await m.click('[data-m="vivo-mostrar"]');
    await ana.p.click('.sv-faixa');
    await ana.p.locator('.sv-linha.mon', { hasText: 'Assassino' }).waitFor();
    await foto(ana.p, 'jogador-sessao');
    ok('chega a vez da Lia, e a criatura aparece quando o mestre mostra');

    await ana.ctx.setOffline(true);
    await m.locator('[data-m="proximo"]').first().click();
    await bia.p.getByText('É a sua vez').first().waitFor();
    await ana.ctx.setOffline(false);
    await ana.p.getByText('Vez de Thorin').waitFor({ timeout: 40000 });
    ok('a internet da Lia cai no meio e, quando volta, a mesa se atualiza sozinha');

    await m.locator('.m-ini').first().focus();
    await m.keyboard.type('9');
    await ana.p.click('nav.abas [data-grupo="acoes"]');
    await ana.p.fill('#pv-qtd', '1'); await ana.p.click('[data-acao="cura"]');
    await m.waitForTimeout(2500);
    assert.ok(await m.evaluate(() => document.activeElement.classList.contains('m-ini')), 'o campo perdeu o foco');
    await m.keyboard.press('Tab');
    await m.locator('.mv-pessoa', { hasText: 'PV 9/20' }).waitFor();
    ok('dado novo não tira o mestre do campo que ele está digitando');

    await Promise.all([m.reload(), ana.p.reload()]);
    await m.locator('.mv h2 small', { hasText: codigo }).waitFor();
    await m.locator('.mv h2 small', { hasText: '2 jogadores' }).waitFor();
    await ana.p.locator('.sv-faixa').waitFor();
    ok('mestre e jogadora recarregam a página e voltam para a sessão');

    if (!(await m.locator('.mv details').evaluate((d) => d.open))) await m.click('.mv summary');
    await m.click('.mv-pessoa:has-text("Thorin Escudo") [data-m="vivo-remover"]');
    await m.click('#cf-sim');
    await bia.p.locator('#sv-codigo').waitFor();
    await entrar(bia.p, codigo);
    await bia.p.getByText('O mestre fechou a entrada').waitFor();
    await m.uncheck('[data-m-vivo="entrada"]');
    await caio.p.waitForTimeout(800);
    await abaSessao(caio.p);
    await entrar(caio.p, codigo);
    await caio.p.getByText('O mestre fechou a entrada').waitFor();
    ok('quem foi tirado não volta, e com a entrada fechada ninguém novo entra');

    await m.click('[data-m="vivo-encerrar"]');
    await m.click('#cf-sim');
    await ana.p.getByText('A sessão terminou').waitFor();
    await ana.p.waitForTimeout(800);
    for (const c of ['salas', 'codigos', `salas/${sala}/jogadores`, `salas/${sala}/estado`]) assert.deepEqual(await admin(c), {}, `sobrou algo em ${c}`);
    const antes = await ana.p.evaluate(async () => (await import('./js/nucleo/estado.js')).ficha.pv.atual);
    assert.equal(antes, 9);
    ok('encerrar avisa os jogadores, apaga tudo da nuvem e não mexe na ficha de ninguém');
    assert.deepEqual(erros, []);
    ok('nenhum erro no console');
  } catch (e) {
    console.error(`✗ depois do passo ${n}: ${e.message}`);
    if (erros.length) console.error('console:', erros.slice(0, 5));
    if (CAPTURAS) for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: path.join(CAPTURAS, `falha-${b.contexts().indexOf(c)}.png`) }).catch(() => {});
    process.exitCode = 1;
  } finally { await b.close(); }
})();
