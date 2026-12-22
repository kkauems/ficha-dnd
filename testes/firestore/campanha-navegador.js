// Fichas ligadas à campanha: o mestre e duas jogadoras (uma sem conta, outra com conta Google em dois aparelhos).
// Uso: node testes/firestore/campanha-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, entrar } = require('./apoio-navegador.js');

const campanha = { id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia', jogador: 'Ana', notas: 'segredo do mestre' }] };
/** O app vai para o fundo do celular: é quando a ficha pendente sai sem esperar o minuto. */
const irParaOFundo = (p) => p.evaluate(() => {
  const ver = (value) => Object.defineProperty(document, 'visibilityState', { value, configurable: true });
  ver('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  ver('visible');
});
const grupo = (m) => m.click('nav.abas [data-id="grupo"]');

roteiro('campanha', async ({ mestre, jogador, admin, ok, foto, assert, APP }) => {
  const { p: m } = await mestre(campanha);
  await grupo(m);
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
  await ana.p.getByText('Ficha de Lia. Último envio: agora há pouco').first().waitFor();
  ok('sem conta, a jogadora digita o código, vê o que o mestre vai receber e só então manda a ficha');

  const atualizar = async () => { await m.evaluate(async () => { await (await import('./js/mestre/convite.js')).atualizar(true); }); };
  await atualizar();
  await m.locator('.mv-pessoa', { hasText: 'PV 20/20' }).waitFor();
  const pj = (await lerCamp()).pjs[0];
  assert.equal(pj.pvMax, '20'); assert.equal(pj.ca, '10'); assert.equal(pj.jogador, 'Ana'); assert.equal(pj.notas, 'segredo do mestre');
  await foto(m, 'fichas-mestre');
  await m.locator('.mv-pessoa [data-m="ficha-ver"]').click();
  await m.locator('#visor[open]').waitFor();
  assert.equal(await m.innerText('#visor-titulo'), 'Ficha de Lia');
  assert.ok(await m.locator('#visor-paginas > *').count());
  assert.equal(await m.locator('[data-acao="visor-copia"]').isVisible(), false);
  await m.locator('#visor .fechar-x').click();
  ok('o mestre vê a ficha inteira, e o cartão do Grupo pega os números sem perder jogador e notas');

  await ana.p.click('nav.abas [data-grupo="acoes"]');
  await ana.p.fill('#pv-qtd', '7'); await ana.p.click('[data-acao="dano"]');
  await ana.p.waitForTimeout(700); // a gravação da ficha espera a pessoa parar de mexer
  await irParaOFundo(ana.p);
  await m.waitForTimeout(500);
  await atualizar();
  await m.locator('.mv-pessoa', { hasText: 'PV 13/20' }).waitFor();
  ok('a ficha muda e a versão nova chega ao mestre');

  // Bia entra com a conta Google e usa o link.
  await bia.p.evaluate(() => localStorage.setItem('teste:email', 'bia@exemplo.com'));
  const login = async (p) => { await p.evaluate(async () => { const e = await import('./js/nucleo/estado.js'); e.irPara('ajustes'); }); await p.click('[data-acao="nuvem-entrar"]'); await p.getByText('Conectada como').first().waitFor(); };
  await login(bia.p);
  await bia.p.goto(`${APP}#campanha=${sala}.${encodeURIComponent('Mina Perdida')}`);
  await bia.p.click('[data-acao="campanha-aceitar"]');
  await bia.p.getByText('Ficha de Thorin. Último envio').first().waitFor();
  const outro = await jogador('bia no computador', 'Rascunho', 5);
  await outro.p.evaluate(() => localStorage.setItem('teste:email', 'bia@exemplo.com'));
  await login(outro.p);
  await outro.p.waitForFunction(() => (JSON.parse(localStorage.getItem('ficha-dnd:mesas')) || []).length === 1);
  await abaSessao(outro.p);
  await outro.p.getByText('Ficha de Thorin').first().waitFor();
  await atualizar();
  await m.locator('.mv h2 small', { hasText: '2' }).waitFor();
  await m.selectOption('.mv-pessoa:has-text("Thorin") select', 'novo');
  assert.equal((await lerCamp()).pjs[1].nome, 'Thorin');
  ok('com conta Google, o link funciona e a campanha aparece também no outro aparelho da pessoa');

  await m.click('nav.abas [data-id="combate"], nav.abas [data-id="sessao"]');
  await m.click('[data-m="vivo-abrir"]');
  await m.locator('.mv-codigo').waitFor();
  await m.waitForTimeout(500);
  await ana.p.reload();
  await ana.p.getByText('A sessão de Mina Perdida está aberta').first().waitFor();
  await ana.p.evaluate(async () => (await import('./js/nucleo/estado.js')).irPara('sessao'));
  await ana.p.locator('[data-acao="campanha-sessao"]').waitFor();
  await foto(ana.p, 'campanha-sessao-aberta');
  await ana.p.locator('.toast-acao', { hasText: 'Entrar' }).click();
  await ana.p.getByText('Fora de combate').first().waitFor();
  await m.locator('.mv-pessoa', { hasText: 'PV 13/20' }).waitFor();
  assert.equal(await m.locator('.mv-pessoa select').count(), 0);
  ok('quando o mestre abre a sessão, quem é da campanha entra com um toque, já ligada ao cartão certo');
  await m.click('[data-m="vivo-encerrar"]');
  await m.click('#cf-sim');
  await ana.p.locator('#sv-codigo').waitFor();

  await grupo(m);
  await m.locator('.mv-pessoa', { hasText: 'Lia' }).locator('[data-m="convite-tirar"]').click();
  await m.click('#cf-sim');
  await m.locator('.mv-pessoa', { hasText: 'Lia' }).waitFor({ state: 'detached' });
  await ana.p.click('nav.abas [data-grupo="acoes"]');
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
  if (!(await m.locator('details[data-chave="convite"]').evaluate((d) => d.open))) await m.click('details[data-chave="convite"] summary');
  await m.click('[data-m="convite-desligar"]');
  await m.click('#cf-sim');
  await m.locator('[data-m="convite-criar"]').waitFor();
  for (const c of ['salas', 'codigos', `salas/${sala}/jogadores`, `salas/${sala}/estado`]) assert.deepEqual(await admin(c), {}, `sobrou algo em ${c}`);
  assert.equal(await bia.p.evaluate(async () => (await import('./js/nucleo/estado.js')).ficha.nome), 'Thorin');
  ok('a jogadora sai e o mestre para de receber: nada fica na nuvem, e as fichas continuam iguais');
});
