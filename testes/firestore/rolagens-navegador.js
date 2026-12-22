// Rolagens na sessão ao vivo: as da mesa, as secretas do jogador e as do mestre, contra os emuladores.
// Uso: node testes/firestore/rolagens-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, entrar, abrirSessao } = require('./apoio-navegador.js');

/** Os próximos dados desta pessoa saem com este valor (no d20). */
const viciar = (p, valor) => p.evaluate((v) => {
  globalThis.sorteioDeVerdade ??= crypto.getRandomValues.bind(crypto);
  crypto.getRandomValues = v ? (a) => { a.fill(v - 1); return a; } : globalThis.sorteioDeVerdade;
}, valor);
const rolar = (p, titulo) => p.evaluate(async (t) => (await import('./js/dados-rolagem/rolagem.js')).abrirRolagem({ tipo: 'd20', categoria: 'resist', titulo: t, bonus: 5 }), titulo);
const fechar = (p) => p.locator('#rolagem .fechar-x').click();

roteiro('rolagens', async ({ mestre, jogador, admin, ok, foto, assert }) => {
  const [{ p: m }, { p: ana }, { p: bia }] = await Promise.all([
    mestre({ id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia' }, { uid: 'pTho', nome: 'Thorin' }] }),
    jogador('ana', 'Lia', 20), jogador('bia', 'Thorin', 30),
  ]);
  await rolar(ana, 'Antes da sessão');
  assert.equal(await ana.locator('#rl-quem').isVisible(), false);
  await fechar(ana);
  const codigo = await abrirSessao(m);
  for (const p of [ana, bia]) { await abaSessao(p); await entrar(p, codigo); await p.getByText('Fora de combate').first().waitFor(); }
  const sala = (await admin('salas')).documents[0].name.split('/').pop();
  const nuvem = async (colecao) => JSON.stringify((await admin(`salas/${sala}/${colecao}`)).documents || []);
  assert.equal(await m.locator('#mv-rolagens .sv-rolagens').count(), 0);
  ok('fora da sessão não há "Quem vê", e a lista do mestre começa vazia');

  await viciar(ana, 10);
  await rolar(ana, 'Percepção');
  assert.equal(await ana.locator('#rl-quem [aria-pressed="true"]').innerText(), 'Mesa toda');
  await foto(ana, 'rolagem-jogador');
  await fechar(ana);
  await bia.locator('.sv-rolagens li', { hasText: 'Percepção' }).filter({ hasText: 'Lia' }).filter({ hasText: '15' }).waitFor();
  await m.locator('#mv-rolagens li', { hasText: 'Percepção' }).waitFor();
  assert.ok(!(await nuvem('rolagens')).includes('Antes da sessão'));
  ok('a rolagem da Lia chega ao outro jogador e ao mestre; a de antes da sessão, não');

  await ana.click('#sv-quem [data-v="segredo"]');
  await rolar(ana, 'Enganação');
  assert.equal(await ana.locator('#rl-quem [aria-pressed="true"]').innerText(), 'Só o mestre');
  await fechar(ana);
  await m.locator('#mv-rolagens li', { hasText: 'Enganação' }).filter({ hasText: 'secreta' }).waitFor();
  await ana.locator('.sv-rolagens li', { hasText: 'só o mestre vê' }).waitFor();
  await bia.waitForTimeout(500);
  assert.equal(await bia.getByText('Enganação').count(), 0);
  assert.ok(!(await nuvem('rolagens')).includes('Enganação') && (await nuvem('segredos')).includes('Enganação'));
  ok('a secreta da Lia só o mestre recebe');

  await rolar(ana, 'Intuição');
  await ana.click('#rl-quem [data-v="mesa"]');
  await fechar(ana);
  await bia.locator('.sv-rolagens li', { hasText: 'Intuição' }).waitFor();
  assert.ok(!(await nuvem('segredos')).includes('Intuição'));
  ok('trocar para "Mesa toda" na janela mostra aquela rolagem');

  await m.click('#chip-dados');
  assert.equal(await m.locator('#dd-quem [aria-pressed="true"]').innerText(), 'Só eu');
  await m.fill('#dd-expr', '3d6+2');
  await m.click('[data-acao="dd-rolar"]');
  await m.waitForTimeout(1200);
  assert.ok(!(await nuvem('rolagens')).includes('3d6') && !(await nuvem('segredos')).includes('3d6'));
  await m.click('#rl-quem [data-v="mesa"]');
  await foto(m, 'rolagem-mestre');
  await fechar(m);
  await bia.locator('.sv-rolagens li', { hasText: 'Mestre' }).filter({ hasText: '3d6+2' }).waitFor();
  ok('a do mestre nasce só dele, sem sair do aparelho, e vai à mesa quando ele escolhe');

  await viciar(bia, 20);
  await rolar(bia, 'Resistência de Constituição');
  await fechar(bia);
  await m.locator('#mv-rolagens li.nat20', { hasText: 'Constituição' }).waitFor();
  await viciar(ana, 1);
  await ana.click('#sv-quem [data-v="segredo"]');
  await rolar(ana, 'Furtividade');
  await fechar(ana);
  await m.locator('#mv-rolagens li.nat1', { hasText: 'Furtividade' }).waitFor();
  await foto(m, 'mestre-rolagens');
  await foto(ana, 'jogador-rolagens');
  await ana.locator('.sv-rolagens').scrollIntoViewIfNeeded();
  await foto(ana, 'jogador-rolagens-lista');
  const fatos = () => m.evaluate(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).diario.flatMap((d) => d.fatos.map((f) => f.texto)));
  await m.waitForFunction(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).diario.some((d) => d.fatos.length));
  await Promise.all([m.reload(), ana.reload()]);
  await m.locator('#mv-rolagens li', { hasText: 'Constituição' }).waitFor();
  await ana.locator('.sv-rolagens li', { hasText: 'Furtividade' }).waitFor();
  await m.locator('#mv-rolagens li', { hasText: 'Furtividade' }).waitFor();
  assert.deepEqual(await fatos(), ['Thorin: 20 natural em Resistência de Constituição, total 25']);
  ok('o 20 natural entra no Diário uma vez, a secreta fica fora, e tudo volta ao reabrir o app');

  await m.evaluate(async () => { const { M } = await import('./js/mestre/estado.js'); M.aba = 'grupo'; M.ctx.render(); });
  await viciar(bia, 7);
  await rolar(bia, 'Atletismo');
  await fechar(bia);
  await m.locator('.toast', { hasText: 'Thorin: Atletismo, 12' }).waitFor();
  ok('com o cartão fora da tela, o mestre recebe um aviso');

  await bia.evaluate(async () => { const e = await import('./js/nucleo/estado.js'); e.definirFicha({ ...structuredClone(e.ficha), id: 'outra', nome: 'Outra' }); e.desenhar(); });
  await rolar(bia, 'De outra ficha');
  assert.equal(await bia.locator('#rl-quem').isVisible(), false);
  await fechar(bia);
  await bia.waitForTimeout(900);
  assert.ok(!(await nuvem('rolagens')).includes('De outra ficha'));
  ok('rolagem de uma ficha que não está na sessão não é mandada');

  await abaSessao(bia);
  await bia.locator('[data-acao="sessao-sair"]').evaluate((b) => b.click());
  await bia.locator('dialog[open] button', { hasText: 'Sair' }).last().click();
  await ana.locator('.sv-rolagens li', { hasText: 'Thorin' }).first().waitFor({ state: 'detached' });
  assert.ok(!(await nuvem('rolagens')).includes('Thorin'));
  ok('quem sai leva as próprias rolagens');
});
