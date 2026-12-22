// Ataque com alvo na sessão ao vivo: o jogador manda, o mestre aplica, e o pedido de acerto e dano, contra os emuladores.
// Uso: node testes/firestore/ataque-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, abaMesa, entrar, abrirSessao } = require('./apoio-navegador.js');

const mon = (uid, nome, ca, pv) => ({ uid, tipo: 'mon', ref: '', srd: '', nome, ini: 10, desIni: 0, ca, pv, pvMax: pv, cond: [] });
const pj = (uid, ref, nome) => ({ uid, tipo: 'pj', ref, srd: '', nome, ini: 15, desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [] });
const darAtaque = (p) => p.evaluate(async () => {
  const E = await import('./js/nucleo/estado.js');
  E.ficha.ataques.push({ uid: 'atk1', nome: 'Espada longa', atr: 'for', prof: true, bonus: 0, dano: '1d8', tipoDano: 'cortante', somarMod: true, bonusDano: 0 });
  E.salvarAgora(E.ficha); E.desenhar();
});

roteiro('ataque', async ({ mestre, jogador, ok, foto, assert }) => {
  const [{ p: m }, { p: ana }] = await Promise.all([
    mestre({ id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia' }], combate: { vez: 'cLia', rodada: 1, lista: [pj('cLia', 'pLia', 'Lia'), mon('g1', 'Goblin', '13', 20)] } }),
    jogador('ana', 'Lia', 40),
  ]);
  await darAtaque(ana);
  const codigo = await abrirSessao(m);
  await abaSessao(ana); await entrar(ana, codigo);
  await abaMesa(ana);
  const goblin = () => m.evaluate(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')).combate.lista.find((x) => x.uid === 'g1').pv);
  const atacar = async (acerto, dano) => {
    await ana.locator('[data-acao="atacar"]:visible').first().click();
    await ana.locator('[data-acao="at-alvo"]', { hasText: 'Goblin' }).click();
    await ana.fill('#at-acerto', acerto); await ana.fill('#at-dano', dano);
    await foto(ana, 'atacar');
    await ana.click('[data-acao="at-mandar"]');
  };
  const cartao = m.locator('.mv-acoes');

  await atacar('18', '7');
  await cartao.locator('.mv-juizo', { hasText: 'Acertou' }).waitFor();
  await foto(m, 'mestre-acao');
  assert.equal(await goblin(), 20);
  await cartao.locator('[data-t="aplicar"]').click();
  await ana.locator('.sv-acoes li', { hasText: 'Acertou: 7 de dano' }).waitFor();
  assert.equal(await goblin(), 13);
  assert.ok(!(await ana.locator('#painel').innerText()).includes('CA 13'));
  ok('o ataque chega com o acerto comparado à CA, o dano entra quando o mestre aplica, e a jogadora vê o resultado');

  await atacar('5', '8');
  await cartao.locator('.mv-juizo', { hasText: 'Errou' }).waitFor();
  await cartao.locator('[data-t="errou"]').click();
  await ana.locator('.sv-acoes li', { hasText: 'Errou' }).waitFor();
  assert.equal(await goblin(), 13);
  ok('o erro volta para quem atacou e não tira PV');

  // o dado rolado no app preenche o campo
  await ana.locator('[data-acao="atacar"]:visible').first().click();
  await ana.locator('[data-acao="at-alvo"]', { hasText: 'Goblin' }).click();
  await ana.click('[data-acao="at-rolar"]');
  await ana.locator('#rolagem .fechar-x').click();
  assert.notEqual(await ana.inputValue('#at-acerto'), '');
  await ana.click('#atacar .fechar-x');
  ok('rolar no app preenche o total do ataque');

  await m.locator('[data-m="vivo-pedir"]').first().click();
  await m.selectOption('#vp-q', 'acerto'); await m.selectOption('#vp-alvo', 'g1');
  await m.click('[data-m="vivo-mandar-teste"]');
  await ana.locator('[data-acao="pedido-atacar"]').click();
  await ana.fill('#at-acerto', '19');
  await ana.click('[data-acao="at-mandar"]');
  await cartao.locator('.mv-juizo', { hasText: 'Acertou' }).waitFor();
  await m.locator('#mv-rolagens .mv-pedido li', { hasText: '19' }).waitFor();
  await cartao.locator('.mv-dano input').fill('4');
  await cartao.locator('[data-t="aplicar"]').click();
  await ana.locator('.sv-acoes li', { hasText: 'Acertou: 4 de dano' }).waitFor();
  assert.equal(await goblin(), 9);
  ok('o pedido de acerto com alvo vira ação, e o mestre aplica o dano com um toque');

  await m.locator('details[data-chave="vivo"]').evaluate((d) => { d.open = true; });
  await m.selectOption('[data-m-vivo="acoes"]', 'auto');
  await atacar('18', '3');
  await ana.locator('.sv-acoes li', { hasText: 'Acertou: 3 de dano' }).waitFor();
  assert.equal(await goblin(), 6);
  ok('no modo automático o dano entra sozinho');
});
