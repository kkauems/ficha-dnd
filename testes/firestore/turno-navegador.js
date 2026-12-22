// O turno do jogador na sessão ao vivo: andar no mapa, marcar ações e terminar o turno, contra os emuladores.
// Uso: node testes/firestore/turno-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, abaMesa, entrar, abrirSessao, ate } = require('./apoio-navegador.js');

const mon = (uid, nome) => ({ uid, tipo: 'mon', ref: '', srd: '', nome, ini: 10, desIni: 0, ca: '13', pv: 20, pvMax: 20, cond: [] });
const pj = (uid, ref, nome) => ({ uid, tipo: 'pj', ref, srd: '', nome, ini: 15, desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [] });

roteiro('turno', async ({ mestre, jogador, ok, foto, assert }) => {
  const [{ p: m }, { p: ana }] = await Promise.all([
    mestre({ id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia' }], combate: { vez: 'cLia', rodada: 1, mapa: { col: 12, lin: 8, fundo: '', nevoa: null, pecas: { cLia: [1, 1, 1], g1: [9, 5, 1] } }, lista: [pj('cLia', 'pLia', 'Lia'), mon('g1', 'Goblin')] } }),
    jogador('ana', 'Lia', 40),
  ]);
  const codigo = await abrirSessao(m);
  await abaSessao(ana); await entrar(ana, codigo);
  await abaMesa(ana);
  const combate = () => m.evaluate(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).combate);
  const tocarCasa = async (x, y) => {
    await ana.click('[data-acao="sessao-mapa-mover"]');
    const q = ana.locator('.sv-mapa .mapa-quadro');
    await q.scrollIntoViewIfNeeded();
    const b = await q.boundingBox();
    await ana.mouse.click(b.x + (b.width * (x + 0.5)) / 12, b.y + (b.height * (y + 0.5)) / 8);
  };
  const fechar = async () => { for (const t of await ana.locator('.aviso-turno').all()) await t.click().catch(() => {}); };
  await ana.locator('.sv-turno').waitFor();
  await fechar();

  // O mestre deixa o Goblin noutra casa sem confirmar: isso não pode ir junto com a jogada.
  await m.evaluate(async () => { const { M } = await import('./js/mestre/estado.js'); M.camp.combate.mapa.pecas.g1 = [10, 6, 1]; (await import('./js/mestre/dados.js')).salvarCamp(); });
  await tocarCasa(3, 2);
  await ana.locator('.sv-mov', { hasText: '6 m' }).waitFor();
  await m.waitForFunction(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).combate.mapa.pecas.cLia.join() === '3,2,1');
  await ate(ana, async () => (await import('./js/sessao/mapa-jogador.js')).MAPA.dados.mapa.pecas.cLia.join() === '3,2,1');
  await ana.locator('.sv-mapa .mapa-peca.pj:not(.pendente)[style*="--x:3;--y:2"]').waitFor();
  assert.equal(await ana.locator('.sv-mov-aviso').count(), 0);
  await foto(ana, 'turno');
  assert.equal(await ana.evaluate(async () => (await import('./js/sessao/mapa-jogador.js')).MAPA.dados.mapa.pecas.g1.join()), '9,5,1');
  assert.deepEqual((await combate()).publicado.pecas.cLia, [3, 2, 1]);
  assert.deepEqual((await combate()).mapa.pecas.g1, [10, 6, 1]);
  await m.locator('[data-m="mapa-publicar"]').first().click();
  await ate(ana, async () => (await import('./js/sessao/mapa-jogador.js')).MAPA.dados.mapa.pecas.g1.join() === '10,6,1');
  assert.deepEqual((await combate()).mapa.pecas.cLia, [3, 2, 1]);
  ok('na própria vez a jogadora anda no mapa, sem levar o rascunho do mestre, e confirmar não desfaz a jogada');

  await ana.locator('.toast').first().waitFor().catch(() => {});
  await tocarCasa(11, 7);
  await ana.getByText('Longe demais').first().waitFor();
  assert.deepEqual((await combate()).mapa.pecas.cLia, [3, 2, 1]);
  await ana.click('[data-acao="sessao-mapa-mover"]');
  ok('não dá para passar do deslocamento');

  // Mestre fora do ar: a peça fica pendente na casa nova, com o motivo.
  await m.context().setOffline(true);
  await tocarCasa(4, 2);
  await ana.locator('.sv-mapa .mapa-peca.pendente[style*="--x:4;--y:2"]').waitFor();
  await ana.locator('.sv-mov-aviso', { hasText: 'ainda não recebeu' }).first().waitFor({ timeout: 20000 });
  await foto(ana, 'mover-pendente');
  await m.context().setOffline(false);
  await ana.locator('.sv-mapa .mapa-peca.pj:not(.pendente)[style*="--x:4;--y:2"]').waitFor({ timeout: 60000 });
  ok('sem o mestre, a peça fica pendente com o motivo, e anda quando ele volta');

  await ana.locator('.sv-comuns summary').click();
  await ana.locator('[data-acao="turno-comum"][data-v="esquivar"]').click();
  await ana.click('[data-acao="turno-fim"]');
  await m.locator('.mv-acao', { hasText: 'terminou o turno' }).waitFor();
  assert.ok((await m.locator('.mv-acao').innerText()).includes('Esquivar, andou 4,5 m'));
  await foto(m, 'mestre-fim');
  assert.equal((await combate()).vez, 'cLia');
  await m.locator('[data-m="vivo-fim"]:not([data-v])').click();
  await m.waitForFunction(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).combate.vez === 'g1');
  await ana.getByRole('heading', { name: 'Fora da sua vez' }).waitFor();
  ok('terminar o turno avisa o mestre, que confirma com um toque e a vez passa');
});
