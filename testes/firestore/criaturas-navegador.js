// Criatura atacando pela ficha dela e o que o jogador pode fazer no turno, contra os emuladores.
// Uso: node testes/firestore/criaturas-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, abaMesa, entrar, abrirSessao, ate } = require('./apoio-navegador.js');

const goblin = { uid: 'g1', tipo: 'mon', ref: '', srd: 'goblin', nome: 'Goblin', ini: 10, desIni: 2, ca: '15', pv: 7, pvMax: 7, cond: [] };
const lia = { uid: 'cLia', tipo: 'pj', ref: 'pLia', srd: '', nome: 'Lia', ini: 15, desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [] };

roteiro('criaturas', async ({ mestre, jogador, ok, foto, assert }) => {
  const [{ p: m }, { p: ana }] = await Promise.all([
    mestre({ id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia' }], combate: { vez: 'cLia', rodada: 1, lista: [lia, goblin] } }),
    jogador('ana', 'Lia', 40),
  ]);
  await ana.evaluate(async () => {
    const E = await import('./js/nucleo/estado.js');
    E.ficha.ataques.push({ uid: 'atk1', nome: 'Espada longa', atr: 'for', prof: true, bonus: 0, dano: '1d8', tipoDano: 'cortante', somarMod: true, bonusDano: 0 });
    E.salvarAgora(E.ficha); E.desenhar();
  });
  const codigo = await abrirSessao(m);
  await abaSessao(ana); await entrar(ana, codigo);
  await abaMesa(ana);

  await m.locator('[data-m="painel"][data-uid="g1"]').first().click();
  await m.locator('[data-m="atacar-abrir"]', { hasText: 'Cimitarra' }).click();
  await m.locator('[data-m="atacar-rolar"][data-v="ma-acerto"]').click();
  await m.locator('[data-m="atacar-rolar"][data-v="ma-dano"]').click();
  assert.notEqual(await m.inputValue('#ma-dano'), '');
  await m.fill('#ma-acerto', '18'); await m.fill('#ma-dano', '6');
  await m.locator('#ma-juizo', { hasText: 'acertou' }).waitFor();
  await foto(m, 'mestre-atacar');
  await m.click('[data-m="atacar-aplicar"][data-t="dano"]');
  await ate(ana, async () => (await import('./js/nucleo/estado.js')).ficha.pv.atual === 34);
  await ana.locator('.cartao.ua .ua-agora', { hasText: 'Dano: 6' }).waitFor();
  assert.ok((await ana.locator('.cartao.ua .ua-agora').innerText()).includes('Cimitarra'));
  ok('o mestre ataca pela ficha do goblin, o dano entra direto na ficha da jogadora e vira a última ação');

  await ana.locator('details[data-chave="turno-acao"] summary').evaluate((s) => s.click());
  await ana.locator('details[data-chave="turno-acao"] li', { hasText: 'Espada longa' }).locator('[data-acao="atacar"]').waitFor();
  await ana.locator('.sv-turno').scrollIntoViewIfNeeded();
  await foto(ana, 'turno-opcoes');
  ok('o cartão do turno lista o que dá para fazer com a ação');
});
