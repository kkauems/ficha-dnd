// Conteúdo próprio na conta Google: o mesmo acervo em dois aparelhos, contra os emuladores.
// Uso: node testes/firestore/proprio-navegador.js <pasta do SDK de teste> [pasta das capturas]
const { roteiro, login } = require('./apoio-navegador.js');

const EMAIL = 'mestre@exemplo.com';

roteiro('proprio', async ({ mestre, jogador, admin, ok, assert }) => {
  const sincronizar = (p) => p.evaluate(async () => { await (await import('./js/nuvem/conta.js')).sincronizarAgora(); });
  const guardar = (p, x) => p.evaluate(async (dado) => {
    const F = await import('./js/proprio/formato.js');
    const A = await import('./js/proprio/acervo.js');
    const novo = F.normalizarConteudo({ ...(A.proprioPorId(dado.id) || F.novoConteudo(dado.categoria)), ...dado });
    const erro = A.guardarProprio(novo);
    if (erro) throw new Error(erro);
    return novo.id;
  }, x);
  const nomes = (p) => p.evaluate(async () => (await import('./js/proprio/acervo.js')).listarProprios().map((x) => x.nome).sort());
  const fichas = (p) => p.evaluate(async () => (await import('./js/armazenamento.js')).idsPersonagens().length);
  const estado = (p) => p.evaluate(async () => (await import('./js/nuvem/conta.js')).conta.estado);

  const { p: pc } = await mestre({ id: 't1', nome: 'Mina Perdida' });
  const goblin = await guardar(pc, { categoria: 'monstro', nome: 'Goblin de Gelo', ca: 15, pv: 30 });
  await guardar(pc, { categoria: 'magia', nome: 'Lança de Gelo', nivel: 1, classes: ['mago'] });
  await pc.evaluate(async (id) => {
    const { M } = await import('./js/mestre/estado.js');
    M.camp.combate.lista.push({ uid: 'x1', tipo: 'inimigo', srd: id, nome: 'Goblin de Gelo', ini: 0, ca: '15', pv: 30, pvMax: 30, cond: [], ordem: 1 });
    (await import('./js/mestre/dados.js')).salvarCamp();
  }, goblin);
  await pc.click('nav.abas [data-id="campanha"]');
  await pc.click('[data-acao="nuvem-entrar"]');
  await pc.getByText('Neste aparelho e na sua conta Google').first().waitFor();
  await sincronizar(pc);
  assert.equal(await estado(pc), 'ok');
  const uid = await pc.evaluate(() => localStorage.getItem('ficha-dnd:nuvem:uid'));
  const naNuvem = async () => (await admin(`users/${uid}/fichas`)).documents.find((d) => d.name.endsWith('/conteudo-proprio'));
  assert.ok(await naNuvem());
  ok('o conteúdo próprio vai para a conta com as regras do Firestore que já existem');

  const { p: cel } = await jogador('celular', 'Lia', 5);
  await guardar(cel, { categoria: 'raca', nome: 'Povo-raposa' });
  const antes = await fichas(cel);
  await login(cel, EMAIL);
  await sincronizar(cel);
  await sincronizar(pc);
  const todos = ['Goblin de Gelo', 'Lança de Gelo', 'Povo-raposa'];
  assert.deepEqual(await nomes(cel), todos);
  assert.deepEqual(await nomes(pc), todos);
  ok('o que cada aparelho criou antes de entrar aparece nos dois');

  const listadas = await cel.evaluate(async () => (await import('./js/armazenamento.js')).idsPersonagens());
  assert.ok(!listadas.includes('conteudo-proprio') && listadas.length >= antes);
  ok('o conteúdo próprio não aparece como personagem');

  await guardar(pc, { id: goblin, nome: 'Goblin Glacial' });
  await cel.waitForTimeout(20); // edições com horas diferentes
  await guardar(cel, { categoria: 'item', nome: 'Anel de Neve' });
  await sincronizar(pc); await sincronizar(cel); await sincronizar(pc);
  const juntos = ['Anel de Neve', 'Goblin Glacial', 'Lança de Gelo', 'Povo-raposa'];
  assert.deepEqual(await nomes(cel), juntos);
  assert.deepEqual(await nomes(pc), juntos);
  ok('mudou nos dois ao mesmo tempo: os dois acervos se juntam, sem cópia nem aviso');

  await cel.evaluate(async () => {
    const A = await import('./js/proprio/acervo.js');
    A.excluirProprios(A.listarProprios('magia').map((x) => x.id));
  });
  await sincronizar(cel); await sincronizar(pc);
  assert.deepEqual(await nomes(pc), juntos.filter((n) => n !== 'Lança de Gelo'));
  ok('excluir vale nos dois aparelhos');

  const rev = async () => (await naNuvem()).fields.rev.integerValue;
  const parada = await rev();
  await sincronizar(pc); await sincronizar(cel); await sincronizar(pc);
  assert.equal(await rev(), parada);
  ok('sem mudança, nada é mandado de novo');

  const ficha = await cel.evaluate(async (id) => {
    const c = (await import('./js/mestre/dados.js')).listarCampanhas()[0];
    (await import('./js/mestre/campanha.js')).entrar(c.id);
    const { fichaDe } = await import('./js/mestre/ficha-criatura.js');
    return [c.proprio.length, fichaDe({ id, proprio: true })?.ca];
  }, goblin);
  assert.deepEqual(ficha, [1, 15]);
  ok('a campanha chega ao celular com o monstro próprio que ela usa');
});
