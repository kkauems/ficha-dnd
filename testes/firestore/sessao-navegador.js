// Sessão ao vivo de ponta a ponta: um mestre e três jogadores em navegadores separados, contra os emuladores
// do Firebase (nada vai para o projeto de verdade). Como preparar: ferramentas/testar-regras.md
// Uso: node testes/firestore/sessao-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, abaMesa, entrar, abrirSessao } = require('./apoio-navegador.js');

roteiro('sessao', async ({ mestre, jogador, admin, ok, foto, assert, APP }) => {
  const { p: m } = await mestre({ id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia', jogador: 'Ana', perc: '9' }, { uid: 'pTho', nome: 'Thorin' }] });
  const abrirPainel = async (nome) => { await m.locator('.mm-card, .m-info').filter({ hasText: nome }).first().click(); };
  const codigo = await abrirSessao(m);
  assert.match(codigo, /^[A-Z]{4}$/);
  ok(`mestre entrou com a conta e abriu a sessão ${codigo}`);

  const [ana, bia, caio] = await Promise.all([jogador('ana', 'Lia', 20), jogador('bia', 'Thorin Escudo', 30), jogador('caio', 'Caio', 8)]);
  await abaSessao(ana.p);
  await foto(ana.p, 'jogador-entrar');
  await entrar(ana.p, 'abc');
  await ana.p.getByText('O código tem 4 letras.').first().waitFor();
  await entrar(ana.p, codigo === 'BBBB' ? 'CCCC' : 'BBBB');
  await ana.p.getByText('Não encontrei essa sessão').first().waitFor();
  await entrar(ana.p, codigo.toLowerCase());
  await ana.p.getByText('Fora de combate').first().waitFor();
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
  await ana.p.getByText('Vez de Nobre pálido').first().waitFor();
  await ana.p.getByText('Você é o próximo.').first().waitFor();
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
  await abaMesa(ana.p);
  await ana.p.fill('#pv-qtd', '12'); await ana.p.click('[data-acao="dano"]');
  await m.locator('.mv-pessoa', { hasText: 'PV 8/20' }).waitFor();
  await bia.p.locator('.sv-linha', { hasText: 'Lia' }).filter({ hasText: '8/20' }).first().waitFor();
  ok('dano na ficha da Lia chega ao mestre e ao outro jogador');
  await ana.p.click('nav.abas [data-grupo="acoes"]'); // fora da Mesa, a faixa volta

  await inimigo('Assassino', 78);
  await m.getByText('entrou escondido dos jogadores').first().waitFor();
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
  await ana.p.getByText('Vez de Thorin').first().waitFor({ timeout: 40000 });
  ok('a internet da Lia cai no meio e, quando volta, a mesa se atualiza sozinha');

  await m.locator('.m-ini').first().focus();
  await m.keyboard.type('9');
  await abaMesa(ana.p);
  await ana.p.fill('#pv-qtd', '1'); await ana.p.click('[data-acao="cura"]');
  await m.waitForTimeout(2500);
  assert.ok(await m.evaluate(() => document.activeElement.classList.contains('m-ini')), 'o campo perdeu o foco');
  await m.keyboard.press('Tab');
  await m.locator('.mv-pessoa', { hasText: 'PV 9/20' }).waitFor();
  ok('dado novo não tira o mestre do campo que ele está digitando');

  await Promise.all([m.reload(), ana.p.reload()]);
  await m.locator('.mv h2 small', { hasText: codigo }).waitFor();
  await m.locator('.mv h2 small', { hasText: '2 jogadores' }).waitFor();
  await ana.p.click('nav.abas [data-grupo="acoes"]');
  await ana.p.locator('.sv-faixa').waitFor();
  ok('mestre e jogadora recarregam a página e voltam para a sessão');

  await abaMesa(ana.p);
  await ana.p.fill('#pv-qtd', '9'); await ana.p.click('[data-acao="dano"]');
  await m.locator('.mv-pessoa', { hasText: 'PV 0/20' }).waitFor({ state: 'attached' });
  await ana.p.fill('#pv-qtd', '9'); await ana.p.click('[data-acao="cura"]');
  await m.locator('.mv-pessoa', { hasText: 'PV 9/20' }).waitFor({ state: 'attached' });
  await m.locator('[data-m="encerrar"]').first().click();
  assert.match(await m.inputValue('#fc-texto'), /Lia/);
  await m.click('[data-m="encerrar-anotando"]');
  await ana.p.locator('.sv-faixa').waitFor({ state: 'hidden' });
  ok('quem caiu a 0 PV durante o combate entra no registro do Diário, mesmo já de pé');

  if (!(await m.locator('.mv details').evaluate((d) => d.open))) await m.click('.mv summary');
  await m.click('.mv-pessoa:has-text("Thorin Escudo") [data-m="vivo-remover"]');
  await m.click('#cf-sim');
  await abaSessao(bia.p);
  await bia.p.locator('#sv-codigo').waitFor();
  await entrar(bia.p, codigo);
  await bia.p.getByText('O mestre fechou a entrada').first().waitFor();
  await m.uncheck('[data-m-vivo="entrada"]');
  await caio.p.waitForTimeout(800);
  await abaSessao(caio.p);
  await entrar(caio.p, codigo);
  await caio.p.getByText('O mestre fechou a entrada').first().waitFor();
  ok('quem foi tirado não volta, e com a entrada fechada ninguém novo entra');

  await m.click('[data-m="vivo-encerrar"]');
  await m.click('#cf-sim');
  await m.getByText('Ver o Diário').first().waitFor();
  await ana.p.getByText('A sessão terminou').first().waitFor();
  await ana.p.waitForTimeout(800);
  for (const c of ['salas', 'codigos', `salas/${sala}/jogadores`, `salas/${sala}/estado`]) assert.deepEqual(await admin(c), {}, `sobrou algo em ${c}`);
  const antes = await ana.p.evaluate(async () => (await import('./js/nucleo/estado.js')).ficha.pv.atual);
  assert.equal(antes, 9);
  ok('encerrar avisa os jogadores, apaga tudo da nuvem e não mexe na ficha de ninguém');
});
