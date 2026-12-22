// Pedidos do mestre na sessão ao vivo: teste, dano e cura que o jogador confirma na própria ficha, contra os emuladores.
// Uso: node testes/firestore/pedidos-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, abaMesa, entrar, abrirSessao } = require('./apoio-navegador.js');

/** Os próximos d20 desta pessoa saem com este valor. */
const viciar = (p, valor) => p.evaluate((v) => { crypto.getRandomValues = (a) => { a.fill(v - 1); return a; }; }, valor);
const fechar = (p) => p.locator('#rolagem .fechar-x').click();
const pv = (p) => p.evaluate(async () => (await import('./js/nucleo/estado.js')).ficha.pv.atual);
const pj = (uid, ref, nome) => ({ uid, tipo: 'pj', ref, srd: '', nome, ini: '', desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [] });

roteiro('pedidos', async ({ mestre, jogador, admin, ok, foto, assert }) => {
  const [{ p: m }, { p: ana }, { p: bia }] = await Promise.all([
    mestre({ id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia' }, { uid: 'pTho', nome: 'Thorin' }], combate: { vez: null, rodada: 1, mapa: { col: 20, lin: 12, fundo: '', nevoa: null, pecas: { cLia: [2, 2, 1] } }, lista: [pj('cLia', 'pLia', 'Lia'), pj('cTho', 'pTho', 'Thorin')] } }),
    jogador('ana', 'Lia', 40), jogador('bia', 'Thorin', 30),
  ]);
  const codigo = await abrirSessao(m);
  for (const p of [ana, bia]) { await abaSessao(p); await entrar(p, codigo); await p.getByText('Fora de combate').first().waitFor(); }
  await m.locator('.mv-pessoa').nth(1).waitFor();
  const sala = (await admin('salas')).documents[0].name.split('/').pop();
  const nuvem = async (colecao) => JSON.stringify((await admin(`salas/${sala}/${colecao}`)).documents || []);
  const pedirTeste = async ({ q, cd = '', modo = '', seg = false }) => {
    await m.locator('[data-m="vivo-pedir"]').first().click();
    await m.selectOption('#vp-q', q); await m.fill('#vp-cd', String(cd)); await m.selectOption('#vp-modo', modo); await m.setChecked('#vp-seg', seg);
    if (q === 'resist:des') await foto(m, 'pedir-teste');
    await m.click('[data-m="vivo-mandar-teste"]');
  };
  const grupo = (texto) => m.locator('#mv-rolagens .mv-pedido', { hasText: texto });
  await viciar(ana, 15); await viciar(bia, 5);

  await pedirTeste({ q: 'iniciativa' });
  for (const p of [ana, bia]) { await p.locator('.sv-pedidos', { hasText: 'Iniciativa' }).waitFor(); await p.click('[data-acao="pedido-rolar"]'); await fechar(p); }
  await m.waitForFunction(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).combate.lista.map((x) => x.ini).join() === '15,5');
  assert.equal(await ana.locator('.sv-pedidos').count(), 0);
  ok('a iniciativa pedida é rolada na ficha e entra na ordem do combate');

  await bia.click('nav.abas [data-grupo="acoes"]');
  await pedirTeste({ q: 'resist:des', cd: 12 });
  await ana.locator('.sv-pedidos', { hasText: 'Resistência de Destreza' }).waitFor();
  await foto(ana, 'jogador-pedido');
  await bia.locator('.sv-faixa.minha', { hasText: 'Resistência de Destreza' }).waitFor();
  await foto(bia, 'jogador-faixa-pedido');
  for (const d of (await admin(`salas/${sala}/avisos`)).documents) for (const p of JSON.parse(d.fields.dados.stringValue).l) assert.deepEqual(Object.keys(p), ['id', 'tipo', 'em', 'q', 'modo', 'seg']);
  await ana.click('[data-acao="pedido-rolar"]'); await fechar(ana);
  await bia.locator('.toast-acao', { hasText: 'Rolar' }).last().click();
  await bia.locator('#rolagem[open]').waitFor(); await fechar(bia);
  await grupo('CD 12').locator('.passou', { hasText: 'Lia' }).waitFor();
  await grupo('CD 12').locator('.falhou', { hasText: 'Thorin' }).waitFor();
  await foto(m, 'mestre-pedidos');
  ok('o teste chega nas outras abas com um toque para rolar; o mestre compara com a CD, que não sai do aparelho dele');

  await grupo('CD 12').locator('[data-m="vivo-pv"]').click();
  await m.fill('#vp-qtd', '15'); await m.selectOption('#vp-dt', 'fogo');
  await foto(m, 'mandar-dano');
  await m.click('[data-m="vivo-mandar-pv"]');
  await abaMesa(bia);
  await ana.locator('.sv-pedidos', { hasText: '7 de dano (fogo)' }).waitFor();
  await bia.locator('.sv-pedidos', { hasText: '15 de dano (fogo)' }).waitFor();
  await foto(bia, 'jogador-dano');
  assert.equal(await pv(bia), 30);
  await ana.click('[data-acao="pedido-aplicar"][data-v="tudo"]');
  await bia.click('[data-acao="pedido-aplicar"][data-v="metade"]');
  await grupo('15 de dano').locator('li', { hasText: 'Lia' }).filter({ hasText: 'levou 7' }).waitFor();
  await grupo('15 de dano').locator('li', { hasText: 'Thorin' }).filter({ hasText: 'levou 7' }).waitFor();
  assert.deepEqual([await pv(ana), await pv(bia)], [33, 23]);
  await m.locator('.mv-pessoa', { hasText: 'PV 33/40' }).waitFor();
  ok('quem passou recebe metade, quem falhou o inteiro; só muda a ficha quando o jogador confirma, e ele pode levar metade');

  await m.locator('.mm-card, .m-info').filter({ hasText: 'Lia' }).first().click();
  await m.fill('#vp-ja', '5'); await m.locator('[data-m="vivo-pv-ja"][data-t="cura"]').click();
  await foto(m, 'mestre-ficha-pj');
  if (await m.locator('#mestre-folha').evaluate((d) => d.open)) await m.click('#mestre-folha .fechar-x');
  await ana.locator('.sv-pedidos', { hasText: '5 de cura' }).waitFor();
  assert.equal(await bia.locator('.sv-pedidos').count(), 0);
  await ana.click('[data-acao="pedido-nao"]');
  await grupo('5 de cura').getByText('não aplicou').waitFor();
  assert.equal(await pv(ana), 33);
  ok('a cura mandada pela ficha da Lia chega só a ela, e recusar não muda nada');

  if (await m.evaluate(() => innerWidth >= 1024)) {
    await m.evaluate(async () => { const [{ M }, a] = await Promise.all([import('./js/mestre/estado.js'), import('./js/mestre/area.js')]); M.visao = 'mapa'; M.area = new Set(); a.marcarSo(['cLia']); M.ctx.render(); });
    await m.fill('#m-area-qtd', '9');
    await m.getByText('Mandar o dano a Lia').click();
    assert.equal(await m.inputValue('#vp-qtd'), '9');
    assert.deepEqual(await m.locator('.mv-quanto [aria-pressed="true"]').allInnerTexts(), ['Inteiro', 'Nada']);
    await m.click('#mestre-folha .fechar-x');
    await m.evaluate(async () => { const { M } = await import('./js/mestre/estado.js'); M.visao = 'cartoes'; M.area = null; M.ctx.render(); });
    ok('quem está no círculo do mapa já vem marcado para receber o dano');
  }

  await pedirTeste({ q: 'pericia:intuicao', modo: 'des', seg: true });
  await ana.locator('.sv-pedidos', { hasText: 'só o mestre vê' }).waitFor();
  await ana.click('[data-acao="pedido-rolar"]');
  await ana.getByText('O mestre pediu em segredo').waitFor();
  assert.equal(await ana.locator('#rl-modos [aria-pressed="true"]').innerText(), 'Desvantagem');
  await foto(ana, 'jogador-segredo');
  await ana.click('#rl-de-novo'); await fechar(ana);
  await grupo('Intuição').getByText('2ª rolagem').waitFor();
  assert.ok(!(await nuvem('rolagens')).includes('Intuição'));
  ok('o teste em segredo não vai para a mesa, vem com a desvantagem pedida, e rolar de novo fica marcado');

  await grupo('Intuição').locator('[data-m="vivo-tirar-pedido"]').click();
  await bia.locator('.sv-pedidos').waitFor({ state: 'detached' });
  await pedirTeste({ q: 'atributo:for' });
  await ana.locator('.sv-pedidos', { hasText: 'Teste de Força' }).waitFor();
  await Promise.all([m.reload(), ana.reload()]);
  await grupo('CD 12').locator('.passou', { hasText: 'Lia' }).waitFor();
  await ana.locator('.sv-pedidos', { hasText: 'Teste de Força' }).waitFor();
  assert.equal(await ana.locator('.sv-pedidos li').count(), 1);
  ok('tirar o pedido some com ele no jogador; ao reabrir o app, só volta o que falta responder');

  await abaSessao(ana);
  await ana.locator('[data-acao="sessao-sair"]').evaluate((b) => b.click());
  await ana.locator('dialog[open] button', { hasText: 'Sair' }).last().click();
  await entrar(ana, codigo);
  await ana.locator('.sv-pedidos', { hasText: 'Teste de Força' }).waitFor();
  assert.equal(await ana.locator('.sv-pedidos li').count(), 1);
  ok('quem sai e entra de novo não vê os que já respondeu');
});
