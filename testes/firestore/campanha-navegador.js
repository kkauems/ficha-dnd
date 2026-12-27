// Fichas ligadas à campanha: o mestre e duas jogadoras (uma sem conta, outra com conta Google em dois aparelhos).
// Uso: node testes/firestore/campanha-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaMesa, abaSessao, entrar, irParaOFundo, login } = require('./apoio-navegador.js');

const campanha = { id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia', jogador: 'Ana', notas: 'segredo do mestre' }] };
const grupo = (m) => m.click('nav.abas [data-id="grupo"]');

roteiro('campanha', async ({ mestre, jogador, admin, ok, foto, assert, APP }) => {
  const { p: m } = await mestre(campanha);
  await grupo(m);
  // No computador os cartões ficam ao lado: o convite abre pelo título dele.
  const verConvite = async () => { if (await m.locator('.mv.recolhido').count()) await m.locator('.mv > h2 .h2-titulo').click(); };
  await verConvite();
  await m.click('.mv [data-acao="nuvem-entrar"]');
  await m.click('[data-m="convite-criar"]');
  const codigo = (await m.locator('.mv-codigo').innerText()).trim();
  const lerCamp = () => m.evaluate(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')));
  const { sala } = (await lerCamp()).mesa;
  assert.match(sala, /^campanha-[a-z2-7]{24}$/);
  await foto(m, 'convite-mestre');
  ok(`o mestre criou o convite da campanha, com o código ${codigo}`);

  const [ana, bia] = await Promise.all([jogador('ana', 'Lia', 20), jogador('bia', 'Thorin', 30)]);
  await abaSessao(ana.p);
  await entrar(ana.p, codigo);
  await ana.p.getByText('Convite: Mina Perdida').first().waitFor();
  assert.deepEqual(await admin(`salas/${sala}/fichas`), {}, 'a ficha saiu antes do sim');
  await foto(ana.p, 'convite-jogadora');
  await ana.p.click('[data-acao="campanha-aceitar"]');
  await ana.p.getByText('Ficha de Lia entregue ao mestre agora há pouco.').first().waitFor();
  ok('sem conta, a jogadora digita o código, vê o que o mestre vai receber e só então manda a ficha');

  // Sem reabrir nem tocar em nada: a tela do mestre lê sozinha.
  await m.locator('.m-pj', { hasText: 'PV 20/20' }).waitFor({ timeout: 45000 });
  await m.getByText('Chegou a ficha de Lia').first().waitFor();
  ok('a ficha chega ao mestre sem reabrir o app, com aviso');

  const cartao = (nome) => m.locator('.m-pj').filter({ has: m.locator('summary', { hasText: nome }) });
  const abrirCartao = async (nome) => { if (!(await cartao(nome).locator('details').first().evaluate((d) => d.open))) await cartao(nome).locator('summary').first().click(); };
  const atualizar = async () => { await m.evaluate(async () => { await (await import('./js/mestre/convite.js')).atualizar(true); }); };
  await atualizar();
  const pj = (await lerCamp()).pjs[0];
  assert.equal(pj.pvMax, '20'); assert.equal(pj.ca, '10'); assert.equal(pj.jogador, 'Ana'); assert.equal(pj.notas, 'segredo do mestre');
  await foto(m, 'fichas-mestre');
  await abrirCartao('Lia');
  await foto(m, 'cartao-ligado');
  await cartao('Lia').locator('[data-m="ficha-abrir"]').click();
  await m.locator('#visor-app.pronto').waitFor();
  const dentro = m.frameLocator('#visor-app iframe');
  assert.equal(await m.innerText('#visor-titulo'), 'Ficha de Lia');
  assert.equal(await dentro.locator('#topo-nome').innerText(), 'Lia');
  assert.equal(await dentro.locator('#topo-pv').innerText(), '20/20');
  assert.equal(await dentro.locator('[data-acao="dano"]').isVisible(), false);
  await dentro.locator('nav.abas [data-grupo="personagem"]').click();
  assert.ok(await dentro.locator('[data-campo="nome"]').first().evaluate((el) => el.readOnly));
  await foto(m, 'ficha-no-app');
  assert.equal(await m.locator('[data-acao="visor-copia"]').isVisible(), false);
  await m.locator('#visor .fechar-x').click();
  ok('o mestre vê a ficha inteira, e o cartão do Grupo pega os números sem perder jogador e notas; aberta, ela só se lê');

  await abaMesa(ana.p);
  await ana.p.fill('#pv-qtd', '7'); await ana.p.click('[data-acao="dano"]');
  await ana.p.waitForTimeout(700); // a gravação da ficha espera a pessoa parar de mexer
  await irParaOFundo(ana.p);
  await m.waitForTimeout(500);
  await atualizar();
  await cartao('PV 13/20').waitFor();
  ok('a ficha muda e a versão nova chega ao mestre');

  // Bia entra com a conta Google e usa o link.
  await login(bia.p, 'bia@exemplo.com');
  await bia.p.goto(`${APP}#campanha=${sala}.${encodeURIComponent('Mina Perdida')}`);
  await bia.p.click('[data-acao="campanha-aceitar"]');
  await bia.p.getByText('Ficha de Thorin entregue ao mestre').first().waitFor();
  const outro = await jogador('bia no computador', 'Rascunho', 5);
  await login(outro.p, 'bia@exemplo.com');
  await outro.p.waitForFunction(() => (JSON.parse(localStorage.getItem('ficha-dnd:mesas')) || []).length === 1);
  await abaSessao(outro.p);
  await outro.p.getByText('Ficha de Thorin').first().waitFor();
  await atualizar();
  await m.getByText('2 fichas ligadas').waitFor({ state: 'attached' });
  await cartao('Thorin').waitFor();
  assert.equal((await lerCamp()).pjs[1].nome, 'Thorin');
  ok('com conta Google, o link funciona e a campanha aparece também no outro aparelho da pessoa');

  await m.click('nav.abas [data-id="combate"], nav.abas [data-id="sessao"]');
  const parte = m.locator('[data-m="mesa-parte"][data-id="sessao"]'); // no computador, a sessão fica numa das partes da mesa
  if (await parte.count()) await parte.click();
  // Ana já está com o app aberto na aba Sessão: o cartão aparece e some sem reabrir nada.
  await abaSessao(ana.p);
  await m.click('[data-m="vivo-abrir"]');
  await m.locator('.mv-codigo').waitFor();
  await ana.p.getByText('Mina Perdida está com sessão aberta').waitFor({ timeout: 45000 });
  await foto(ana.p, 'campanha-sessao-aberta');
  await m.click('[data-m="vivo-encerrar"]');
  await m.click('#cf-sim');
  await ana.p.locator('.sv-aberta').waitFor({ state: 'detached', timeout: 45000 });
  await m.click('[data-m="vivo-abrir"]');
  await m.locator('.mv-codigo').waitFor();
  await abaMesa(ana.p);
  await ana.p.locator('.sv-aberta [data-acao="campanha-sessao"]').waitFor({ timeout: 45000 });
  await foto(ana.p, 'campanha-sessao-mesa');
  await ana.p.locator('.sv-aberta [data-acao="campanha-sessao"]').click();
  await ana.p.getByText('Fora de combate').first().waitFor();
  await m.locator('.mv-pessoa', { hasText: 'PV 13/20' }).waitFor();
  assert.equal(await m.locator('.mv-pessoa select').count(), 0);
  ok('quando o mestre abre a sessão, quem é da campanha entra com um toque, já ligada ao cartão certo');
  await m.click('[data-m="vivo-encerrar"]');
  await m.click('#cf-sim');
  await abaSessao(ana.p);
  await ana.p.locator('#sv-codigo').waitFor();

  await grupo(m);
  await abrirCartao('Lia');
  await cartao('Lia').locator('[data-m="ficha-soltar"]').click();
  await m.click('#cf-sim');
  await cartao('Lia').locator('[data-m="ficha-abrir"]').waitFor({ state: 'detached' });
  await abaMesa(ana.p);
  await ana.p.fill('#pv-qtd', '1'); await ana.p.click('[data-acao="cura"]');
  await ana.p.waitForTimeout(700);
  await irParaOFundo(ana.p);
  await ana.p.getByText('não recebe mais a sua ficha').first().waitFor();
  assert.equal(await ana.p.evaluate(() => localStorage.getItem('ficha-dnd:mesas')), null);
  await ana.p.goto(`${APP}#campanha=${sala}.Mina`);
  await ana.p.click('[data-acao="campanha-aceitar"]');
  await ana.p.getByText('não está aceitando novas fichas').first().waitFor();
  assert.equal((await lerCamp()).pjs[0].nome, 'Lia');
  ok('quem foi tirado para de mandar, não volta pelo link, e o cartão do Grupo fica');

  await bia.p.reload();
  await abaSessao(bia.p);
  await bia.p.click('[data-acao="campanha-sair"]');
  await bia.p.click('#cf-sim');
  await bia.p.getByText('não recebe mais a sua ficha').first().waitFor();
  assert.deepEqual(await admin(`salas/${sala}/fichas`), {});
  await verConvite();
  if (!(await m.locator('details[data-chave="convite"]').evaluate((d) => d.open))) await m.click('details[data-chave="convite"] summary');
  await m.click('[data-m="convite-desligar"]');
  await m.click('#cf-sim');
  await m.locator('[data-m="convite-criar"]').waitFor();
  for (const c of ['salas', 'codigos', `salas/${sala}/jogadores`, `salas/${sala}/estado`]) assert.deepEqual(await admin(c), {}, `sobrou algo em ${c}`);
  assert.equal(await bia.p.evaluate(async () => (await import('./js/nucleo/estado.js')).ficha.nome), 'Thorin');
  ok('a jogadora sai e o mestre para de receber: nada fica na nuvem, e as fichas continuam iguais');
});
