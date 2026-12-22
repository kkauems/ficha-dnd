// Sessão ao vivo com a internet caindo no meio: um mestre e quatro jogadores, contra os emuladores do Firebase.
// Uso: node testes/firestore/quedas-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, abaMesa, entrar, abrirSessao, nuvemFora, nuvemVolta } = require('./apoio-navegador.js');

const nomes = ['Lia', 'Thorin', 'Mira', 'Borg'];
const pj = (nome) => ({ uid: `c${nome}`, tipo: 'pj', ref: `p${nome}`, srd: '', nome, ini: '', desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [] });
const LONGE = { timeout: 45000 }; // depois de cair, o Firestore espera um pouco antes de tentar de novo

roteiro('quedas', async ({ mestre, jogador, admin, ok, foto, assert }) => {
  const M = await mestre({ id: 't1', nome: 'Mina Perdida', pjs: nomes.map((n) => ({ uid: `p${n}`, nome: n })), combate: { vez: null, rodada: 1, lista: nomes.map(pj) } });
  const J = await Promise.all(nomes.map((n) => jogador(n.toLowerCase(), n, 30)));
  const m = M.p;
  const [ana, bia, caio, duda] = J.map((x) => x.p);
  const codigo = await abrirSessao(m);
  await Promise.all(J.map(async ({ p }) => { await abaSessao(p); await entrar(p, codigo); await p.getByText('Fora de combate').first().waitFor(); }));
  await m.locator('.mv-pessoa').nth(3).waitFor();
  const sala = (await admin('salas')).documents[0].name.split('/').pop();
  const fecharFolha = async () => { if (await m.locator('#mestre-folha').evaluate((d) => d.open)) await m.click('#mestre-folha .fechar-x'); };
  const darDano = async (nome, qtd) => {
    await m.locator('.mm-card, .m-info').filter({ hasText: nome }).first().click();
    await m.fill('#vp-ja', String(qtd)); await m.locator('[data-m="vivo-pv-ja"][data-t="dano"]').click();
    await fecharFolha();
  };
  ok(`mestre e quatro jogadores na sessão ${codigo}`);

  await m.locator('[data-m="vivo-pedir"]').first().click();
  await m.selectOption('#vp-q', 'iniciativa'); await m.click('[data-m="vivo-mandar-teste"]');
  await Promise.all(J.map(({ p }) => p.locator('[data-acao="pedido-rolar"]').waitFor()));
  await Promise.all(J.map(({ p }) => p.click('[data-acao="pedido-rolar"]')));
  await m.waitForFunction(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).combate.lista.every((x) => x.ini !== ''));
  await Promise.all(J.map(({ p }) => p.locator('#rolagem .fechar-x').click()));
  ok('os quatro rolam a iniciativa pedida ao mesmo tempo e todas entram na ordem');

  await darDano('Lia', 5);
  await ana.locator('.sv-pedidos', { hasText: '5 de dano' }).waitFor();
  await nuvemFora(J[0]);
  await ana.locator('.sv-placar', { hasText: 'Sem internet' }).waitFor();
  await foto(ana, 'jogador-sem-internet');
  await ana.click('[data-acao="pedido-aplicar"][data-v="tudo"]');
  await ana.reload();
  await abaMesa(ana);
  await ana.locator('.sv-placar', { hasText: 'Sem internet' }).waitFor();
  await nuvemVolta(J[0]);
  await m.locator('#mv-rolagens .mv-pedido li', { hasText: 'Lia' }).filter({ hasText: 'levou 5' }).waitFor(LONGE);
  await m.locator('.mv-pessoa', { hasText: 'PV 25/30' }).waitFor({ state: 'attached' });
  await ana.locator('.sv-placar', { hasText: 'Sem internet' }).waitFor({ state: 'detached', ...LONGE });
  ok('a jogadora responde sem internet, fecha o app, e a resposta chega quando a rede volta');

  await nuvemFora(M);
  await m.locator('.mv', { hasText: 'Sem internet' }).waitFor();
  await darDano('Thorin', 7);
  await m.reload();
  await nuvemVolta(M);
  await abaMesa(bia);
  await bia.locator('.sv-pedidos', { hasText: '7 de dano' }).waitFor(LONGE);
  await m.locator('.mv h2 small', { hasText: '4 jogadores' }).waitFor();
  ok('o mestre pede sem internet, fecha o app, e o pedido chega depois; ninguém some da lista');

  for (const [i, nome] of nomes.entries()) { const c = m.locator('.mm-linha, .m-comb').filter({ hasText: nome }).locator('.m-ini'); await c.fill(String(18 - i * 2)); await c.press('Enter'); }
  await m.locator('[data-m="comecar"]').first().click();
  await caio.getByText('Vez de Lia').first().waitFor();
  await M.ctx.setOffline(true);
  for (let i = 0; i < 3; i++) await m.locator('[data-m="proximo"]').first().click();
  await m.waitForTimeout(3000);
  await M.ctx.setOffline(false);
  await duda.getByText('É a sua vez').first().waitFor(LONGE);
  ok('turnos passados com o mestre sem internet chegam todos de uma vez');

  await J[3].ctx.setOffline(true);
  await abaSessao(duda);
  await duda.locator('[data-acao="sessao-sair"]').evaluate((b) => b.click());
  await duda.locator('dialog[open] button', { hasText: 'Sair' }).last().click();
  await duda.getByText('Você saiu da sessão').first().waitFor();
  await entrar(duda, codigo);
  await duda.getByText('Sem internet. Conecte o aparelho').first().waitFor();
  await J[3].ctx.setOffline(false);
  await m.locator('.mv h2 small', { hasText: '3 jogadores' }).waitFor(LONGE);
  await entrar(duda, codigo);
  await duda.locator('.sv-placar', { hasText: 'Rodada' }).waitFor();
  ok('sair sem internet avisa na hora; entrar sem internet explica, e depois entra');

  await M.ctx.setOffline(true);
  if (!(await m.locator('.mv details').evaluate((d) => d.open))) await m.click('.mv summary'); // recolhida depois de recarregar
  await m.click('[data-m="vivo-encerrar"]');
  await m.click('#cf-sim');
  await m.waitForTimeout(3000);
  await M.ctx.setOffline(false);
  await ana.getByText('A sessão terminou').first().waitFor(LONGE);
  await m.waitForTimeout(2000);
  for (const c of ['salas', 'codigos', `salas/${sala}/jogadores`, `salas/${sala}/estado`, `salas/${sala}/avisos`, `salas/${sala}/rolagens`, `salas/${sala}/segredos`]) assert.deepEqual(await admin(c), {}, `sobrou algo em ${c}`);
  ok('encerrar sem internet apaga tudo da nuvem quando ela volta');
});
