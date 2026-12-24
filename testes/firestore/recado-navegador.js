// Recado secreto na sessão ao vivo: um jogador manda, só o mestre lê, e o "lido" volta, contra os emuladores.
// Uso: node testes/firestore/recado-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, abaMesa, entrar, abrirSessao } = require('./apoio-navegador.js');

const SEGREDO = 'Quero roubar a bolsa dele sem ninguém ver';

roteiro('recado', async ({ mestre, jogador, admin, ok, foto, assert }) => {
  const [{ p: m }, { p: ana }, { p: bia }] = await Promise.all([
    mestre({ id: 't1', nome: 'Mina Perdida', pjs: [], combate: { lista: [] } }),
    jogador('ana', 'Lia', 40), jogador('bia', 'Bruno', 30),
  ]);
  const codigo = await abrirSessao(m);
  for (const p of [ana, bia]) { await abaSessao(p); await entrar(p, codigo); await abaMesa(p); }

  await ana.click('[data-acao="recado-abrir"]');
  await ana.fill('#recado-texto', SEGREDO);
  await ana.click('[data-acao="recado-mandar"]');
  await ana.locator('#recado-lista li', { hasText: 'Enviado' }).waitFor();
  const cartao = m.locator('.mv-recados');
  await cartao.locator('.mv-recado', { hasText: SEGREDO }).waitFor();
  await foto(m, 'mestre-recado');
  ok('o recado chega ao mestre');

  assert.ok(!(await bia.locator('body').innerText()).includes('bolsa'));
  assert.ok(!JSON.stringify(await admin(`salas`)).includes('bolsa'));
  const sala = await m.evaluate(() => JSON.parse(localStorage.getItem('ficha-dnd:sessao-mestre')).sala);
  for (const col of ['estado', 'rolagens', 'avisos', 'jogadores']) assert.ok(!JSON.stringify(await admin(`salas/${sala}/${col}`)).includes('bolsa'), col);
  assert.ok(JSON.stringify(await admin(`salas/${sala}/segredos`)).includes('bolsa'));
  ok('o texto só fica no documento que o mestre e quem mandou leem');

  await cartao.locator('[data-m="vivo-recado"]').click();
  await ana.locator('#recado-lista li', { hasText: 'O mestre leu' }).waitFor();
  await foto(ana, 'jogador-recado');
  assert.equal(await bia.locator('#recado-lista li').count(), 0);
  ok('o mestre marca como lido e quem mandou fica sabendo');

  await m.reload(); await m.waitForSelector('#painel > *');
  await cartao.locator('summary', { hasText: 'Já lidos (1)' }).waitFor();
  assert.equal(await cartao.locator('[data-m="vivo-recado"]').count(), 0);
  ok('reabrir o app não traz o recado como novo');
});
