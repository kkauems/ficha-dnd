// Preparação do modo mestre: sessões planejadas com objetivo, cenas, encontros e tesouros.

import { ic } from '../icones.js';
import { adicionar } from '../nucleo/linha.js';
import { novoUid } from '../regras.js';
import { toast, confirmar } from '../interface.js';
import { esc, M, sessaoPorUid, encontroPorUid, acao, editor, desenhos } from './estado.js';
import { salvarCamp, mudou } from './dados.js';
import { niveisDoGrupo, nivelMedio, dificuldade } from './encontros.js';
import { registrarSessao } from './diario.js';
import { adicionarGrupo, adicionarMonstros } from './combate.js';
import { baseDoNome } from './entradas.js';
import { desfazivel } from './desfazer.js';
import { abrirFolha, carregarMonstros } from './folha.js';
import { irPara } from './desenho.js';
import { htmlCenas } from './cenas.js';
import { cenaPorUid } from './cenas-regras.js';
import { soltarImagens } from './imagens.js';

function htmlEncontro(e) {
  const d = dificuldade(e);
  return `
    <div class="m-encontro">
      <div class="m-enc-topo">
        <input data-m-encontro="${e.uid}" value="${esc(e.nome)}" aria-label="Nome do encontro" autocomplete="off">
        <button type="button" class="icone perigo" data-m="tirar-encontro" data-uid="${e.uid}" aria-label="Excluir ${esc(e.nome)}">${ic('lixeira')}</button>
      </div>
      ${e.inimigos.length ? `<ul class="m-inimigos">${e.inimigos.map((i) => `
        <li><input type="number" inputmode="numeric" min="1" data-m-qtd="${i.uid}" value="${i.qtd}" aria-label="Quantos ${esc(i.nome)}"><span>× <b>${esc(i.nome)}</b><small>${[i.ca && `CA ${esc(i.ca)}`, i.pv && `PV ${i.pv}`, i.xp && `${i.xp} XP`].filter(Boolean).join(' · ')}</small></span>
        <button type="button" class="icone perigo" data-m="tirar-inimigo" data-uid="${i.uid}" aria-label="Tirar ${esc(i.nome)}">${ic('lixeira')}</button></li>`).join('')}</ul>` : '<p class="dica">Nenhum inimigo ainda.</p>'}
      ${d ? `<p class="m-dif ${d.nivel ? `dif-${d.nivel.normalize('NFD').replace(/[̀-ͯ]/g, '')}` : ''}">${d.semGrupo ? `${d.xp} XP. Para saber a dificuldade, escreva o nível nos cartões do Grupo ou na aba Campanha.` : `<b>${d.nivel[0].toUpperCase()}${d.nivel.slice(1)}</b> para o grupo · ${d.xp} XP (${d.ajustado} ajustado)${d.semInfo ? ' · algum inimigo sem ND' : ''}`}</p>` : ''}
      <div class="botoes">
        <button type="button" class="botao" data-m="inimigo-encontro" data-uid="${e.uid}">+ Inimigo</button>
        <button type="button" class="botao destaque" data-m="encontro-combate" data-uid="${e.uid}" ${e.inimigos.length ? '' : 'disabled'}>Levar ao combate</button>
      </div>
    </div>`;
}

function abaPreparo() {
  const niveis = niveisDoGrupo();
  return `
    <section class="cartao" data-comando>
      <h2>Preparação</h2>
      <p class="dica">${niveis.length ? `A dificuldade é calculada para ${niveis.length} personage${niveis.length === 1 ? 'm' : 'ns'} de nível ${nivelMedio()}.` : 'Para calcular a dificuldade, escreva o nível nos cartões do Grupo ou na aba Campanha.'}</p>
      <button type="button" class="botao largo destaque" data-m="nova-sessao">+ Planejar sessão</button>
    </section>
    ${M.camp.sessoes.map((x) => `
    <section class="cartao m-sessao ${x.jogada ? 'jogada' : ''}">
      <details data-chave="ses:${x.uid}" ${M.abertas.has(x.uid) ? 'open' : ''}>
        <summary><b>${esc(x.titulo || 'Sessão')}</b><small>${[x.data && new Date(`${x.data}T12:00`).toLocaleDateString('pt-BR'), x.jogada && 'jogada', `${x.cenas.filter((c) => c.feita).length}/${x.cenas.length} cenas`, `${x.encontros.length} encontro${x.encontros.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</small></summary>
        <div class="grade-2">
          <label class="campo"><span>Título</span><input data-m-sessao="${x.uid}" data-k="titulo" value="${esc(x.titulo)}" autocomplete="off"></label>
          <label class="campo"><span>Data</span><input type="date" data-m-sessao="${x.uid}" data-k="data" value="${esc(x.data)}"></label>
        </div>
        <label class="campo m-espaco"><span>Objetivo</span><textarea data-m-sessao="${x.uid}" data-k="objetivo" rows="2" placeholder="O que o grupo precisa resolver ou descobrir">${esc(x.objetivo)}</textarea></label>
        <div class="sub-titulo"><h3>Cenas</h3>${adicionar(`data-m="nova-cena" data-uid="${x.uid}"`, 'cena')}</div>
        ${htmlCenas(x)}
        <div class="sub-titulo"><h3>Encontros</h3>${adicionar(`data-m="novo-encontro" data-uid="${x.uid}"`, 'encontro')}</div>
        ${x.encontros.map(htmlEncontro).join('')}
        <label class="campo m-espaco"><span>Tesouros a entregar</span><textarea data-m-sessao="${x.uid}" data-k="tesouros" rows="2" placeholder="Ex.: 50 po, Poção de Cura, mapa da mina">${esc(x.tesouros)}</textarea></label>
        <div class="botoes m-espaco">
          <button type="button" class="botao perigo" data-m="excluir-sessao" data-uid="${x.uid}">Excluir</button>
          <button type="button" class="botao destaque" data-m="sessao-jogada" data-uid="${x.uid}">${x.jogada ? 'Registrar de novo' : 'Jogada: ir ao diário'}</button>
        </div>
      </details>
    </section>`).join('')}`;
}

desenhos.preparo = abaPreparo;

acao('nova-sessao', () => {
  const n = M.camp.sessoes.length + 1;
  const x = { uid: novoUid(), titulo: `Sessão ${n}`, data: '', objetivo: '', tesouros: '', jogada: false, cenas: [], encontros: [] };
  M.camp.sessoes.unshift(x);
  M.abertas.add(x.uid);
  mudou();
});
acao('excluir-sessao', async (alvo, uid) => {
  const x = sessaoPorUid(uid);
  const ok = await confirmar({ titulo: `Excluir ${x?.titulo || 'esta sessão'}?`, texto: 'As cenas, os encontros e os tesouros planejados nela serão apagados.' });
  if (!ok) return;
  const fundos = x.cenas.map((c) => c.mapa?.fundo);
  if (x.cenas.some((c) => c.uid === M.camp.combate.mapa?.cena)) delete M.camp.combate.mapa.cena;
  M.camp.sessoes = M.camp.sessoes.filter((s2) => s2.uid !== uid);
  mudou();
  soltarImagens(fundos);
});
acao('novo-encontro', (alvo, uid) => {
  const x = sessaoPorUid(uid);
  x.encontros.push({ uid: novoUid(), nome: `Encontro ${x.encontros.length + 1}`, inimigos: [] });
  mudou();
});
acao('tirar-encontro', (alvo, uid) => {
  desfazivel('Encontro excluído', () => M.camp, 'sessoes', () => {
    for (const x of M.camp.sessoes) x.encontros = x.encontros.filter((e) => e.uid !== uid);
  });
});
acao('inimigo-encontro', (alvo, uid) => {
  abrirFolha({ tipo: 'monstro', busca: '', qtd: 1, encontro: uid });
  return carregarMonstros();
});
acao('tirar-inimigo', (alvo, uid) => {
  desfazivel('Inimigo tirado do encontro', () => M.camp, 'sessoes', () => {
    for (const x of M.camp.sessoes) for (const e of x.encontros) e.inimigos = e.inimigos.filter((i) => i.uid !== uid);
  });
});
acao('encontro-combate', async (alvo, uid) => {
  const e = encontroPorUid(uid);
  if (!e?.inimigos.length) return toast('Este encontro ainda não tem inimigos', 'aviso');
  const ja = e.inimigos.some((i) => M.camp.combate.lista.some((x) => x.tipo === 'mon' && baseDoNome(x.nome) === i.nome.trim()));
  if (ja && !await confirmar({ titulo: 'Levar de novo?', texto: 'Já há criaturas com esses nomes no combate. Levar mais uma cópia do encontro?', botao: 'Levar', perigo: false })) return;
  for (const i of e.inimigos) adicionarMonstros(i, i.qtd);
  adicionarGrupo(true);
  M.camp.sessaoAtual = M.camp.sessoes.find((x) => x.encontros.includes(e))?.uid || '';
  if (M.aba === 'combate') return mudou();
  salvarCamp();
  irPara('combate');
});
acao('sessao-jogada', (alvo, uid) => {
  const d = registrarSessao(sessaoPorUid(uid));
  M.abertas.add(d.uid);
  salvarCamp();
  toast('Sessão no Diário. Escreva o resumo lá.', 'sucesso', { duracao: 5000 });
  irPara('diario');
});

editor((el, ev) => {
  if (!el.dataset?.mSessao) return false;
  const x = sessaoPorUid(el.dataset.mSessao);
  if (!x) return true;
  x[el.dataset.k] = el.value;
  salvarCamp();
  if (ev.type === 'change' && el.dataset.k === 'titulo') M.ctx.render();
  return true;
});
editor((el) => {
  if (!el.dataset?.mCena) return false;
  const c = cenaPorUid(M.camp, el.dataset.mCena);
  if (!c) return true;
  if (el.type === 'checkbox') { c.feita = el.checked; mudou(); return true; }
  c.t = el.value;
  salvarCamp();
  return true;
});
editor((el) => {
  if (!el.dataset?.mEncontro) return false;
  const e = encontroPorUid(el.dataset.mEncontro);
  if (e) { e.nome = el.value; salvarCamp(); }
  return true;
});
editor((el, ev) => {
  if (!(el.dataset?.mQtd && ev.type === 'change')) return false;
  for (const x of M.camp.sessoes) for (const e of x.encontros) for (const i of e.inimigos) if (i.uid === el.dataset.mQtd) i.qtd = Math.max(1, Math.floor(Number(el.value) || 1));
  mudou();
  return true;
});
