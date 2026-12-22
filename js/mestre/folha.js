// Folha do mestre (janela de baixo): adicionar inimigo (SRD ou à mão), painel do combatente, PV, condições e copiar de uma ficha.

import { CONDICOES } from '../regras.js';
import { toast } from '../interface.js';
import { carregarDados } from '../dados/carregar.js';
import { $, esc, semAcento, M, pjPorUid, combPorUid, acao, editor } from './estado.js';
import { salvarCamp, mudou } from './dados.js';
import { XP_ND, adicionarAoEncontro } from './encontros.js';
import { adicionarMonstros, proximoTurno } from './combate.js';

export function abrirFolha(f) {
  M.folha = f;
  desenharFolha();
  const dlg = $('#mestre-folha');
  if (!dlg.open) dlg.showModal();
  if (f.tipo === 'monstro') setTimeout(() => $('#mf-busca')?.focus(), 300);
  if (f.tipo === 'pv') setTimeout(() => $('#mf-qtd')?.focus(), 300);
}
export function fecharFolha() {
  const dlg = $('#mestre-folha');
  if (dlg.open) dlg.close();
  M.folha = null;
}

const fracao = (nd) => ({ 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' }[nd] || String(nd));

function listaMonstros() {
  const termo = semAcento(M.folha.busca || '').trim();
  const achados = (M.monstros || []).filter((m) => !termo || semAcento(m.nome).includes(termo) || semAcento(m.en).includes(termo));
  if (!M.monstros) return '<p class="dica">Carregando monstros…</p>';
  if (!achados.length) return '<p class="dica">Nenhuma criatura com esse nome no SRD. Use "Inimigo à mão" abaixo, para um NPC ou qualquer outro.</p>';
  return `<ul class="lista-magias">${achados.slice(0, 60).map((m) => `
    <li class="sel-item">
      <div class="sel-texto"><b>${esc(m.nome)}</b><small>ND ${fracao(m.nd)} · CA ${m.ca} · PV ${m.pv} (${esc(m.dv)}) · ${esc(m.tipo)}</small></div>
      <button type="button" class="botao destaque" data-m="pegar-monstro" data-id="${m.id}" aria-label="Adicionar ${esc(m.nome)}">+</button>
    </li>`).join('')}</ul>${achados.length > 60 ? `<p class="dica">Mais ${achados.length - 60}: escreva mais do nome.</p>` : ''}`;
}

function desenharFolha() {
  const f = M.folha;
  if (!f) return;
  const titulo = $('#mf-titulo');
  const corpo = $('#mf-corpo');
  if (f.tipo === 'monstro') {
    titulo.textContent = f.encontro ? 'Inimigo no encontro' : 'Adicionar inimigo';
    if (!$('#mf-busca', corpo)) {
      corpo.innerHTML = `
        <input id="mf-busca" type="search" placeholder="Buscar criatura do SRD (goblin, bandido, dragão…)" autocomplete="off" value="${esc(f.busca || '')}">
        <div class="m-qtd"><span>Quantos</span>
          <button type="button" class="icone" data-m="qtd" data-d="-1" aria-label="Menos">−</button><b id="mf-n">${f.qtd}</b>
          <button type="button" class="icone" data-m="qtd" data-d="1" aria-label="Mais">+</button></div>
        <div id="mf-lista"></div>
        <details class="m-mao"><summary>Inimigo à mão (NPC ou outro)</summary>
          <label class="campo"><span>Nome</span><input id="mf-nome" autocomplete="off"></label>
          <div class="grade-3">
            <label class="campo"><span>CA</span><input id="mf-ca" inputmode="numeric"></label>
            <label class="campo"><span>PV</span><input id="mf-pv" inputmode="numeric"></label>
            <label class="campo"><span>Mod. inic.</span><input id="mf-des" inputmode="numeric" placeholder="0"></label>
          </div>
          ${f.encontro ? '<label class="campo"><span>ND (para a dificuldade)</span><input id="mf-nd" placeholder="Ex.: 1/2, 3"></label>' : ''}
          <button type="button" class="botao largo destaque" data-m="monstro-mao">Adicionar</button>
        </details>`;
    }
    $('#mf-n', corpo).textContent = f.qtd;
    $('#mf-lista', corpo).innerHTML = listaMonstros();
  } else if (f.tipo === 'pv') {
    const x = combPorUid(f.uid);
    if (!x) return fecharFolha();
    titulo.textContent = `PV de ${x.nome}`;
    corpo.innerHTML = `
      <p class="m-pv-grande"><b>${x.pv}</b> / ${x.pvMax}</p>
      <label class="campo"><span>Quanto (vazio vale 1)</span><input id="mf-qtd" type="number" inputmode="numeric" min="0" placeholder="1"></label>
      <div class="botoes">
        <button type="button" class="botao perigo" data-m="pv-aplicar" data-t="dano">− Dano</button>
        <button type="button" class="botao sucesso" data-m="pv-aplicar" data-t="cura">+ Cura</button>
      </div>
      <button type="button" class="link m-espaco" data-m="pv-cheio">Voltar ao PV cheio</button>`;
  } else if (f.tipo === 'cond') {
    const x = combPorUid(f.uid);
    if (!x) return fecharFolha();
    titulo.textContent = `Condições de ${x.nome}`;
    corpo.innerHTML = `
      <div class="tags condicoes">${CONDICOES.map((c) => `<span class="tag cond" role="button" tabindex="0" data-m="cond-alternar" data-id="${c.id}" aria-pressed="${x.cond.includes(c.id)}">${c.nome}</span>`).join('')}</div>
      <p class="dica abaixo">Toque na condição marcada, na lista do combate, para ver a regra.</p>`;
  } else if (f.tipo === 'comb') {
    const x = combPorUid(f.uid);
    if (!x) return fecharFolha();
    const pj = x.tipo === 'pj' ? pjPorUid(x.ref) : null;
    const m = x.srd && M.monstros?.find((mm) => mm.id === x.srd);
    if (x.srd && !M.monstros) carregarMonstros();
    titulo.textContent = x.nome;
    const dados = pj
      ? [pj.ca && `CA ${esc(pj.ca)}`, pj.perc && `Percepção ${esc(pj.perc)}`, pj.intu && `Intuição ${esc(pj.intu)}`, pj.inv && `Investigação ${esc(pj.inv)}`, pj.cd && `CD ${esc(pj.cd)}`].filter(Boolean).join(' · ')
      : [x.ca && `CA ${esc(x.ca)}`, m && `ND ${fracao(m.nd)}`, m && esc(m.tipo)].filter(Boolean).join(' · ');
    corpo.innerHTML = `
      ${dados ? `<p class="dica m-dados">${dados}</p>` : ''}
      ${x.tipo === 'mon' && x.pvMax ? `
        <h3 class="pers-secao">Pontos de vida</h3>
        <p class="m-pv-grande"><b>${x.pv}</b> / ${x.pvMax}</p>
        <div class="m-pv-linha">
          <input id="mf-qtd" type="number" inputmode="numeric" min="0" placeholder="1" aria-label="Quanto (vazio vale 1)">
          <button type="button" class="botao perigo" data-m="pv-aplicar" data-t="dano">− Dano</button>
          <button type="button" class="botao sucesso" data-m="pv-aplicar" data-t="cura">+ Cura</button>
        </div>
        ${x.pv < x.pvMax ? '<button type="button" class="link m-espaco" data-m="pv-cheio">Voltar ao PV cheio</button>' : ''}` : ''}
      ${pj ? '<p class="dica">Os PV do personagem ficam com o jogador, na ficha dele.</p>' : ''}
      <h3 class="pers-secao">Condições</h3>
      <div class="tags condicoes">${CONDICOES.map((c) => `<span class="tag cond" role="button" tabindex="0" data-m="cond-alternar" data-id="${c.id}" aria-pressed="${x.cond.includes(c.id)}">${c.nome}</span>`).join('')}</div>
      ${m && (m.at.length || m.lend) ? `
        <h3 class="pers-secao">Ataques${m.multi ? ' <small>(tem ataque múltiplo)</small>' : ''}</h3>
        <ul class="m-ataques">${m.at.map((a) => `<li><b>${esc(a.n)}</b>${a.r ? ` (recarga ${a.r})` : ''}: ${[a.a != null ? `${a.a >= 0 ? '+' : ''}${a.a} para acertar` : '', a.cd ? `CD ${a.cd}` : '', a.d ? esc(a.d) : ''].filter(Boolean).join(', ')}</li>`).join('')}</ul>
        ${m.lend ? '<p class="dica">Tem ações lendárias.</p>' : ''}` : ''}
      <button type="button" class="link perigo m-espaco" data-m="tirar" data-uid="${x.uid}">Tirar do combate</button>`;
  } else if (f.tipo === 'pj-local') {
    titulo.textContent = 'Copiar de uma ficha';
    const fichas = M.ctx.listarFichas();
    corpo.innerHTML = `
      <p class="dica">Fichas salvas neste aparelho. O cartão do grupo pega CA, PV, passivas e CD; dá para mudar tudo depois.</p>
      <ul class="lista-magias">${fichas.map((x) => `
        <li class="sel-item"><div class="sel-texto"><b>${esc(x.nome || 'Sem nome')}</b><small>${esc(M.ctx.resumirFicha(x).classe)}</small></div>
        <button type="button" class="botao destaque" data-m="pegar-ficha" data-id="${x.id}" aria-label="Copiar ${esc(x.nome || 'ficha')}">+</button></li>`).join('')}</ul>`;
  }
}

export async function carregarMonstros() {
  if (M.monstros) return;
  try {
    M.monstros = await carregarDados('monstros');
  } catch {
    M.monstros = [];
    toast('Não consegui carregar a lista de monstros. Use "Inimigo à mão".', 'erro');
  }
  if (M.folha?.tipo === 'monstro' || M.folha?.tipo === 'comb') desenharFolha();
}

acao('painel', (alvo, uid) => abrirFolha({ tipo: 'comb', uid }));
acao('add-monstro', () => {
  abrirFolha({ tipo: 'monstro', busca: '', qtd: 1 });
  return carregarMonstros();
});
acao('qtd', (alvo) => {
  M.folha.qtd = Math.min(20, Math.max(1, M.folha.qtd + Number(alvo.dataset.d)));
  desenharFolha();
});
acao('pegar-monstro', (alvo) => {
  const m = M.monstros.find((x) => x.id === alvo.dataset.id);
  if (!m) return;
  if (M.folha.encontro) {
    adicionarAoEncontro(M.folha.encontro, { srd: m.id, nome: m.nome, xp: m.xp, ca: String(m.ca), pv: m.pv, des: m.des }, M.folha.qtd);
    fecharFolha();
    return mudou();
  }
  adicionarMonstros({ nome: m.nome, ca: m.ca, pv: m.pv, des: m.des, srd: m.id }, M.folha.qtd);
  fecharFolha();
  mudou();
});
acao('monstro-mao', () => {
  const nome = $('#mf-nome').value.trim();
  if (!nome) { toast('Dê um nome ao inimigo', 'aviso'); return $('#mf-nome').focus(); }
  const extra = { nome, ca: $('#mf-ca').value.trim(), pv: Number($('#mf-pv').value) || 0, des: Number($('#mf-des').value) || 0 };
  if (M.folha.encontro) {
    adicionarAoEncontro(M.folha.encontro, { ...extra, srd: '', xp: XP_ND[$('#mf-nd').value.trim()] || 0 }, M.folha.qtd);
    fecharFolha();
    return mudou();
  }
  adicionarMonstros(extra, M.folha.qtd);
  fecharFolha();
  mudou();
});
acao('tirar', (alvo, uid) => {
  const cb = M.camp.combate;
  if (cb.vez === uid) proximoTurno(1);
  cb.lista = cb.lista.filter((x) => x.uid !== uid);
  if (cb.vez === uid) cb.vez = null;
  if (M.folha?.uid === uid) fecharFolha();
  mudou();
});
acao('pv', (alvo, uid) => abrirFolha({ tipo: 'pv', uid }));
acao('pv-aplicar', (alvo) => {
  const x = combPorUid(M.folha.uid);
  const campo = $('#mf-qtd').value.trim();
  const qtd = campo === '' ? 1 : Math.max(0, Math.floor(Number(campo) || 0));
  if (!qtd) return;
  x.pv = alvo.dataset.t === 'dano' ? Math.max(0, x.pv - qtd) : Math.min(x.pvMax || Infinity, x.pv + qtd);
  if (x.pv === 0 && alvo.dataset.t === 'dano') toast(`${x.nome} caiu`, 'info');
  salvarCamp();
  M.ctx.render();
  desenharFolha();
});
acao('pv-cheio', () => {
  const x = combPorUid(M.folha.uid);
  x.pv = x.pvMax;
  salvarCamp();
  M.ctx.render();
  desenharFolha();
});
acao('cond', (alvo, uid) => abrirFolha({ tipo: 'cond', uid }));
acao('cond-alternar', (alvo) => {
  const x = combPorUid(M.folha.uid);
  const id = alvo.dataset.id;
  x.cond = x.cond.includes(id) ? x.cond.filter((k) => k !== id) : [...x.cond, id];
  salvarCamp();
  M.ctx.render();
  desenharFolha();
});

editor((el, ev) => {
  if (el.id !== 'mf-busca') return false;
  // 'change' chega ao sair do campo (ao tocar num resultado): redesenhar a lista aí perde o toque.
  if (!M.folha || ev?.type === 'change') return true;
  M.folha.busca = el.value;
  $('#mf-lista').innerHTML = listaMonstros();
  return true;
});
