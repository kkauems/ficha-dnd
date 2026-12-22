// Magia com alvo na sessão ao vivo: resistência em vários alvos, cura em outro personagem e condição, contra os
// emuladores. Uso: node testes/firestore/magia-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, abaMesa, entrar, abrirSessao, ate } = require('./apoio-navegador.js');

const mon = (uid, nome, pv) => ({ uid, tipo: 'mon', ref: '', srd: '', nome, ini: 10, desIni: 0, ca: '13', pv, pvMax: pv, cond: [] });
const pj = (uid, ref, nome, ini) => ({ uid, tipo: 'pj', ref, srd: '', nome, ini, desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [] });
const darMagia = (p) => p.evaluate(async () => {
  const E = await import('./js/nucleo/estado.js');
  E.ficha.ataques.push({ uid: 'atk1', nome: 'Mãos Flamejantes', modo: 'resist', resistAtr: 'des', atr: 'conj', prof: true, bonus: 0, dano: '3d6', tipoDano: 'fogo', somarMod: false, bonusDano: 0 });
  E.salvarAgora(E.ficha); E.desenhar();
});

roteiro('magia', async ({ mestre, jogador, ok, foto, assert }) => {
  const lista = [pj('cLia', 'pLia', 'Lia', 15), pj('cBo', 'pBo', 'Bo', 12), mon('g1', 'Goblin 1', 20), mon('g2', 'Goblin 2', 20)];
  const [{ p: m }, { p: ana }, { p: beto }] = await Promise.all([
    mestre({ id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia' }, { uid: 'pBo', nome: 'Bo' }], combate: { vez: 'cLia', rodada: 1, lista } }),
    jogador('ana', 'Lia', 40),
    jogador('beto', 'Bo', 40),
  ]);
  await darMagia(ana);
  const codigo = await abrirSessao(m);
  for (const p of [ana, beto]) { await abaSessao(p); await entrar(p, codigo); await abaMesa(p); }
  const comb = () => m.evaluate(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).combate.lista);
  const cartao = m.locator('.mv-acoes');
  const doAlvo = (nome) => cartao.locator('.mv-acao', { hasText: nome });

  await ana.locator('[data-acao="atacar"]:visible').first().click();
  for (const n of ['Goblin 1', 'Goblin 2']) await ana.locator('[data-acao="at-alvo"]', { hasText: n }).click();
  await ana.fill('#at-dano', '11');
  await foto(ana, 'magia-area');
  await ana.click('[data-acao="at-mandar"]');
  await doAlvo('Goblin 2').locator('.mv-juizo', { hasText: 'Resistência de DES' }).waitFor();
  await foto(m, 'mestre-resistencia');
  await doAlvo('Goblin 1').locator('[data-t="aplicar"]').click();
  await doAlvo('Goblin 2').locator('[data-t="metade"]').click();
  await ana.locator('.sv-acoes li', { hasText: 'Passou: 5 de dano' }).waitFor();
  assert.deepEqual((await comb()).filter((x) => x.tipo === 'mon').map((x) => x.pv), [9, 15]);
  ok('a magia de área pede a resistência de cada alvo: quem falha leva tudo, quem passa leva metade');

  await beto.evaluate(async () => { const E = await import('./js/nucleo/estado.js'); E.ficha.pv.atual = 10; E.salvarAgora(E.ficha); E.desenhar(); });
  await ana.click('[data-acao="usar-em-alguem"]');
  await ana.fill('#us-nome', 'Curar Ferimentos');
  await ana.locator('[data-acao="us-alvo"]', { hasText: 'Bo' }).click();
  await ana.locator('[data-acao="us-efeito"]', { hasText: 'Cura' }).click();
  await ana.fill('#us-qtd', '8');
  await foto(ana, 'usar-cura');
  await ana.click('[data-acao="us-mandar"]');
  await doAlvo('Curar Ferimentos').locator('[data-t="aplicar"]').click();
  await ate(beto, async () => (await import('./js/nucleo/estado.js')).ficha.pv.atual === 18);
  ok('a cura confirmada pelo mestre entra na ficha do outro personagem');

  await ana.click('[data-acao="usar-em-alguem"]');
  await ana.fill('#us-nome', 'Imobilizar Pessoa');
  await ana.locator('[data-acao="us-alvo"]', { hasText: 'Goblin 1' }).click();
  await ana.locator('[data-acao="us-efeito"]', { hasText: 'Condição' }).click();
  await ana.selectOption('#us-qual', 'paralisado');
  await ana.click('[data-acao="us-mandar"]');
  await doAlvo('Imobilizar Pessoa').locator('[data-t="aplicar"]').click();
  await ana.locator('.sv-acoes li', { hasText: 'Condição: Paralisado' }).waitFor();
  assert.deepEqual((await comb()).find((x) => x.uid === 'g1').cond, ['paralisado']);
  ok('a condição entra no alvo quando o mestre aplica');

  const ultima = beto.locator('.cartao.ua');
  await ultima.locator('.ua-agora', { hasText: 'Condição: Paralisado' }).waitFor();
  assert.ok(!(await ultima.innerText()).includes('CA'));
  await beto.locator('[data-acao="sessao-feito"]').evaluate((b) => b.click());
  await ultima.locator('.ua-antes li', { hasText: 'Curou 8' }).waitFor();
  await foto(beto, 'ultima-jogador');
  await m.locator('.cartao.ua .ua-agora', { hasText: 'Condição: Paralisado' }).waitFor();
  await foto(m, 'ultima-mestre');
  ok('a última ação aparece para o mestre e os jogadores, com as anteriores a um toque');
});
