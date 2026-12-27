// Folha do mestre (janela de baixo): adicionar inimigo (SRD ou à mão), painel do combatente, PV, condições e copiar de uma ficha.

import { CONDICOES } from '../regras.js';
import { toast } from '../interface.js';
import { carregarDados } from '../dados/carregar.js';
import { magiaPorId } from '../nucleo/catalogo.js';
import { $, esc, M, pjPorUid, combPorUid, acao, editor } from './estado.js';
import { salvarCamp, mudou } from './dados.js';
import { XP_ND, adicionarAoEncontro } from './encontros.js';
import { htmlParaJogadores, linhaAoVivo } from './cartao-sessao.js';
import { condicaoAoVivo, htmlPvDoJogador } from './ao-vivo-pedidos.js';
import { adicionarMonstros, tirarDoCombate } from './combate.js';
import { desfazivel } from './desfazer.js';
import { escolhido, fora } from './entradas.js';
import { aplicarAnotando } from './area.js';
import { anotar, nomeNaMesa } from './feito.js';
import { notarDerrotado, notarQuedas } from './registro-texto.js';
import { carregarFichas, fichaDe, htmlCriatura } from './ficha-criatura.js';
import { listaMonstros } from './lista-monstros.js';
import { htmlFichaJogador, quandoChegarFicha } from './ficha-jogador.js';
import { htmlEnvio, htmlLado } from './ficha-enviada.js';
import { htmlUsos } from './usos.js';
import { htmlOrdem } from './ordem.js';
import { htmlAtacar } from './atacar.js';
import { criaturaDe, botaoEditarDaLista } from './editar-combatente.js';
import { quandoFecharProprio } from '../proprio/janela.js';
import { avisarErro } from '../ui/erros.js';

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

export function desenharFolha() {
  const f = M.folha;
  if (!f || (M.larga && f.tipo === 'comb')) return;
  const titulo = $('#mf-titulo');
  const corpo = $('#mf-corpo');
  if (f.tipo === 'monstro') {
    titulo.textContent = f.encontro ? 'Inimigo no encontro' : 'Adicionar criatura';
    if (!$('#mf-busca', corpo)) {
      corpo.innerHTML = `
        ${htmlEnvio(f)}
        <input id="mf-busca" type="search" placeholder="Buscar criatura (goblin, bandido, dragão…)" autocomplete="off" value="${esc(f.busca || '')}">
        <div class="m-qtd"><span>Quantos</span>
          <button type="button" class="icone" data-m="qtd" data-d="-1" aria-label="Menos">−</button><b id="mf-n">${f.qtd}</b>
          <button type="button" class="icone" data-m="qtd" data-d="1" aria-label="Mais">+</button></div>
        <div id="mf-lista"></div>
        <button type="button" class="link" data-acao="proprio-criar" data-cat="monstro">Criar monstro próprio</button>
        <details class="m-mao"><summary>Criatura à mão (NPC ou outro)</summary>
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
    const m = criaturaDe(x);
    if (x.srd && !M.monstros) carregarMonstros();
    titulo.textContent = x.nome;
    const dados = pj
      ? [pj.ca && `CA ${esc(pj.ca)}`, pj.pvMax && `PV máximo ${esc(pj.pvMax)}`, pj.perc && `Percepção ${esc(pj.perc)}`, pj.intu && `Intuição ${esc(pj.intu)}`, pj.inv && `Investigação ${esc(pj.inv)}`, pj.cd && `CD ${esc(pj.cd)}`].filter(Boolean).join(' · ')
      : [x.ca && `CA ${esc(x.ca)}`, m && !m.ficha && `ND ${fracao(m.nd)}`, m && esc(m.tipo)].filter(Boolean).join(' · ');
    corpo.innerHTML = `
      ${dados ? `<p class="dica m-dados">${dados}</p>` : ''}
      ${pj ? '' : `<button type="button" class="botao largo" data-m="editar-comb" data-uid="${x.uid}">Editar ficha</button>`}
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
      ${htmlAtacar(x)}
      ${htmlUsos(x)}
      ${htmlOrdem(x)}
      <h3 class="pers-secao">Condições</h3>
      <div class="tags condicoes">${CONDICOES.map((c) => `<span class="tag cond" role="button" tabindex="0" data-m="cond-alternar" data-id="${c.id}" aria-pressed="${x.cond.includes(c.id)}">${c.nome}</span>`).join('')}</div>
      ${pj ? '' : htmlLado(x)}
      ${m ? htmlFicha(m) : ''}
      ${pj ? htmlFichaJogador(pj) : ''}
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
      ${botaoEditarDaLista(m.id)}
      ${ficha ? htmlCriatura(ficha, { abrirMagia: true }) : `
      <p class="dica m-espaco">CA ${m.ca} · PV ${m.pv}${m.dv ? ` (${esc(m.dv)})` : ''} · ${m.ficha ? '' : `ND ${fracao(m.nd)} · ${m.xp} XP · `}${esc(m.tipo)}</p>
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
quandoChegarFicha(() => redesenhar());
quandoFecharProprio(() => { if (aberta()) desenharFolha(); });
/** Refaz a janela aberta e, na mesa do computador, a ficha ao lado. */
function redesenhar() {
  if (aberta() && (M.folha?.tipo === 'comb' || M.folha?.tipo === 'criatura')) desenharFolha();
  if (M.camp && M.larga && M.aba === 'combate') M.ctx.render();
}

/** Põe as criaturas dos livros na mesma lista (o conteúdo próprio troca os dele nela), por nome. */
function juntarLivros(lista, livros) {
  if (!lista.some((m) => m.fonte)) lista.push(...livros);
  return lista.sort((a, b) => (Boolean(b.proprio) - Boolean(a.proprio)) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

let carregando = null;
export function carregarMonstros() {
  if (M.monstros) return Promise.resolve();
  carregando ||= buscarMonstros().finally(() => { carregando = null; });
  return carregando;
}
async function buscarMonstros() {
  try {
    const [srd, livros] = await Promise.all([carregarDados('monstros'), carregarDados('monstros-livros')]);
    M.monstros = juntarLivros(srd, livros);
  } catch (e) {
    M.monstros = []; // a tela segue sem a lista; “Criatura à mão” continua servindo
    avisarErro('carregar a lista de monstros', e, { tentar: () => { M.monstros = null; carregarMonstros(); } });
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
    adicionarAoEncontro(M.folha.encontro, { srd: m.id, nome: m.nome, xp: m.ficha ? 0 : m.xp, ca: String(m.ca), pv: m.pv, des: m.des }, M.folha.qtd);
    fecharFolha();
    return mudou();
  }
  adicionarMonstros({ nome: m.nome, ca: m.ca, pv: m.pv, des: m.des, srd: m.id, xp: m.ficha ? 0 : m.xp }, M.folha.qtd, M.folha.lado === 'aliado');
  fecharFolha();
  mudou();
});
acao('monstro-mao', () => {
  const nome = $('#mf-nome').value.trim();
  if (!nome) { toast('Dê um nome à criatura', 'aviso'); return $('#mf-nome').focus(); }
  const extra = { nome, ca: $('#mf-ca').value.trim(), pv: Number($('#mf-pv').value) || 0, des: Number($('#mf-des').value) || 0 };
  if (M.folha.encontro) {
    adicionarAoEncontro(M.folha.encontro, { ...extra, srd: '', xp: XP_ND[$('#mf-nd').value.trim()] || 0 }, M.folha.qtd);
    fecharFolha();
    return mudou();
  }
  adicionarMonstros(extra, M.folha.qtd, M.folha.lado === 'aliado');
  fecharFolha();
  mudou();
});
acao('tirar', (alvo, uid) => {
  const nome = combPorUid(uid)?.nome || 'Criatura';
  if (M.sel === uid) M.sel = null;
  M.area?.delete(uid);
  if (M.folha?.uid === uid) fecharFolha();
  desfazivel(`${nome} saiu do combate`, () => M.camp, 'combate', () => {
    notarDerrotado(combPorUid(uid));
    tirarDoCombate(uid, M.larga);
  });
});
acao('pv', (alvo, uid) => abrirFolha({ tipo: 'pv', uid }));
acao('pv-aplicar', (alvo) => {
  const x = combatenteAtual();
  const campo = $('#mf-qtd').value.trim();
  const qtd = campo === '' ? 1 : Math.max(0, Math.floor(Number(campo) || 0));
  if (!qtd) return;
  if (M.larga) { $('#mf-qtd').value = ''; return aplicarAnotando([x.uid], alvo.dataset.t, qtd); }
  // No celular o dano na criatura também tem "Desfazer".
  if (x.tipo === 'mon') { aplicarAnotando([x.uid], alvo.dataset.t, qtd); return desenharFolha(); }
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
  if (x.tipo === 'pj') condicaoAoVivo(x.ref, x.nome, id, x.cond.includes(id));
  else anotar({ a: nomeNaMesa(x.uid), r: `${x.cond.includes(id) ? 'Condição' : 'Saiu a condição'}: ${CONDICOES.find((c) => c.id === id)?.nome || id}` }, [x.uid]);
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
