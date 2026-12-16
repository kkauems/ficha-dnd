// Preparação do modo mestre: sessões planejadas com objetivo, cenas, encontros e tesouros.

import { novoUid } from '../regras.js';
import { toast, confirmar } from '../interface.js';
import { $, esc, M, sessaoPorUid, encontroPorUid, acao, editor, desenhos } from './estado.js';
import { salvarCamp, mudou } from './dados.js';
import { niveisDoGrupo, nivelMedio, dificuldade, xpDaSessao } from './encontros.js';
import { adicionarGrupo, adicionarMonstros } from './combate.js';
import { abrirFolha, carregarMonstros } from './folha.js';
import { irPara } from './desenho.js';

function htmlEncontro(e) {
  const d = dificuldade(e);
  return `
    <div class="m-encontro">
      <div class="m-enc-topo">
        <input data-m-encontro="${e.uid}" value="${esc(e.nome)}" aria-label="Nome do encontro" autocomplete="off">
        <button type="button" class="icone perigo" data-m="tirar-encontro" data-uid="${e.uid}" aria-label="Excluir ${esc(e.nome)}">✕</button>
      </div>
      ${e.inimigos.length ? `<ul class="m-inimigos">${e.inimigos.map((i) => `
        <li><input type="number" inputmode="numeric" min="1" data-m-qtd="${i.uid}" value="${i.qtd}" aria-label="Quantos ${esc(i.nome)}"><span>× <b>${esc(i.nome)}</b><small>${[i.ca && `CA ${esc(i.ca)}`, i.pv && `PV ${i.pv}`, i.xp && `${i.xp} XP`].filter(Boolean).join(' · ')}</small></span>
        <button type="button" class="icone" data-m="tirar-inimigo" data-uid="${i.uid}" aria-label="Tirar ${esc(i.nome)}">✕</button></li>`).join('')}</ul>` : '<p class="dica">Nenhum inimigo ainda.</p>'}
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
    <section class="cartao">
      <h2>Preparação</h2>
      <p class="dica">Planeje a próxima sessão: o objetivo, as cenas, os encontros e os tesouros. ${niveis.length ? `A dificuldade é calculada para ${niveis.length} personage${niveis.length === 1 ? 'm' : 'ns'} de nível ${nivelMedio()}.` : 'Para calcular a dificuldade, escreva o nível nos cartões do Grupo ou na aba Campanha.'}</p>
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
        <h3>Cenas</h3>
        ${x.cenas.length ? `<ul class="m-cenas">${x.cenas.map((c) => `<li><input type="checkbox" data-m-cena="${c.uid}" ${c.feita ? 'checked' : ''} aria-label="Cena feita"><input data-m-cena="${c.uid}" value="${esc(c.t)}" placeholder="O que acontece" autocomplete="off"><button type="button" class="icone" data-m="tirar-cena" data-uid="${c.uid}" aria-label="Tirar cena">✕</button></li>`).join('')}</ul>` : ''}
        <button type="button" class="link" data-m="nova-cena" data-uid="${x.uid}">+ Cena</button>
        <h3>Encontros</h3>
        ${x.encontros.map(htmlEncontro).join('')}
        <button type="button" class="link" data-m="novo-encontro" data-uid="${x.uid}">+ Encontro</button>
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
  M.camp.sessoes = M.camp.sessoes.filter((s2) => s2.uid !== uid);
  mudou();
});
acao('nova-cena', (alvo, uid) => {
  const x = sessaoPorUid(uid);
  const c = { uid: novoUid(), t: '', feita: false };
  x.cenas.push(c);
  mudou();
  setTimeout(() => $(`[data-m-cena="${c.uid}"]`)?.focus(), 50);
});
acao('tirar-cena', (alvo, uid) => {
  for (const x of M.camp.sessoes) x.cenas = x.cenas.filter((c) => c.uid !== uid);
  mudou();
});
acao('novo-encontro', (alvo, uid) => {
  const x = sessaoPorUid(uid);
  x.encontros.push({ uid: novoUid(), nome: `Encontro ${x.encontros.length + 1}`, inimigos: [] });
  mudou();
});
acao('tirar-encontro', (alvo, uid) => {
  for (const x of M.camp.sessoes) x.encontros = x.encontros.filter((e) => e.uid !== uid);
  mudou();
});
acao('inimigo-encontro', (alvo, uid) => {
  abrirFolha({ tipo: 'monstro', busca: '', qtd: 1, encontro: uid });
  return carregarMonstros();
});
acao('tirar-inimigo', (alvo, uid) => {
  for (const x of M.camp.sessoes) for (const e of x.encontros) e.inimigos = e.inimigos.filter((i) => i.uid !== uid);
  mudou();
});
acao('encontro-combate', (alvo, uid) => {
  const e = encontroPorUid(uid);
  if (!e?.inimigos.length) return toast('Este encontro ainda não tem inimigos', 'aviso');
  for (const i of e.inimigos) adicionarMonstros(i, i.qtd);
  adicionarGrupo(true);
  salvarCamp();
  irPara('combate');
});
acao('sessao-jogada', (alvo, uid) => {
  const x = sessaoPorUid(uid);
  x.jogada = true;
  const d = {
    uid: novoUid(), data: x.data || new Date().toISOString().slice(0, 10), titulo: x.titulo, resumo: '', xp: M.camp.progressao === 'xp' && xpDaSessao(x) ? String(Math.floor(xpDaSessao(x) / Math.max(1, M.camp.pjs.length))) : '',
    tesouros: x.tesouros,
  };
  M.camp.diario.unshift(d);
  M.abertas.add(d.uid);
  salvarCamp();
  toast('Sessão levada para o Diário. Escreva o resumo lá.', 'sucesso', { duracao: 5000 });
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
  for (const x of M.camp.sessoes) for (const c of x.cenas) if (c.uid === el.dataset.mCena) {
    if (el.type === 'checkbox') { c.feita = el.checked; salvarCamp(); M.ctx.render(); return true; }
    c.t = el.value;
  }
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
