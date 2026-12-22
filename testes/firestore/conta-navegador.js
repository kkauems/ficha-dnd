// Campanha do mestre na conta Google: a mesma campanha no computador e no celular, contra os emuladores.
// Uso: node testes/firestore/conta-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, irParaOFundo, login } = require('./apoio-navegador.js');

const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z';
const EMAIL = 'mestre@exemplo.com';

roteiro('conta', async ({ publicarRegras, mestre, jogador, admin, ok, foto, assert }) => {
  const lerCamps = (p) => p.evaluate(() => (JSON.parse(localStorage.getItem('ficha-dnd:campanhas')) || []).map((id) => JSON.parse(localStorage.getItem(`ficha-dnd:c:${id}`))));
  const sincronizar = (p) => p.evaluate(async () => { await (await import('./js/nuvem/conta.js')).sincronizarAgora(); });
  const { p: pc } = await mestre({ id: 't1', nome: 'Mina Perdida', pjs: [{ uid: 'pLia', nome: 'Lia', notas: 'segredo' }], combate: { lista: [], mapa: { col: 10, lin: 10, fundo: '', nevoa: null, pecas: {} } } });
  await pc.evaluate(async (img) => {
    const { M } = await import('./js/mestre/estado.js');
    M.camp.combate.mapa.fundo = await (await import('./js/mapa/imagem.js')).guardarTexto(img);
    (await import('./js/mestre/dados.js')).salvarCamp();
  }, JPEG);

  // Enquanto as regras novas não são publicadas, só as fichas vão para a nuvem.
  await publicarRegras((t) => t.replaceAll("['fichas', 'campanhas', 'conteudo']", "['fichas']"));
  await pc.click('nav.abas [data-id="campanha"]');
  await pc.click('[data-acao="nuvem-entrar"]');
  await pc.getByText('regras novas do Firestore ainda não foram publicadas').first().waitFor();
  assert.equal(await pc.evaluate(async () => (await import('./js/nuvem/conta.js')).conta.estado), 'ok');
  await publicarRegras();
  await sincronizar(pc);
  await pc.getByText('Neste aparelho e na sua conta Google').first().waitFor();
  await foto(pc, 'campanha-na-conta');
  ok('sem as regras novas, o app avisa e as fichas continuam; com elas, a campanha vai para a conta');

  const { p: cel } = await jogador('celular do mestre', 'Rascunho', 5);
  await login(cel, EMAIL);
  await cel.waitForFunction(() => localStorage.getItem('ficha-dnd:campanhas'));
  await cel.click('#topo-trocar');
  await cel.click('#personagens [data-pers="campanhas"]');
  await cel.locator('[data-m="abrir-campanha"]').click();
  await cel.click('nav.abas [data-id="grupo"]');
  await cel.locator('.m-ver-pj', { hasText: 'Lia' }).waitFor();
  const imagem = () => cel.evaluate(async () => {
    const { M } = await import('./js/mestre/estado.js');
    return (await import('./js/mapa/imagem.js')).textoDaImagem(M.camp.combate.mapa.fundo);
  });
  for (let i = 0; i < 20 && !(await imagem()); i++) await cel.waitForTimeout(200);
  assert.equal(await imagem(), JPEG);
  ok('no celular, com a mesma conta, a campanha abre com o grupo, as notas e a imagem do mapa');

  await cel.evaluate(async () => {
    const { M } = await import('./js/mestre/estado.js');
    M.camp.pjs[0].notas = 'mudou no celular';
    (await import('./js/mestre/dados.js')).salvarCamp();
  });
  await irParaOFundo(cel);
  await cel.waitForTimeout(800);
  await sincronizar(pc);
  assert.equal(await pc.evaluate(async () => (await import('./js/mestre/estado.js')).M.camp.pjs[0].notas), 'mudou no celular');
  assert.equal((await lerCamps(pc)).length, 1);
  ok('o que muda no celular aparece na campanha aberta no computador');

  // Abrir e fechar sem mudar nada não manda nada de novo.
  const revisao = async () => {
    const usuarios = await admin(`users/${await pc.evaluate(() => localStorage.getItem('ficha-dnd:nuvem:uid'))}/campanhas`);
    return usuarios.documents.find((d) => d.name.endsWith('/t1')).fields.rev.integerValue;
  };
  const antes = await revisao();
  await Promise.all([sincronizar(pc), sincronizar(cel)]);
  await pc.evaluate(async () => (await import('./js/mestre/dados.js')).salvarCamp());
  await sincronizar(pc);
  assert.equal(await revisao(), antes);
  ok('sem mudança, nada é mandado de novo');

  const mudar = (p, notas) => p.evaluate(async (t) => {
    const { M } = await import('./js/mestre/estado.js');
    M.camp.pjs[0].notas = t;
    (await import('./js/mestre/dados.js')).salvarCamp();
  }, notas);
  await mudar(pc, 'do computador'); await mudar(cel, 'do celular');
  await sincronizar(pc); await sincronizar(cel);
  await cel.getByText('A campanha mudou nos dois aparelhos').first().waitFor();
  await sincronizar(pc);
  const nomes = async (p) => (await lerCamps(p)).map((c) => `${c.nome}: ${c.pjs[0].notas}`).sort();
  assert.deepEqual(await nomes(cel), ['Mina Perdida (cópia da nuvem): do computador', 'Mina Perdida: do celular']);
  assert.deepEqual(await nomes(pc), await nomes(cel));
  ok('mudou nos dois ao mesmo tempo: ficam as duas versões, nos dois aparelhos');

  await cel.evaluate(async () => {
    const { M } = await import('./js/mestre/estado.js');
    const c = (await import('./js/mestre/dados.js')).listarCampanhas().find((x) => x.nome.includes('cópia'));
    (await import('./js/mestre/campanha.js')).entrar(c.id);
    return M.camp.nome;
  });
  await cel.click('nav.abas [data-id="campanha"]');
  await cel.click('[data-m="excluir-campanha"]');
  await cel.locator('#cf-sim').evaluate((b) => b.click());
  await cel.waitForTimeout(300);
  await sincronizar(cel);
  await cel.evaluate(async () => { const c = (await import('./js/mestre/dados.js')).listarCampanhas()[0]; (await import('./js/mestre/campanha.js')).entrar(c.id); });
  assert.equal(await imagem(), JPEG, 'excluir a cópia levou a imagem da original');
  await sincronizar(pc);
  assert.deepEqual(await nomes(pc), ['Mina Perdida: do celular']);
  await pc.click('[data-m="excluir-campanha"]');
  await pc.locator('#cf-sim').evaluate((b) => b.click());
  await pc.waitForTimeout(300);
  await sincronizar(pc); await sincronizar(cel);
  await cel.getByText('Mina Perdida foi excluída em outro aparelho').first().waitFor();
  assert.deepEqual(await lerCamps(cel), []);
  ok('excluir vale nos dois aparelhos, e excluir a cópia não mexe na original');
});
