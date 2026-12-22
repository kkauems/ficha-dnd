// Aviso de turno na sessão ao vivo: vibração, som e faixa na tela quando chega a vez, contra os emuladores.
// Uso: node testes/firestore/aviso-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, abaMesa, entrar, abrirSessao } = require('./apoio-navegador.js');

/** Conta as vibrações, as notas tocadas e as telas seguradas, sem fazer barulho. `semVibrar` imita o iPhone. */
const ouvidos = (semVibrar) => ({
  arg: semVibrar,
  fn: (iphone) => {
    globalThis.chamadas = { vibrou: 0, notas: 0 };
    globalThis.telas = 0; // quantas travas de tela estão seguras agora
    Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => ({
      request: async () => {
        globalThis.telas++;
        const t = { released: false, release: async () => { if (!t.released) globalThis.telas--; t.released = true; } };
        return t;
      },
    }) });
    Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: iphone ? undefined : function vibrate(p) { if (Array.isArray(p) && p.length === 5) globalThis.chamadas.vibrou++; return true; } });
    globalThis.AudioContext = class {
      state = 'running'; currentTime = 0; destination = {};
      resume() {}
      createOscillator() { return { frequency: {}, connect: (v) => v, start: () => { globalThis.chamadas.notas++; }, stop() {} }; }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: () => {} }; }
    };
  },
});
const chamadas = (p) => p.evaluate(() => ({ ...globalThis.chamadas }));
const telas = (p, n) => p.waitForFunction((q) => globalThis.telas === q, n);
const pj = (uid, ref, nome, ini) => ({ uid, tipo: 'pj', ref, srd: '', nome, ini, desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [] });

roteiro('aviso', async ({ pessoa, mestre, ok, foto, assert }) => {
  const celular = async (quem, nome, semVibrar) => {
    const x = await pessoa(quem, { antes: ouvidos(semVibrar) });
    await x.p.evaluate(async (nm) => { const e = await import('./js/nucleo/estado.js'); e.ficha.nome = nm; Object.assign(e.ficha.pv, { atual: 20, max: 20 }); e.salvarAgora(); e.desenhar(); }, nome);
    return x;
  };
  const [{ p: m }, { p: ana }, { p: bia }] = await Promise.all([
    mestre({ id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia' }, { uid: 'pTho', nome: 'Thorin' }], combate: { vez: null, rodada: 1, lista: [pj('cLia', 'pLia', 'Lia', 20), pj('cTho', 'pTho', 'Thorin', 10)] } }),
    celular('ana', 'Lia', false), celular('bia', 'Thorin', true),
  ]);
  const codigo = await abrirSessao(m);
  for (const p of [ana, bia]) { await abaSessao(p); await entrar(p, codigo); await p.getByText('Fora de combate').first().waitFor(); await abaSessao(p); }
  await m.locator('.mv-pessoa').nth(1).waitFor();
  assert.equal(await ana.isChecked('#sv-aviso-som'), false);
  assert.equal(await bia.isChecked('#sv-aviso-som'), true);
  await bia.getByText('O iPhone não deixa sites vibrarem').waitFor();
  ok('onde vibra, o som começa desligado; no iPhone começa ligado, e a tela explica');

  await ana.click('nav.abas [data-grupo="acoes"]');
  assert.equal(await ana.evaluate(() => globalThis.telas), 0);
  await m.locator('[data-m="comecar"]').first().click();
  await ana.locator('#sv-aviso', { hasText: 'É a sua vez!' }).waitFor();
  await foto(ana, 'aviso-vez');
  assert.deepEqual(await chamadas(ana), { vibrou: 1, notas: 0 });
  assert.equal(await bia.locator('#sv-aviso').count(), 0);
  ok('na vez, em outra aba, aparece a faixa e o celular vibra, só para quem é a vez');

  await m.locator('[data-m="proximo"]').first().click();
  await ana.locator('#sv-aviso').waitFor({ state: 'detached' });
  await bia.locator('#sv-aviso', { hasText: 'Rodada 1' }).waitFor();
  assert.deepEqual(await chamadas(bia), { vibrou: 0, notas: 3 });
  await bia.locator('#sv-aviso button').click();
  await bia.locator('#sv-aviso').waitFor({ state: 'detached' });
  ok('passou a vez, a faixa some sozinha; sem vibração, toca o som, e um toque fecha');

  await abaSessao(ana);
  await ana.click('[data-acao="aviso-testar"]');
  await ana.locator('#sv-aviso button').click();
  await ana.uncheck('#sv-aviso-ligado');
  const antes = await chamadas(ana);
  await m.locator('[data-m="proximo"]').first().click();
  await abaMesa(ana);
  await ana.locator('.sv-vez.minha').waitFor();
  assert.equal(await ana.locator('#sv-aviso').count(), 0);
  assert.deepEqual(await chamadas(ana), antes);
  await ana.reload(); await abaSessao(ana);
  assert.equal(await ana.isChecked('#sv-aviso-ligado'), false);
  ok('desligado, a vez só aparece na tela da sessão, e a escolha fica guardada');

  await bia.click('nav.abas [data-grupo="acoes"]');
  await bia.evaluate(async () => (await import('./js/dados-rolagem/bandeja.js')).abrirDados());
  await m.locator('[data-m="proximo"]').first().click();
  await bia.locator('dialog[open] #sv-aviso').waitFor();
  await foto(bia, 'aviso-sobre-janela');
  await bia.locator('#sv-aviso button').click();
  ok('com uma janela aberta, a faixa fica por cima dela e dá para tocar');

  await telas(bia, 1);
  await bia.keyboard.press('Escape');
  await abaSessao(bia);
  await bia.locator('#sv-aviso-tela').evaluate((x) => x.scrollIntoView({ block: 'center' }));
  await foto(bia, 'aviso-opcoes');
  await bia.uncheck('#sv-aviso-tela');
  await telas(bia, 0);
  await bia.check('#sv-aviso-tela');
  await telas(bia, 1);
  await m.locator('[data-m="encerrar"]').first().click();
  await m.locator('dialog[open] button', { hasText: /^Encerrar/ }).first().click();
  await telas(bia, 0);
  ok('no combate a tela fica ligada; solta ao desligar a opção e quando o combate acaba');
});
