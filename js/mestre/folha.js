// Folha do mestre (janela de baixo): adicionar inimigo (SRD ou à mão), painel do combatente, PV, condições e copiar de uma ficha.

import { CONDICOES } from '../regras.js';
import { toast } from '../interface.js';
import { carregarDados } from '../dados/carregar.js';
import { magiaPorId } from '../nucleo/catalogo.js';
import { $, esc, semAcento, M, pjPorUid, combPorUid, acao, editor } from './estado.js';
import { salvarCamp, mudou } from './dados.js';
import { XP_ND, adicionarAoEncontro } from './encontros.js';
import { htmlParaJogadores, linhaAoVivo } from './cartao-sessao.js';
import { htmlPvDoJogador } from './ao-vivo-pedidos.js';
import { adicionarMonstros, proximoTurno } from './combate.js';
import { entradaDe, escolhido, fora } from './entradas.js';
import { aplicarComAviso } from './area.js';
import { notarDerrotado, notarQuedas } from './registro-texto.js';
import { carregarFichas, fichaDe, htmlCriatura } from './ficha-criatura.js';
import { seloProprio } from '../proprio/marcas.js';
import { quandoFecharProprio } from '../proprio/janela.js';

export function abrirFolha(f) {
  M.folha = f;
  desenharFolha();
  const dlg = $('#mestre-folha');
  dlg.classList.toggle('alta', !f.curta);
  if (!dlg.open) dlg.showModal();
  if (f.tipo === 'monstro') setTimeout(() => $('#mf-busca')?.focus(), 300);
  if (f.tipo === 'pv') setTimeout(() => $('#mf-qtd')?.focus(), 300);
}
export function fecharFolha() {
  const dlg = $('#mestre-folha');
  if (dlg.open) dlg.close();
  M.folha = null;
}

const aberta = () => Boolean($('#mestre-folha')?.open);
/** Combatente em que os botões de PV e condição agem: o da janela aberta ou, na mesa do computador, o da ficha ao lado. */
const combatenteAtual = () => (aberta() ? combPorUid(M.folha?.uid) : escolhido());

export const fracao = (nd) => ({ 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' }[nd] || String(nd));

export const htmlAtaques = (m) => (m.at.length || m.lend ? `
        <h3 class="pers-secao">Ataques${m.multi ? ' <small>(tem ataque múltiplo)</small>' : ''}</h3>
        <ul class="m-ataques">${m.at.map((a) => `<li><b>${esc(a.n)}</b>${a.r ? ` (recarga ${a.r})` : ''}: ${[a.a != null ? `${a.a >= 0 ? '+' : ''}${a.a} para acertar` : '', a.cd ? `CD ${a.cd}` : '', a.d ? esc(a.d) : ''].filter(Boolean).join(', ')}</li>`).join('')}</ul>
        ${m.lend ? '<p class="dica">Tem ações lendárias.</p>' : ''}` : '');

/** 20 ou 1 que saiu no dado de alguém: vai para o Diário de hoje (js/mestre/registro.js). */
export const botoesNatural = (x) => [20, 1].map((v) => `<button type="button" class="link" data-m="natural" data-uid="${x.uid}" data-v="${v}">Anotar ${v} natural</button>`).join('');

/** Os ataques em resumo ou a ficha inteira, com o botão que troca. */
export function htmlFicha(m, resumo = '') {
  const x = fichaDe(m);
  if (!x) carregarFichas().then((chegou) => chegou && redesenhar());
  const troca = `<button type="button" class="link" data-m="ver-ficha">${M.verFicha ? 'Resumir ficha' : 'Ver ficha completa'}</button>`;
  if (x && M.verFicha) return `${troca}${htmlCriatura(x, { semNumeros: true, abrirMagia: true })}`;
  return `${htmlAtaques(m)}${resumo}${x ? troca : ''}`;
}

function listaMonstros() {
  const termo = semAcento(M.folha.busca || '').trim();
  const achados = (M.monstros || []).filter((m) => !termo || semAcento(m.nome).includes(termo) || semAcento(m.en).includes(termo));
  if (!M.monstros) return '<p class="dica">Carregando monstros…</p>';
  if (!achados.length) return '<p class="dica">Nenhuma criatura com esse nome. Crie um monstro seu ou use "Inimigo à mão", para um NPC rápido.</p>';
  return `<ul class="lista-magias">${achados.slice(0, 60).map((m) => `
    <li class="sel-item">
      <div class="sel-texto"><b>${esc(m.nome)}${m.proprio ? ` ${seloProprio()}` : ''}</b><small>ND ${fracao(m.nd)} · CA ${m.ca} · PV ${m.pv}${m.dv ? ` (${esc(m.dv)})` : ''} · ${esc(m.tipo)}</small>
        <button type="button" class="link" data-m="ver-criatura" data-id="${m.id}" aria-label="Ver a ficha de ${esc(m.nome)}">Ver ficha</button></div>
      <button type="button" class="botao destaque" data-m="pegar-monstro" data-id="${m.id}" aria-label="Adicionar ${esc(m.nome)}">+</button>
    </li>`).join('')}</ul>${achados.length > 60 ? `<p class="dica">Mais ${achados.length - 60}: escreva mais do nome.</p>` : ''}`;
}

function desenharFolha() {
  const f = M.folha;
  if (!f || (M.larga && f.tipo === 'comb')) return;
  const titulo = $('#mf-titulo');
  const corpo = $('#mf-corpo');
  if (f.tipo === 'monstro') {
    titulo.textContent = f.encontro ? 'Inimigo no encontro' : 'Adicionar inimigo';
    if (!$('#mf-busca', corpo)) {
      corpo.innerHTML = `
        <input id="mf-busca" type="search" placeholder="Buscar criatura (goblin, bandido, dragão…)" autocomplete="off" value="${esc(f.busca || '')}">
        <div class="m-qtd"><span>Quantos</span>
          <button type="button" class="icone" data-m="qtd" data-d="-1" aria-label="Menos">−</button><b id="mf-n">${f.qtd}</b>
          <button type="button" class="icone" data-m="qtd" data-d="1" aria-label="Mais">+</button></div>
        <div id="mf-lista"></div>
        <button type="button" class="link" data-acao="proprio-criar" data-cat="monstro">Criar monstro próprio</button>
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
    const vivo = pj && M.aoVivo?.(x.ref);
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
      ${pj ? `<p class="dica m-info">${vivo ? `${linhaAoVivo(vivo)}, da ficha do jogador, ao vivo.` : 'Os PV do personagem ficam com o jogador, na ficha dele.'}</p>${htmlPvDoJogador(x.ref, 'm-pv-linha')}` : ''}
      <h3 class="pers-secao">Condições</h3>
      <div class="tags condicoes">${CONDICOES.map((c) => `<span class="tag cond" role="button" tabindex="0" data-m="cond-alternar" data-id="${c.id}" aria-pressed="${x.cond.includes(c.id)}">${c.nome}</span>`).join('')}</div>
      ${m ? htmlFicha(m) : ''}
      ${htmlParaJogadores(x)}
      <div class="m-links">${botoesNatural(x)}<button type="button" class="link perigo" data-m="tirar" data-uid="${x.uid}">Tirar do combate</button></div>`;
  } else if (f.tipo === 'criatura') {
    const m = M.monstros?.find((mm) => mm.id === f.id);
    if (!m) return fecharFolha();
    titulo.textContent = m.nome;
    const ficha = fichaDe(m);
    if (!ficha) carregarFichas().then((chegou) => chegou && redesenhar());
    corpo.innerHTML = `
      ${f.volta ? '<button type="button" class="link" data-m="voltar-lista">Voltar à lista</button>' : ''}
      <div class="m-qtd"><span>Quantos</span>
        <button type="button" class="icone" data-m="qtd" data-d="-1" aria-label="Menos">−</button><b id="mf-n">${f.qtd}</b>
        <button type="button" class="icone" data-m="qtd" data-d="1" aria-label="Mais">+</button></div>
      <button type="button" class="botao largo destaque" data-m="pegar-monstro" data-id="${m.id}">${f.encontro ? 'Pôr no encontro' : 'Pôr no combate'}</button>
      ${ficha ? htmlCriatura(ficha, { abrirMagia: true }) : `
      <p class="dica m-espaco">CA ${m.ca} · PV ${m.pv}${m.dv ? ` (${esc(m.dv)})` : ''} · ND ${fracao(m.nd)} · ${m.xp} XP · ${esc(m.tipo)}</p>
      ${htmlAtaques(m)}`}`;
  } else if (f.tipo === 'texto') {
    titulo.textContent = f.titulo;
    corpo.innerHTML = f.html;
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

// Monstro criado ou mudado na janela de conteúdo próprio: a lista e a ficha abertas por baixo acompanham.
quandoFecharProprio(() => { if (aberta()) desenharFolha(); });
/** Refaz a janela aberta e, na mesa do computador, a ficha ao lado. */
function redesenhar() {
  if (M.folha?.tipo === 'comb' || M.folha?.tipo === 'criatura') desenharFolha();
  if (M.camp && M.larga && M.aba === 'combate') M.ctx.render();
}

let carregando = null;
export function carregarMonstros() {
  if (M.monstros) return Promise.resolve();
  carregando ||= buscarMonstros().finally(() => { carregando = null; });
  return carregando;
}
async function buscarMonstros() {
  try {
    M.monstros = await carregarDados('monstros');
  } catch {
    M.monstros = [];
    toast('Não consegui carregar a lista de monstros. Use "Inimigo à mão".', 'erro');
  }
  if (M.folha?.tipo === 'monstro' || M.folha?.tipo === 'comb') desenharFolha();
  if (M.camp && M.larga && M.aba === 'combate') M.ctx.render();
}

acao('painel', (alvo, uid) => {
  if (!M.larga) return abrirFolha({ tipo: 'comb', uid });
  M.sel = uid;
  M.ctx.render();
});
acao('ver-ficha', () => {
  M.verFicha = !M.verFicha;
  sessionStorage.setItem('ficha-dnd:mesa-ficha', M.verFicha ? 'completa' : 'resumo');
  redesenhar();
});
acao('ver-magia', (alvo) => M.ctx.abrirMagia(magiaPorId.get(alvo.dataset.id)));
acao('ver-criatura', (alvo) => abrirFolha({ ...M.folha, tipo: 'criatura', id: alvo.dataset.id, volta: true }));
acao('voltar-lista', () => abrirFolha({ ...M.folha, tipo: 'monstro', volta: false }));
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
  adicionarMonstros({ nome: m.nome, ca: m.ca, pv: m.pv, des: m.des, srd: m.id, xp: m.xp }, M.folha.qtd);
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
  notarDerrotado(combPorUid(uid));
  // Na mesa do computador, a vez continua com o grupo se ainda houver alguém dele de pé.
  const irmao = M.larga && cb.vez === uid && entradaDe(uid).membros.find((x) => x.uid !== uid && !fora(x));
  if (irmao) cb.vez = irmao.uid;
  else if (cb.vez === uid) proximoTurno(1, M.larga);
  if (M.sel === uid) M.sel = null;
  M.area?.delete(uid);
  cb.lista = cb.lista.filter((x) => x.uid !== uid);
  if (cb.vez === uid) cb.vez = null;
  if (M.folha?.uid === uid) fecharFolha();
  mudou();
});
acao('pv', (alvo, uid) => abrirFolha({ tipo: 'pv', uid }));
acao('pv-aplicar', (alvo) => {
  const x = combatenteAtual();
  const campo = $('#mf-qtd').value.trim();
  const qtd = campo === '' ? 1 : Math.max(0, Math.floor(Number(campo) || 0));
  if (!qtd) return;
  if (M.larga) { $('#mf-qtd').value = ''; return aplicarComAviso([x.uid], alvo.dataset.t, qtd); }
  x.pv = alvo.dataset.t === 'dano' ? Math.max(0, x.pv - qtd) : Math.min(x.pvMax || Infinity, x.pv + qtd);
  if (x.pv === 0 && alvo.dataset.t === 'dano') toast(`${x.nome} caiu`, 'info');
  salvarCamp();
  M.ctx.render();
  desenharFolha();
});
acao('pv-cheio', () => {
  const x = combatenteAtual();
  x.pv = x.pvMax;
  salvarCamp();
  M.ctx.render();
  desenharFolha();
});
acao('cond', (alvo, uid) => abrirFolha({ tipo: 'cond', uid }));
acao('cond-alternar', (alvo) => {
  const x = combatenteAtual();
  const id = alvo.dataset.id;
  x.cond = x.cond.includes(id) ? x.cond.filter((k) => k !== id) : [...x.cond, id];
  notarQuedas();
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
