// O que o mestre entrega e mostra na sessão ao vivo: dinheiro, itens, cartas e pistas com imagem, contra os emuladores.
// Uso: node testes/firestore/entregas-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, abaSessao, abaMesa, entrar, abrirSessao } = require('./apoio-navegador.js');

const ficha = (p) => p.evaluate(async () => { const f = (await import('./js/nucleo/estado.js')).ficha; return { po: Number(f.moedas.po), itens: f.inventario.map((x) => `${x.nome}×${x.qtd}`), diario: f.diario.sessoes.map((s) => s.resumo).join('\n') }; });
const png = (m) => m.evaluate(() => {
  const t = Object.assign(document.createElement('canvas'), { width: 900, height: 600 });
  const c = t.getContext('2d');
  c.fillStyle = '#d9c08a'; c.fillRect(0, 0, 900, 600); c.fillStyle = '#5a3b16'; c.font = '80px serif'; c.fillText('X marca o local', 160, 320);
  return t.toDataURL('image/png').split(',')[1];
});

roteiro('entregas', async ({ mestre, jogador, admin, ok, foto, assert }) => {
  const [{ p: m }, { p: ana }, { p: bia }] = await Promise.all([
    mestre({ id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia' }, { uid: 'pTho', nome: 'Thorin' }] }),
    jogador('ana', 'Lia', 40), jogador('bia', 'Thorin', 30),
  ]);
  const codigo = await abrirSessao(m);
  for (const p of [ana, bia]) { await abaSessao(p); await entrar(p, codigo); await p.getByText('Fora de combate').first().waitFor(); }
  await m.locator('.mv-pessoa').nth(1).waitFor();
  const sala = (await admin('salas')).documents[0].name.split('/').pop();
  const nuvem = async (colecao) => JSON.stringify((await admin(`salas/${sala}/${colecao}`)).documents || []);
  const fechar = async () => { if (await m.locator('#mestre-folha').evaluate((d) => d.open)) await m.click('#mestre-folha .fechar-x'); };
  const marcar = async (...nomes) => { for (const n of nomes) await m.locator('#mestre-folha [data-m="vivo-quem"]', { hasText: n }).click(); };
  const grupo = (texto) => m.locator('#mv-rolagens .mv-pedido', { hasText: texto });
  const entregar = async ({ quem, po = '', item = '', qtd = '', desc = '' }) => {
    await m.locator('[data-m="vivo-entregar"]').first().click();
    await marcar(...quem);
    await m.fill('#ve-po', po); await m.fill('#ve-item', item); await m.fill('#ve-qtd', qtd); await m.fill('#ve-desc', desc);
    if (po) await foto(m, 'entregar');
    await m.click('[data-m="vivo-mandar-entrega"]');
  };

  await entregar({ quem: ['Lia', 'Thorin'], po: '101' });
  await m.getByText('Sobraram 1 PO').first().waitFor();
  for (const p of [ana, bia]) await p.locator('.sv-pedidos h2', { hasText: 'O mestre entrega' }).waitFor();
  await ana.locator('.sv-pedidos li', { hasText: '50 PO' }).locator('[data-acao="pedido-pegar"]').click();
  await bia.click('[data-acao="pedido-nao"]');
  await grupo('50 PO').locator('li', { hasText: 'Lia' }).filter({ hasText: 'pegou' }).waitFor();
  await grupo('50 PO').locator('li', { hasText: 'Thorin' }).filter({ hasText: 'não pegou' }).waitFor();
  assert.deepEqual([(await ficha(ana)).po, (await ficha(bia)).po], [50, 0]);
  ok('o dinheiro é dividido, só entra na ficha de quem aceita e o mestre vê quem pegou');

  await entregar({ quem: ['Lia'], item: 'corda de seda (15 m)' });
  await entregar({ quem: ['Lia'], item: 'Chave enferrujada', qtd: '2', desc: 'Abre alguma coisa na mina.' });
  await ana.locator('.sv-pedidos li', { hasText: 'Chave enferrujada ×2' }).getByText('Abre alguma coisa na mina.').waitFor();
  await foto(ana, 'jogador-entrega');
  assert.equal(await bia.locator('.sv-pedidos').count(), 0);
  for (let i = 0; i < 2; i++) await ana.locator('[data-acao="pedido-pegar"]').first().click();
  await ana.locator('.sv-pedidos').waitFor({ state: 'detached' });
  assert.deepEqual((await ficha(ana)).itens, ['Corda de seda (15 m)×1', 'Chave enferrujada×2']);
  const itens = await ana.evaluate(async () => (await import('./js/nucleo/estado.js')).ficha.inventario.map((x) => [x.peso > 0, x.descricao]));
  assert.ok(itens[0][0] && itens[0][1].length > 3, 'item da lista vem com peso e descrição');
  ok('item da lista vem completo, item escrito na hora vem com a descrição, e só quem foi marcado recebe');

  await bia.click('nav.abas [data-grupo="acoes"]');
  await m.locator('[data-m="vivo-pista"]').first().click();
  await m.fill('#vp-titulo', 'Mapa rasgado'); await m.fill('#vp-texto', 'Metade de um mapa.\nHá uma cruz perto do rio.');
  const [seletor] = await Promise.all([m.waitForEvent('filechooser'), m.click('[data-m="vivo-imagem"]')]);
  await seletor.setFiles({ name: 'mapa.png', mimeType: 'image/png', buffer: Buffer.from(await png(m), 'base64') });
  await m.locator('#vp-previa img').waitFor();
  await foto(m, 'mostrar-pista');
  await m.click('[data-m="vivo-mandar-pista"]');
  await ana.locator('.sv-pista', { hasText: 'Mapa rasgado' }).getByText('Nova').waitFor();
  await bia.locator('.toast', { hasText: 'O mestre mostra: Mapa rasgado' }).waitFor();
  await grupo('Mapa rasgado').locator('li', { hasText: 'Lia' }).filter({ hasText: 'não abriu' }).waitFor();
  await foto(ana, 'jogador-pistas');
  await ana.locator('.sv-pista').click();
  await ana.locator('#pista[open] img').waitFor();
  assert.ok((await ana.locator('#pista-texto').innerText()).includes('perto do rio'));
  await foto(ana, 'jogador-pista-aberta');
  await ana.click('[data-acao="pista-ampliar"]');
  await ana.click('[data-acao="pista-guardar"]');
  assert.match((await ficha(ana)).diario, /Pista: Mapa rasgado\. Metade de um mapa\./);
  await ana.click('#pista .fechar-x');
  await grupo('Mapa rasgado').locator('li', { hasText: 'Lia' }).filter({ hasText: /(?<!não )abriu/ }).waitFor();
  assert.equal(await ana.locator('.sv-nova').count(), 0);
  await foto(m, 'mestre-pista');
  ok('a pista chega com a imagem, o mestre vê quem abriu e a jogadora guarda no Diário');

  await m.locator('[data-m="vivo-pista"]').first().click();
  await marcar('Thorin'); // vêm todos marcados: tira o Thorin
  await m.fill('#vp-titulo', 'Só a Lia'); await m.fill('#vp-texto', 'Você ouve passos.');
  await m.click('[data-m="vivo-mandar-pista"]');
  await ana.locator('.sv-pista', { hasText: 'Só a Lia' }).waitFor();
  await abaMesa(bia);
  await bia.locator('.sv-pista', { hasText: 'Mapa rasgado' }).waitFor();
  assert.equal(await bia.locator('.sv-pista', { hasText: 'Só a Lia' }).count(), 0);
  const avisos = (await admin(`salas/${sala}/avisos`)).documents.map((d) => d.fields.dados.stringValue);
  assert.equal(avisos.filter((t) => t.includes('passos')).length, 1);
  ok('pista para uma pessoa só não vai para o documento das outras');

  const { p: caio } = await jogador('caio', 'Caio', 12);
  await abaSessao(caio); await entrar(caio, codigo);
  await caio.locator('.sv-pista', { hasText: 'Mapa rasgado' }).waitFor();
  assert.equal(await caio.locator('.sv-pista').count(), 1);
  await caio.locator('.sv-pista').click();
  await caio.locator('#pista[open] img').waitFor();
  await caio.click('#pista .fechar-x');
  ok('quem entra depois recebe o que foi mostrado à mesa toda, com a imagem');

  await Promise.all([m.reload(), ana.reload()]);
  await grupo('Mapa rasgado').waitFor();
  await grupo('Só a Lia').waitFor();
  await ana.locator('.sv-pista', { hasText: 'Mapa rasgado' }).waitFor();
  assert.equal(await ana.locator('.sv-nova').count(), 1); // "Só a Lia" ela não abriu
  ok('reabrir o app mantém as pistas, com o que já foi visto');

  await grupo('Mapa rasgado').locator('[data-m="vivo-tirar-pista"]').click();
  await bia.locator('.sv-pista').waitFor({ state: 'detached' });
  await ana.locator('.sv-pista', { hasText: 'Mapa rasgado' }).waitFor({ state: 'detached' });
  await m.waitForTimeout(500);
  assert.equal(await nuvem('imagens'), '[]');
  ok('tirar a pista some com ela nos jogadores e apaga a imagem da nuvem');

  await fechar();
});
