// Mapa na sessão ao vivo: o mestre (no computador, ou no celular com LARGURA=390) e uma jogadora no celular, contra os emuladores.
// Uso: node testes/firestore/mapa-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, abaMesa, entrar, abrirSessao, parteDaMesa } = require('./apoio-navegador.js');

const mon = (uid, nome, ini) => ({ uid, tipo: 'mon', ref: '', srd: '', nome, ini, desIni: 0, ca: '13', pv: 20, pvMax: 20, cond: [] });
const campanha = {
  id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia' }],
  combate: {
    vez: null, rodada: 1, mapa: { col: 20, lin: 12, fundo: '', nevoa: null, pecas: { cLia: [2, 2, 1], cGob: [4, 2, 1], cOgr: [16, 8, 2] } },
    lista: [{ uid: 'cLia', tipo: 'pj', ref: 'pLia', srd: '', nome: 'Lia', ini: 20, desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [] }, mon('cGob', 'Goblin', 10), mon('cOgr', 'Ogro', 5)],
  },
};

roteiro('mapa', async ({ mestre, jogador, admin, ok, foto, assert }) => {
  const { p: m } = await mestre(campanha);
  const [codigo, { p: ana }] = await Promise.all([abrirSessao(m), jogador('ana', 'Lia', 20)]);
  await abaSessao(ana);
  await entrar(ana, codigo);
  await ana.getByText('Fora de combate').first().waitFor();
  const sala = (await admin('salas')).documents[0].name.split('/').pop();
  const campo = async (doc) => (await admin(`salas/${sala}/${doc}`)).fields?.dados.stringValue;
  await ana.waitForTimeout(1500);
  assert.equal(await campo('estado/mapa'), '');
  assert.equal(await ana.locator('.sv-mapa').count(), 0);
  ok('antes de começar o combate, o mapa preparado não sai do aparelho do mestre');

  await m.locator('[data-m="comecar"]').first().click();
  await ana.locator('.sv-mapa .mapa-peca').nth(2).waitFor();
  assert.equal(await ana.locator('.sv-mapa .mapa-peca.pj.vez').getAttribute('aria-label'), 'Lia (você), na vez');
  assert.equal(await ana.locator('.sv-mapa button.mapa-peca').count(), 0);
  ok('com o combate, a jogadora vê as três peças, a dela marcada na vez, sem poder mexer');

  await parteDaMesa(m, 'mapa');
  await m.click('[data-m="mapa-ajustes"]');
  // Metade esquerda vermelha, metade direita verde.
  const png = Buffer.from((await m.evaluate(() => {
    const t = Object.assign(document.createElement('canvas'), { width: 1000, height: 600 });
    const c = t.getContext('2d');
    c.fillStyle = '#c03030'; c.fillRect(0, 0, 500, 600); c.fillStyle = '#30c030'; c.fillRect(500, 0, 500, 600);
    return t.toDataURL('image/png');
  })).split(',')[1], 'base64');
  const [seletor] = await Promise.all([m.waitForEvent('filechooser'), m.click('[data-m="mapa-imagem"]')]);
  await seletor.setFiles({ name: 'mapa.png', mimeType: 'image/png', buffer: png });
  /** O que o mestre muda no mapa só vai depois de confirmar. */
  const enviar = () => m.locator('[data-m="mapa-publicar"]').first().click();
  await m.locator('.mapa-envio').waitFor();
  assert.equal(await ana.locator('.sv-mapa .mapa-fundo').count(), 0);
  await enviar();
  await ana.waitForFunction(() => document.querySelector('.sv-mapa .mapa-fundo')?.naturalWidth > 0);
  ok('a imagem de fundo só chega à jogadora quando o mestre confirma');

  /** Cor da imagem publicada no ponto dado (0 a 1). */
  const cor = async (x, y) => ana.evaluate(async ([src, fx, fy]) => {
    const img = new Image(); img.src = src; await img.decode();
    const t = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    const c = t.getContext('2d'); c.drawImage(img, 0, 0);
    return [...c.getImageData(Math.floor(img.width * fx), Math.floor(img.height * fy), 1, 1).data].slice(0, 3);
  }, [await campo('imagens/mapa'), x, y]);
  assert.ok((await cor(0.9, 0.9))[1] > 150);

  await m.click('[data-m="mapa-ferramenta"][data-v="nevoa"]');
  await m.locator('[data-m="mapa-nevoa"][data-v="ligar"]').first().click();
  await enviar();
  await ana.waitForFunction(() => document.querySelectorAll('.sv-mapa .mapa-peca').length === 1);
  /** Arrasta com o mouse do mestre, de um quadrado a outro. */
  const arrastar = async (...pontos) => {
    await m.locator('.mapa-quadro').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const q = await m.locator('.mapa-quadro').boundingBox();
    const [de, ate] = pontos.map(([x, y]) => [q.x + ((x + 0.5) * q.width) / 20, q.y + ((y + 0.5) * q.width) / 20]);
    await m.mouse.move(...de); await m.mouse.down(); await m.mouse.move(...ate, { steps: 4 }); await m.mouse.up();
  };
  await arrastar([0, 0], [8, 6]);
  await enviar();
  await ana.locator('.sv-mapa .mapa-peca[aria-label="Goblin"]').waitFor();
  assert.equal(await ana.getByText('Ogro').count(), 0);
  assert.ok(!(await campo('estado/mapa')).includes('Ogro') && !(await campo('estado/mesa')).includes('Ogro'));
  const [vista, coberta] = [await cor(0.1, 0.1), await cor(0.9, 0.9)];
  assert.ok(vista[0] > 150, `parte revelada ${vista}`);
  assert.ok(Math.max(...coberta) < 60, `parte coberta ${coberta}`);
  await m.getByText('estão vendo este mapa, sem o que está na névoa').first().waitFor();
  await foto(ana, 'mapa-jogadora');
  await foto(m, 'mapa-mestre');
  ok('a névoa tira o Ogro do mapa e da iniciativa, e a parte coberta da imagem sai pintada');

  const quando = (await admin(`salas/${sala}/imagens/mapa`)).fields.em.integerValue;
  await m.click('[data-m="mapa-ferramenta"][data-v="mover"]');
  await arrastar([2, 2], [6, 5]);
  await enviar();
  await ana.waitForFunction(() => document.querySelector('.sv-mapa .mapa-peca.pj').style.getPropertyValue('--x') === '6');
  assert.equal((await admin(`salas/${sala}/imagens/mapa`)).fields.em.integerValue, quando);
  ok('mover uma peça chega na hora e não manda a imagem de novo');

  await ana.click('[data-acao="sessao-mapa-zoom"][data-v="mais"]');
  await ana.click('[data-acao="sessao-mapa-zoom"][data-v="mais"]');
  await ana.click('[data-acao="sessao-mapa-nomes"]');
  const naTela = () => ana.evaluate(() => {
    const a = document.querySelector('.sv-mapa .mapa-area').getBoundingClientRect();
    const e = document.querySelector('.sv-mapa .mapa-peca.pj').getBoundingClientRect();
    return e.left >= a.left && e.right <= a.right && e.top >= a.top && e.bottom <= a.bottom;
  });
  assert.ok(await naTela(), 'a própria peça ficou fora da vista ao aproximar');
  const antes = await ana.locator('.sv-mapa .mapa-area').evaluate((a) => a.scrollLeft);
  assert.ok(antes > 0);
  await arrastar([6, 5], [7, 5]);
  await enviar();
  await ana.waitForFunction(() => document.querySelector('.sv-mapa .mapa-peca.pj').style.getPropertyValue('--x') === '7');
  await m.locator('[data-m="proximo"]').first().click();
  await ana.getByText('Vez de Goblin').first().waitFor();
  assert.ok(Math.abs(await ana.locator('.sv-mapa .mapa-area').evaluate((a) => a.scrollLeft) - antes) < 2);
  await foto(ana, 'mapa-jogadora-perto');
  ok('aproximar mostra a própria peça, e a chegada de novidades não muda o lugar que ela está olhando');

  await Promise.all([ana.reload(), m.reload()]);
  await abaMesa(ana);
  await ana.waitForFunction(() => document.querySelector('.sv-mapa .mapa-fundo')?.naturalWidth > 0);
  ok('ao recarregar, o mapa e a imagem voltam');

  await m.getByText('1 inimigo está na névoa').first().waitFor({ state: 'attached' }); // na parte Mapa do computador o cartão fica escondido
  assert.equal(await m.inputValue('[data-m-vivo="mapa"]'), 'combate');
  await m.click('[data-m="vivo-mapa"][data-v="nao"]');
  await ana.locator('.sv-mapa').waitFor({ state: 'detached' });
  assert.equal(await campo('estado/mapa'), '');
  assert.equal(await campo('imagens/mapa'), undefined);
  await ana.locator('.sv-linha.mon', { hasText: 'Ogro' }).waitFor();
  ok('com “Esconder”, o mapa e a imagem saem da nuvem e a iniciativa volta a ser a do combate');
});
