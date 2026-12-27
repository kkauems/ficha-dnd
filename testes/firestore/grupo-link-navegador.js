// Ficha por link de leitura no Grupo do mestre: juntar ao cartão que já existia, seguir a ficha e o link desligado.
// Uso: node testes/firestore/grupo-link-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, login } = require('./apoio-navegador.js');

const campanha = { id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia', jogador: 'Ana', notas: 'segredo do mestre' }] };

roteiro('grupo-link', async ({ mestre, jogador, ok, foto, assert, APP }) => {
  const ana = await jogador('ana', 'Lia Costa', 20);
  await login(ana.p, 'ana@exemplo.com');
  const token = await ana.p.evaluate(async () => {
    const [{ links }, { fichaPublica }, { ficha }] = await Promise.all([import('./js/nuvem/firebase.js'), import('./js/nuvem/sincronia.js'), import('./js/nucleo/estado.js')]);
    return (await links.gravar(ficha.id, fichaPublica(ficha))).token;
  });
  const { p: m } = await mestre(campanha);
  await m.evaluate((t) => { location.hash = `#ver=${t}`; }, token);
  await m.locator('#visor-paginas .pd-nome-v', { hasText: 'Lia Costa' }).first().waitFor();
  await m.click('[data-acao="visor-vista"][data-vista="app"]');
  await m.locator('#visor-app.pronto').waitFor();
  assert.equal(await m.frameLocator('#visor-app iframe').locator('.vista h1').innerText(), 'Lia Costa');
  await foto(m, 'link-no-app');
  await m.click('[data-acao="visor-copia"]');
  const cartao = (nome) => m.locator('.m-pj').filter({ has: m.locator('summary', { hasText: nome }) });
  await cartao('Lia Costa').locator('.previa .im-pagina').first().waitFor();
  ok('o link abre em PDF e no app, entra no grupo e a ficha aparece no cartão');

  await cartao('Lia Costa').locator('[data-m-juntar]').selectOption('pLia');
  await m.click('#cf-sim');
  const lerPjs = () => m.evaluate(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).pjs);
  await m.waitForFunction(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).pjs.length === 1);
  const [pj] = await lerPjs();
  assert.deepEqual([pj.uid, pj.nome, pj.jogador, pj.notas, pj.pvMax, pj.link], ['pLia', 'Lia Costa', 'Ana', 'segredo do mestre', '20', token]);
  await foto(m, 'link-juntado');
  ok('juntar ao cartão que já existia mantém jogador e notas');

  await ana.p.evaluate(async (t) => {
    const [{ links }, { fichaPublica }, { ficha }] = await Promise.all([import('./js/nuvem/firebase.js'), import('./js/nuvem/sincronia.js'), import('./js/nucleo/estado.js')]);
    Object.assign(ficha.pv, { atual: 9, max: 31 });
    await links.atualizar(t, fichaPublica(ficha));
  }, token);
  await cartao('Lia Costa').locator('[data-vista="app"]').click();
  await m.locator('#visor-app.pronto').waitFor();
  assert.equal(await m.frameLocator('#visor-app iframe').locator('.vis-num b').first().innerText(), '9/31');
  assert.equal((await lerPjs())[0].pvMax, '31');
  // Fechar uma janela de dentro da ficha não pode fechar a ficha (o histórico do quadro é só dele).
  const dentro = m.frameLocator('#visor-app iframe');
  await dentro.locator('.vista [data-acao="termo"]:visible').first().click();
  await dentro.locator('dialog[open]').waitFor();
  await m.keyboard.press('Escape');
  await dentro.locator('dialog[open]').waitFor({ state: 'detached' });
  await m.waitForTimeout(400);
  assert.equal(await m.locator('#visor-app.pronto iframe').count(), 1);
  await m.click('#visor .fechar-x');
  ok('abrir de novo traz a versão de agora e atualiza os números do cartão');

  await ana.p.evaluate(async (t) => (await import('./js/nuvem/firebase.js')).links.desligar(t), token);
  await cartao('Lia Costa').locator('[data-vista="app"]').click();
  await m.getByText('O link desta ficha foi desligado').first().waitFor();
  await m.locator('#visor-app.pronto').waitFor();
  assert.equal(await m.frameLocator('#visor-app iframe').locator('.vis-num b').first().innerText(), '9/31');
  await m.click('#visor .fechar-x');
  await cartao('Lia Costa').locator('[data-k="ca"]').waitFor();
  assert.equal((await lerPjs())[0].notas, 'segredo do mestre');
  ok('link desligado: abre a última que chegou, e os números voltam a ser do mestre');
});
