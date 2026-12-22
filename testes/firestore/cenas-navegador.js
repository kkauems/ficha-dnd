// Mapas de cena com a sessão ao vivo e a conta Google: nada de cena não aberta chega aos jogadores,
// e várias imagens cabem na conta. Uso: node testes/firestore/cenas-navegador.js <pasta do SDK de teste> [capturas]
const { roteiro, abaSessao, entrar, abrirSessao, login } = require('./apoio-navegador.js');

const N = 8; // cenas com imagem

roteiro('cenas', async ({ mestre, jogador, admin, ok, assert }) => {
  const cena = (i, extra = {}) => ({ uid: `c${i}`, t: `SEGREDO titulo ${i}`, notas: `SEGREDO nota ${i}`, npcs: ['n1'], encontro: i === 1 ? 'e1' : '', mapa: { col: 60, lin: 60, fundo: '', nevoa: null, pecas: {} }, ...extra });
  const { p: m } = await mestre({
    id: 't1', nome: 'Cenas', pjs: [{ uid: 'pLia', nome: 'Lia' }],
    mundo: [{ uid: 'n1', tipo: 'npc', nome: 'SEGREDO npc', texto: 'SEGREDO texto do npc' }],
    sessoes: [{ uid: 's1', titulo: 'Sessão 1', cenas: Array.from({ length: N }, (_, i) => cena(i + 1)), encontros: [{ uid: 'e1', nome: 'SEGREDO encontro', inimigos: [{ uid: 'i1', nome: 'Espreitador', qtd: 1, pv: 20 }] }] }],
  });
  // Imagens grandes (ruído), no limite do que o app aceita, uma cor de cada.
  const ids = await m.evaluate(async (n) => {
    const { M } = await import('./js/mestre/estado.js');
    const { reduzirImagem, guardarImagem } = await import('./js/mapa/imagem.js');
    const saida = [];
    for (let k = 0; k < n; k++) {
      const c = document.createElement('canvas'); c.width = c.height = 1600;
      const x = c.getContext('2d'); const img = x.createImageData(1600, 1600);
      for (let i = 0; i < img.data.length; i += 4) { img.data[i] = Math.random() * 255; img.data[i + 1] = Math.random() * 255; img.data[i + 2] = k * 30; img.data[i + 3] = 255; }
      x.putImageData(img, 0, 0);
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const id = await guardarImagem(await reduzirImagem(new File([blob], 'm.png', { type: 'image/png' })));
      M.camp.sessoes[0].cenas[k].mapa.fundo = id;
      saida.push(id);
    }
    (await import('./js/mestre/dados.js')).salvarCamp();
    return saida;
  }, N);

  const codigo = await abrirSessao(m);
  const ana = await jogador('ana', 'Lia', 20);
  await abaSessao(ana.p);
  await entrar(ana.p, codigo);
  await ana.p.getByText('Fora de combate').first().waitFor();
  await m.selectOption('[data-m-vivo="mapa"]', 'sempre').catch(() => {});

  const sala = (await admin('salas')).documents[0].name.split('/').pop();
  const nuvem = async () => JSON.stringify([await admin(`salas/${sala}`), await admin(`salas/${sala}/estado`), await admin(`salas/${sala}/imagens`), await admin(`salas/${sala}/avisos`), await admin(`salas/${sala}/conteudo`)]);
  const estadoMapa = async () => { const d = (await admin(`salas/${sala}/estado/mapa`)).fields?.dados.stringValue; return d ? JSON.parse(d) : null; };
  const acao = (fn, arg) => m.evaluate(async ([corpo, a]) => {
    const { M, acoes } = await import('./js/mestre/estado.js');
    const Assincrona = (async () => {}).constructor;
    await new Assincrona('M', 'acoes', 'a', corpo)(M, acoes, a);
  }, [fn, arg]);
  const abrirCena = (i) => acao('acoes["cena-mapa-abrir"](null, a)', `c${i}`);
  const esperar = () => m.waitForTimeout(2500);
  const enviar = () => acao('acoes["mapa-publicar"]()'); // o mapa só vai quando o mestre confirma

  await esperar();
  assert.equal(await estadoMapa(), null);
  assert.ok(!(await nuvem()).includes('SEGREDO'));
  ok(`com ${N} cenas preparadas e nenhuma aberta, a nuvem não tem mapa, anotação, NPC nem encontro`);

  await abrirCena(1);
  await acao('M.camp.combate.mapa.col = 20; M.camp.combate.mapa.lin = 20; acoes["mapa-nevoa"]({ dataset: { v: "ligar" } })');
  await acao('await acoes["encontro-combate"](null, "e1"); for (const x of M.camp.combate.lista) M.camp.combate.mapa.pecas[x.uid] = x.tipo === "pj" ? [1, 1, 1] : [15, 15, 1]; const { pintarNevoa } = await import("./js/mapa/regras.js"); pintarNevoa(M.camp.combate.mapa, [0, 0], [3, 3], true); acoes.comecar()');
  await enviar();
  await esperar();
  let pub = await estadoMapa();
  assert.equal(pub.col, 20);
  assert.equal(Object.keys(pub.pecas).length, 1, 'o inimigo na névoa apareceu no mapa');
  assert.ok(!(await nuvem()).includes('Espreitador'), 'o inimigo na névoa apareceu na mesa');
  assert.ok(!(await nuvem()).includes('SEGREDO'));
  assert.equal((await admin(`salas/${sala}/imagens`)).documents.length, 1);
  ok('cena aberta: só o mapa dela vai, pintado pela névoa, sem o inimigo coberto');

  await abrirCena(2);
  await esperar();
  assert.equal((await estadoMapa()).col, 20, 'a cena nova foi sem confirmar');
  await enviar();
  await esperar();
  pub = await estadoMapa();
  assert.equal(pub.col, 60);
  assert.ok(!(await nuvem()).includes('Espreitador'), 'ao trocar de mapa, o inimigo que estava na névoa apareceu na iniciativa');
  assert.ok(!(await nuvem()).includes('SEGREDO'));
  await ana.p.locator('.sv-linha', { hasText: 'Lia' }).first().waitFor();
  assert.equal(await ana.p.getByText('Espreitador').count(), 0);
  ok('trocar de cena no meio do combate não revela quem estava na névoa');

  await abrirCena(1);
  await enviar();
  await esperar();
  assert.equal((await estadoMapa()).col, 20);
  assert.equal(await m.evaluate(async () => (await import('./js/mestre/estado.js')).M.camp.combate.mapa.nevoa.slice(0, 4)), '1111');
  ok('voltar à primeira cena traz a névoa como estava');

  // Conta Google: campanha e imagens sobem e descem num segundo aparelho.
  const sincronizar = (p) => p.evaluate(async () => { await (await import('./js/nuvem/conta.js')).sincronizarAgora(); });
  await sincronizar(m);
  const uid = await m.evaluate(() => localStorage.getItem('ficha-dnd:nuvem:uid'));
  const docs = async () => (await admin(`users/${uid}/campanhas?pageSize=100`)).documents || [];
  for (let i = 0; i < 40 && (await docs()).length < N + 1; i++) await m.waitForTimeout(500);
  const tamanhos = (await docs()).map((d) => d.fields.dados.stringValue.length);
  assert.equal(tamanhos.length, N + 1);
  assert.ok(Math.max(...tamanhos) < 950_000, `documento grande demais: ${Math.max(...tamanhos)}`);
  console.log(`  maior imagem: ${Math.max(...tamanhos)} letras; campanha: ${(await docs()).find((d) => d.name.endsWith('/t1')).fields.dados.stringValue.length}`);
  ok(`${N} imagens vão uma por documento, abaixo do limite`);

  const { p: cel } = await jogador('celular', 'Rascunho', 5);
  await login(cel, 'mestre@exemplo.com');
  await cel.waitForFunction(() => localStorage.getItem('ficha-dnd:c:t1'));
  const aqui = () => cel.evaluate(async (lista) => {
    const { textoDaImagem } = await import('./js/mapa/imagem.js');
    return (await Promise.all(lista.map(textoDaImagem))).filter(Boolean).length;
  }, ids);
  for (let i = 0; i < 40 && (await aqui()) < N; i++) await cel.waitForTimeout(500);
  assert.equal(await aqui(), N);
  const camp = await cel.evaluate(() => JSON.parse(localStorage.getItem('ficha-dnd:c:t1')));
  assert.equal(camp.sessoes[0].cenas[1].notas, 'SEGREDO nota 2');
  assert.equal(camp.sessoes[0].cenas[0].mapa.col, 20);
  assert.equal(camp.combate.mapa.cena, 'c1');
  ok('no outro aparelho chegam as cenas, as anotações, a névoa e todas as imagens');

  await acao('const c = M.camp.sessoes[0].cenas[7]; acoes["cena-mapa-tirar"](null, c.uid)');
  await sincronizar(m);
  for (let i = 0; i < 20 && (await docs()).length > N; i++) await m.waitForTimeout(500);
  assert.equal((await docs()).length, N);
  ok('tirar o mapa de uma cena apaga a imagem dela da conta, e só a dela');
});
