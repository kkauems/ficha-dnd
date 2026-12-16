// Modo mestre: um caderno de apoio para conduzir a sessão.
// Princípio: o app ajuda, a mesa manda. Nada aqui exige que os jogadores usem o app,
// e toda rolagem aceita o número que saiu no dado físico.

import { CONDICOES, novoUid } from './regras.js';
import { toast, confirmar, destacar } from './interface.js';
import { ic } from './icones.js';
import { carregarDados } from './dados/carregar.js';

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CH_INDICE = 'ficha-dnd:campanhas';
const CH_ATUAL = 'ficha-dnd:campanha';
const CH_MODO = 'ficha-dnd:modo';
const chCamp = (id) => `ficha-dnd:c:${id}`;
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

let ctx = null; // funções do app: render, abrirPersonagens, abrirRegraCondicao, resumirFicha, listarFichas, baixarArquivo
let camp = null; // campanha aberta no modo mestre
let aba = sessionStorage.getItem('ficha-dnd:abaMestre') || 'combate';
let navOriginal = '';
let folha = null; // o que a folha do mestre mostra agora
let monstros = null; // carregados só quando o mestre procura um

// ---------- dados ----------

function lerJSON(chave) {
  try { return JSON.parse(localStorage.getItem(chave) || 'null'); } catch { return null; }
}
function gravar(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); return true; } catch {
    toast('Não foi possível salvar neste aparelho. Exporte um backup.', 'erro');
    return false;
  }
}
const indice = () => (Array.isArray(lerJSON(CH_INDICE)) ? lerJSON(CH_INDICE) : []);

const TIPOS_MUNDO = [['npc', 'NPC', 'NPCs'], ['lugar', 'Lugar', 'Lugares'], ['faccao', 'Facção', 'Facções'], ['missao', 'Missão', 'Missões'], ['gancho', 'Gancho', 'Ganchos']];
const pjNovo = (x = {}) => ({
  uid: novoUid(), nome: '', jogador: '', classe: '', ca: '', pvMax: '', perc: '', intu: '', inv: '', cd: '', notas: '', atualizado: '', ...x,
});

function normalizarCamp(c) {
  const txt = (v) => String(v ?? '');
  const lista = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const cb = c.combate || {};
  return {
    id: txt(c.id) || novoId(),
    nome: txt(c.nome) || 'Campanha',
    progressao: c.progressao === 'xp' ? 'xp' : 'marcos',
    nivelGrupo: txt(c.nivelGrupo),
    sessoes: lista(c.sessoes).map((x) => ({
      uid: txt(x.uid) || novoUid(), titulo: txt(x.titulo), data: txt(x.data), objetivo: txt(x.objetivo), tesouros: txt(x.tesouros),
      jogada: Boolean(x.jogada),
      cenas: lista(x.cenas).map((c2) => ({ uid: txt(c2.uid) || novoUid(), t: txt(c2.t), feita: Boolean(c2.feita) })),
      encontros: lista(x.encontros).map((e) => ({
        uid: txt(e.uid) || novoUid(), nome: txt(e.nome),
        inimigos: lista(e.inimigos).map((i) => ({ uid: txt(i.uid) || novoUid(), srd: txt(i.srd), nome: txt(i.nome), qtd: Math.max(1, Number(i.qtd) || 1), xp: Number(i.xp) || 0, ca: txt(i.ca), pv: Number(i.pv) || 0, des: Number(i.des) || 0 })),
      })),
    })),
    mundo: lista(c.mundo).map((x) => ({
      uid: txt(x.uid) || novoUid(), tipo: TIPOS_MUNDO.some(([k]) => k === x.tipo) ? x.tipo : 'npc', nome: txt(x.nome), texto: txt(x.texto),
      etiquetas: txt(x.etiquetas), feita: Boolean(x.feita),
    })),
    diario: lista(c.diario).map((x) => ({ uid: txt(x.uid) || novoUid(), data: txt(x.data), titulo: txt(x.titulo), resumo: txt(x.resumo), xp: txt(x.xp), tesouros: txt(x.tesouros) })),
    pjs: lista(c.pjs).map((p) => pjNovo(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, txt(v)])))),
    combate: {
      rodada: Math.max(1, Number(cb.rodada) || 1),
      vez: cb.vez ? txt(cb.vez) : null,
      lista: lista(cb.lista).map((x) => ({
        uid: txt(x.uid) || novoUid(), tipo: x.tipo === 'pj' ? 'pj' : 'mon', ref: txt(x.ref), srd: txt(x.srd), nome: txt(x.nome),
        ini: x.ini === '' || x.ini == null || !Number.isFinite(Number(x.ini)) ? '' : Number(x.ini),
        desIni: Number(x.desIni) || 0, ca: txt(x.ca), pv: Number(x.pv) || 0, pvMax: Number(x.pvMax) || 0,
        cond: Array.isArray(x.cond) ? x.cond.filter((k) => CONDICOES.some((cd) => cd.id === k)) : [],
        ordem: Number(x.ordem) || 0,
      })),
    },
  };
}

function salvarCamp() {
  if (!camp) return;
  gravar(chCamp(camp.id), camp);
}
function lerCamp(id) {
  const c = lerJSON(chCamp(id));
  return c && typeof c === 'object' ? normalizarCamp(c) : null;
}
export function listarCampanhas() {
  return indice().map(lerCamp).filter(Boolean);
}
function criarCampanha(nome) {
  const c = normalizarCamp({ nome });
  gravar(chCamp(c.id), c);
  gravar(CH_INDICE, [...indice(), c.id]);
  return c;
}

// ---------- entrar e sair ----------

export const ativo = () => Boolean(camp);
export const nomeCampanha = () => camp?.nome || '';

export function iniciar(funcoes) {
  ctx = funcoes;
  if (localStorage.getItem(CH_MODO) === 'mestre') {
    camp = lerCamp(localStorage.getItem(CH_ATUAL));
    if (!camp) localStorage.removeItem(CH_MODO);
  }
  document.addEventListener('click', aoClicar);
  document.addEventListener('input', aoEditar);
  document.addEventListener('change', aoEditar);
}

export function entrar(id) {
  const c = lerCamp(id);
  if (!c) return toast('Não encontrei essa campanha', 'erro');
  camp = c;
  localStorage.setItem(CH_MODO, 'mestre');
  localStorage.setItem(CH_ATUAL, c.id);
  ctx.render();
  window.scrollTo(0, 0);
  destacar($('#painel'), 'anim-aba');
}

export function sair() {
  salvarCamp();
  camp = null;
  localStorage.removeItem(CH_MODO);
  document.body.classList.remove('modo-mestre');
  $('#chip-rodada').hidden = true;
  $('.topo-status').hidden = false;
  if (navOriginal) { $('.abas').innerHTML = navOriginal; navOriginal = ''; }
  const barra = $('#barra-sub');
  if (barra) { barra.innerHTML = ''; delete barra.dataset.grupo; }
}

// ---------- desenho ----------

// Abas de baixo e as sub-abas de cada uma.
const GRUPOS_MESTRE = { sessao: [['combate', 'Combate'], ['preparo', 'Preparação']], grupo: [['grupo', 'Grupo']], mundo: [['mundo', 'Mundo'], ['diario', 'Diário']], campanha: [['campanha', 'Campanha']] };
// Ordem escolhida pela pessoa: cartões de cada aba e sub-abas de cada grupo (no aparelho todo).
const CH_ORDEM = 'ficha-dnd:ordem-mestre';
const ordem = (() => { try { const o = JSON.parse(localStorage.getItem(CH_ORDEM)) || {}; return { cartoes: o.cartoes || {}, subs: o.subs || {} }; } catch { return { cartoes: {}, subs: {} }; } })();
const salvarOrdem = () => { try { localStorage.setItem(CH_ORDEM, JSON.stringify(ordem)); } catch { /* sem espaço */ } };
function ordenarPor(itens, chave, salva) {
  if (!salva?.length) return itens;
  let ultimo = -1;
  return itens.map((x, i) => { const k = salva.indexOf(chave(x)); ultimo = k >= 0 ? k : ultimo + 0.001; return { x, p: ultimo, i }; })
    .sort((a, b) => a.p - b.p || a.i - b.i).map((o) => o.x);
}
const subsDe = (g) => ordenarPor(GRUPOS_MESTRE[g] || [], ([id]) => id, ordem.subs[g]);
// Cartões que mudam de lugar: os que têm título (os da lista, como cada registro do Mundo, ficam onde estão).
const tituloDe = (sec) => [...($(':scope > h2', sec)?.childNodes || [])].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
const cartoesComTitulo = (painel) => $$(':scope > section.cartao', painel).filter((sec) => tituloDe(sec));
function ordenarCartoes(painel) {
  const secs = cartoesComTitulo(painel);
  const salva = ordem.cartoes[aba];
  if (!salva?.length || secs.length < 2) return;
  const novas = ordenarPor(secs, tituloDe, salva);
  const marcas = secs.map((sec) => { const m = document.createComment(''); sec.replaceWith(m); return m; });
  marcas.forEach((m, i) => m.replaceWith(novas[i]));
}
const grupoDe = (a) => Object.keys(GRUPOS_MESTRE).find((g) => GRUPOS_MESTRE[g].some(([id]) => id === a)) || 'sessao';
const ultimaDoGrupo = {};
const ABAS = [
  ['sessao', 'Sessão', '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="M14.5 6.5 18 3h3v3l-3.5 3.5"/><path d="m5 14 4 4"/><path d="m7 17-3 3"/><path d="m3 19 2 2"/>'],
  ['grupo', 'Grupo', '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.6c2.7.1 4.5 1.8 5 4.9"/>'],
  ['mundo', 'Mundo', '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15"/><path d="M15 6v15"/>'],
  ['campanha', 'Campanha', '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'],
];

export function render(main) {
  document.body.classList.add('modo-mestre');
  const nav = $('.abas');
  if (!navOriginal) navOriginal = nav.innerHTML;
  const grupo = grupoDe(aba);
  nav.innerHTML = ABAS.map(([id, nome, svg]) => `<button class="aba" data-m="grupo-m" data-id="${id}" aria-current="${id === grupo ? 'page' : 'false'}"><svg viewBox="0 0 24 24" aria-hidden="true">${svg}</svg><span>${nome}</span></button>`).join('');
  $('#topo-nome').textContent = camp.nome;
  $('#topo-sub').textContent = `Modo mestre · ${camp.pjs.length} personage${camp.pjs.length === 1 ? 'm' : 'ns'}`;
  $('#topo-foto').hidden = true;
  $('#topo-inicial').hidden = false;
  $('#topo-inicial').innerHTML = ic('escudo');
  $('#topo-insp').hidden = true;
  const vez = camp.combate.vez && combPorUid(camp.combate.vez);
  $('#chip-rodada').hidden = !vez;
  $('.topo-status').hidden = !vez;
  if (vez) {
    $('#topo-rodada').textContent = `Rodada ${camp.combate.rodada}`;
    $('#topo-vez').textContent = vez.nome;
    $('#chip-rodada').setAttribute('aria-label', `Rodada ${camp.combate.rodada}, vez de ${vez.nome}. Ir para o combate`);
  }
  const rolagem = window.scrollY;
  if (!$('#painel', main)) main.innerHTML = '<div id="barra-sub"></div><div id="painel"></div>';
  const barra = $('#barra-sub', main);
  const subs = subsDe(grupo);
  barra.innerHTML = subs.length > 1 ? `<div class="sub-abas-fixas"><div class="sub-abas m-sub" role="tablist">${subs.map(([id, nome]) => `<button role="tab" data-m="aba" data-id="${id}" aria-selected="${id === aba}">${nome}</button>`).join('')}</div></div>` : '';
  delete barra.dataset.grupo;
  const abertos = new Set($$('details[open][data-chave]', main).map((d) => d.dataset.chave));
  const desenhos = { grupo: abaGrupo, campanha: abaCampanha, preparo: abaPreparo, mundo: abaMundo, diario: abaDiario };
  $('#painel', main).innerHTML = (desenhos[aba] || abaCombate)();
  for (const d of $$('details[data-chave]', main)) if (abertos.has(d.dataset.chave)) d.open = true;
  const painel = $('#painel', main);
  ordenarCartoes(painel);
  if (cartoesComTitulo(painel).length > 1 || subs.length > 1) painel.insertAdjacentHTML('beforeend', '<button type="button" class="link organizar-pagina" data-m="organizar">Organizar esta página</button>');
  for (const t of $$('textarea', main)) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; }
  window.scrollTo(0, rolagem);
}

function desenharOrdem() {
  const g = grupoDe(aba);
  const cartoes = cartoesComTitulo($('#painel')).map(tituloDe);
  const subs = subsDe(g);
  const nomeAba = (GRUPOS_MESTRE[g].find(([id]) => id === aba) || [, ''])[1];
  const linha = (tipo, nome, i, n) => `
    <li><span>${esc(nome)}</span>
      <div class="controles-ordem">
        <button type="button" class="icone" data-m="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir ${esc(nome)}">↑</button>
        <button type="button" class="icone" data-m="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Descer ${esc(nome)}">↓</button>
      </div></li>`;
  const mexido = ordem.cartoes[aba]?.length || ordem.subs[g]?.length;
  $('#or-corpo').innerHTML = `
    ${cartoes.length > 1 ? `<h3>Cartões de ${esc(nomeAba)}</h3><ul class="lista-ordem">${cartoes.map((c, i) => linha('cartao', c, i, cartoes.length)).join('')}</ul>` : ''}
    ${subs.length > 1 ? `<h3>Sub-abas</h3><ul class="lista-ordem">${subs.map(([, nome], i) => linha('sub', nome, i, subs.length)).join('')}</ul>` : ''}
    ${mexido ? '<button type="button" class="link" data-m="or-padrao">Voltar à ordem original desta página</button>' : ''}`;
}
function moverOrdem(tipo, i, dir) {
  const g = grupoDe(aba);
  const lista = tipo === 'sub' ? subsDe(g).map(([id]) => id) : cartoesComTitulo($('#painel')).map(tituloDe);
  const j = i + dir;
  if (j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  if (tipo === 'sub') ordem.subs[g] = lista; else ordem.cartoes[aba] = lista;
  salvarOrdem();
  ctx.render();
  desenharOrdem();
  const alvo = $(`#or-corpo [data-m="or-mover"][data-tipo="${tipo}"][data-i="${j}"][data-dir="${dir}"]`);
  (alvo && !alvo.disabled ? alvo : $(`#or-corpo [data-m="or-mover"][data-tipo="${tipo}"][data-i="${j}"]:not([disabled])`))?.focus();
}

function irPara(nova) {
  if (nova === aba) return window.scrollTo(0, 0);
  aba = nova;
  ultimaDoGrupo[grupoDe(nova)] = nova;
  sessionStorage.setItem('ficha-dnd:abaMestre', aba);
  ctx.render();
  window.scrollTo(0, 0);
  destacar($('#painel'), 'anim-aba');
}

// ---------- combate ----------

/** Ordem da mesa: maior iniciativa primeiro; sem número vai para o fim; empate fica na ordem em que entrou. */
function ordenados() {
  return [...camp.combate.lista].sort((a, b) => {
    const sa = a.ini === '' ? -Infinity : a.ini;
    const sb = b.ini === '' ? -Infinity : b.ini;
    return sb - sa || (b.desIni - a.desIni) || a.ordem - b.ordem;
  });
}
const pjPorUid = (uid) => camp.pjs.find((p) => p.uid === uid);
const combPorUid = (uid) => camp.combate.lista.find((x) => x.uid === uid);
const fora = (x) => x.tipo === 'mon' && x.pvMax > 0 && x.pv <= 0;

function linhaComb(x, vez) {
  const pj = x.tipo === 'pj' ? pjPorUid(x.ref) : null;
  const ca = pj ? pj.ca : x.ca;
  const info = x.tipo === 'pj'
    ? [ca && `CA ${esc(ca)}`, pj?.perc && `Perc. ${esc(pj.perc)}`].filter(Boolean).join(' · ') || 'Personagem'
    : [ca && `CA ${esc(ca)}`, x.pvMax ? `PV <b class="${x.pv <= 0 ? 'zero' : x.pv <= x.pvMax / 2 ? 'meio' : ''}">${x.pv}</b>/${x.pvMax}` : ''].filter(Boolean).join(' · ');
  const conds = x.cond.map((k) => CONDICOES.find((c) => c.id === k)).filter(Boolean)
    .map((c) => `<button type="button" class="tag todas m-cond" data-m="regra" data-id="${c.id}">${c.nome}</button>`).join('');
  return `
    <li class="m-comb ${vez ? 'vez' : ''} ${fora(x) ? 'fora' : ''}" data-uid="${x.uid}">
      <input class="m-ini" type="number" inputmode="numeric" data-m-ini="${x.uid}" value="${x.ini}" placeholder="–" aria-label="Iniciativa de ${esc(x.nome)}">
      <button type="button" class="m-info" data-m="painel" data-uid="${x.uid}" aria-label="Abrir ${esc(x.nome)}: PV, condições${x.srd ? ', ataques' : ''}">
        <b>${vez ? '<span class="m-seta" aria-hidden="true">▶</span> ' : ''}${esc(x.nome)}</b>
        <small>${info}${fora(x) ? ' · fora de combate' : ''}</small>
      </button>
      <span class="m-abrir" aria-hidden="true">›</span>
      ${conds ? `<div class="m-conds">${conds}</div>` : ''}
    </li>`;
}

function abaCombate() {
  const cb = camp.combate;
  const lista = ordenados();
  const vez = cb.vez && combPorUid(cb.vez);
  const semIni = lista.filter((x) => x.ini === '');
  const monsSemIni = semIni.filter((x) => x.tipo === 'mon');
  return `
    <section class="cartao m-turno">
      <h2>Combate ${vez ? `<small>Rodada ${cb.rodada}</small>` : ''}</h2>
      ${!lista.length
        ? '<p class="dica">Adicione o grupo e os inimigos. A iniciativa de cada um entra como número: o que saiu no dado da mesa. Rolar no app é opcional.</p>'
        : vez
          ? `<p class="m-vez">Vez de <b>${esc(vez.nome)}</b></p>`
          : `<p class="dica">${semIni.length ? `Falta a iniciativa de ${semIni.length === 1 ? esc(semIni[0].nome) : `${semIni.length} combatentes`}. ` : ''}Toque em Começar quando a ordem estiver pronta.</p>`}
      ${lista.length ? `<div class="botoes">
        ${vez ? '<button type="button" class="botao" data-m="voltar-turno">‹ Voltar</button><button type="button" class="botao destaque" data-m="proximo">Próximo turno ›</button>'
          : '<button type="button" class="botao destaque largo-2" data-m="comecar">Começar combate</button>'}
      </div>` : ''}
    </section>
    <section class="cartao">
      <h2>Ordem de iniciativa ${lista.length ? `<small>${lista.length}</small>` : ''}</h2>
      ${lista.length ? `<ol class="m-ordem">${lista.map((x) => linhaComb(x, vez && x.uid === vez.uid)).join('')}</ol>` : ''}
      ${monsSemIni.length ? `<button type="button" class="link m-rolar" data-m="rolar-ini">${ic('dado')} Rolar no app a iniciativa ${monsSemIni.length === 1 ? 'do inimigo' : `dos ${monsSemIni.length} inimigos`} sem número</button>` : ''}
      <div class="botoes">
        <button type="button" class="botao" data-m="add-grupo" ${camp.pjs.length ? '' : 'disabled'}>+ Grupo</button>
        <button type="button" class="botao destaque" data-m="add-monstro">+ Inimigo</button>
      </div>
      ${camp.pjs.length ? '' : '<p class="dica abaixo">Para pôr os personagens aqui, cadastre-os antes na aba Grupo.</p>'}
    </section>
    ${lista.length ? `<section class="cartao">
      <h2>Fim do combate</h2>
      <div class="botoes">
        <button type="button" class="botao" data-m="limpar-ini">Apagar iniciativas</button>
        <button type="button" class="botao perigo" data-m="encerrar">Encerrar combate</button>
      </div>
      <p class="dica abaixo">Encerrar tira todos da lista e volta para a rodada 1.</p>
    </section>` : ''}`;
}

function adicionarGrupo(silencio = false) {
  const cb = camp.combate;
  const ja = new Set(cb.lista.filter((x) => x.tipo === 'pj').map((x) => x.ref));
  const novos = camp.pjs.filter((p) => !ja.has(p.uid));
  if (!novos.length) return silencio ? null : toast('O grupo inteiro já está no combate', 'info');
  for (const p of novos) cb.lista.push({ uid: novoUid(), tipo: 'pj', ref: p.uid, srd: '', nome: p.nome || 'Sem nome', ini: '', desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [], ordem: proximaOrdem() });
  if (!silencio) toast(`${novos.length === 1 ? '1 personagem entrou' : `${novos.length} personagens entraram`} no combate`, 'sucesso');
}
const proximaOrdem = () => Math.max(0, ...camp.combate.lista.map((x) => x.ordem)) + 1;

function adicionarMonstros({ nome, ca, pv, des = 0, srd = '' }, qtd) {
  const cb = camp.combate;
  const base = nome.trim() || 'Inimigo';
  const iguais = cb.lista.filter((x) => x.tipo === 'mon' && x.nome.replace(/ \d+$/, '') === base).length;
  const numerar = qtd > 1 || iguais > 0;
  for (let k = 1; k <= qtd; k++) {
    cb.lista.push({
      uid: novoUid(), tipo: 'mon', ref: '', srd, nome: numerar ? `${base} ${iguais + k}` : base, ini: '', desIni: Number(des) || 0,
      ca: String(ca ?? ''), pv: Number(pv) || 0, pvMax: Number(pv) || 0, cond: [], ordem: proximaOrdem(),
    });
  }
  toast(`${qtd > 1 ? `${qtd}× ` : ''}${base} no combate`, 'sucesso');
}

function proximoTurno(passo) {
  const cb = camp.combate;
  const lista = ordenados().filter((x) => !fora(x) || x.uid === cb.vez);
  if (!lista.length) return;
  let i = lista.findIndex((x) => x.uid === cb.vez);
  if (i < 0) i = passo > 0 ? -1 : 0;
  let j = i + passo;
  if (j >= lista.length) { j = 0; cb.rodada += 1; toast(`Rodada ${cb.rodada}`, 'info'); }
  if (j < 0) {
    if (cb.rodada <= 1) return;
    j = lista.length - 1;
    cb.rodada -= 1;
  }
  // Quem caiu no turno anterior não ganha a vez.
  const alvo = lista[j];
  if (fora(alvo) && alvo.uid !== cb.vez) return;
  cb.vez = alvo.uid;
}

function rolarIniciativas() {
  let n = 0;
  for (const x of camp.combate.lista) {
    if (x.tipo !== 'mon' || x.ini !== '') continue;
    x.ini = d20() + (Number(x.desIni) || 0);
    n++;
  }
  if (n) toast(`Iniciativa rolada para ${n === 1 ? '1 inimigo' : `${n} inimigos`}`, 'sucesso');
}
function d20() {
  const v = new Uint32Array(1);
  crypto.getRandomValues(v);
  return (v[0] % 20) + 1;
}

// ---------- grupo ----------

const CAMPOS_PJ = [['ca', 'CA'], ['pvMax', 'PV máximo'], ['cd', 'CD de magia'], ['perc', 'Percepção passiva'], ['intu', 'Intuição passiva'], ['inv', 'Investigação passiva']];

function abaGrupo() {
  const pjs = camp.pjs;
  return `
    <section class="cartao">
      <h2>Grupo ${pjs.length ? `<small>${pjs.length}</small>` : ''}</h2>
      ${pjs.length ? `<div class="m-tabela-rolar"><table class="m-tabela">
        <thead><tr><th>Personagem</th><th>CA</th><th>Perc.</th><th>Intu.</th><th>Inv.</th><th>CD</th></tr></thead>
        <tbody>${pjs.map((p) => `<tr><td><button type="button" class="link m-ver-pj" data-m="ver-pj" data-uid="${p.uid}">${esc(p.nome || 'Sem nome')}</button>${p.jogador ? `<small>${esc(p.jogador)}</small>` : ''}</td><td>${esc(p.ca) || '–'}</td><td>${esc(p.perc) || '–'}</td><td>${esc(p.intu) || '–'}</td><td>${esc(p.inv) || '–'}</td><td>${esc(p.cd) || '–'}</td></tr>`).join('')}</tbody>
      </table></div>`
        : '<p class="dica">Cadastre cada personagem com o que você costuma consultar na mesa. Leva menos de um minuto e só muda quando alguém sobe de nível.</p>'}
      <div class="botoes">
        <button type="button" class="botao destaque" data-m="novo-pj">+ Personagem</button>
        <button type="button" class="botao" data-m="pj-local">Copiar de uma ficha</button>
      </div>
      <p class="dica abaixo">Opcional: quem usa o app pode mandar a ficha pelo link de "Compartilhar ficha". Aberto aqui, o link preenche o cartão sozinho.</p>
    </section>
    ${pjs.map((p) => `
    <section class="cartao m-pj m-reg" id="pj-${p.uid}">
      <details data-chave="pj:${p.uid}" ${abertas.has(p.uid) ? 'open' : ''}>
      <summary><b class="h2-titulo">${esc(p.nome || 'Sem nome')}</b><small>${[p.classe && esc(p.classe), p.jogador && esc(p.jogador)].filter(Boolean).join(' · ')}</small></summary>
      <div class="grade-2">
        <label class="campo"><span>Personagem</span><input data-m-pj="${p.uid}" data-k="nome" value="${esc(p.nome)}" autocomplete="off"></label>
        <label class="campo"><span>Jogador</span><input data-m-pj="${p.uid}" data-k="jogador" value="${esc(p.jogador)}" autocomplete="off"></label>
      </div>
      <label class="campo m-espaco"><span>Classe e nível</span><input data-m-pj="${p.uid}" data-k="classe" value="${esc(p.classe)}" autocomplete="off" placeholder="Ex.: Guerreiro 5"></label>
      <div class="grade-3 m-espaco">
        ${CAMPOS_PJ.map(([k, n]) => `<label class="campo"><span>${n}</span><input data-m-pj="${p.uid}" data-k="${k}" value="${esc(p[k])}" inputmode="numeric" autocomplete="off"></label>`).join('')}
      </div>
      <label class="campo m-espaco"><span>Notas (idiomas, vínculos, segredos)</span><textarea data-m-pj="${p.uid}" data-k="notas" rows="2">${esc(p.notas)}</textarea></label>
      ${p.atualizado ? `<p class="dica abaixo">Copiado da ficha em ${esc(p.atualizado)}.</p>` : ''}
      <button type="button" class="link perigo-texto m-espaco" data-m="excluir-pj" data-uid="${p.uid}">Excluir</button>
      </details>
    </section>`).join('')}`;
}

/** Recebe uma ficha (do link ou deste aparelho) e cria ou atualiza o cartão de mesmo nome. */
export function adicionarFicha(ficha) {
  if (!camp) return;
  const r = ctx.resumirFicha(ficha);
  const hoje = new Date().toLocaleDateString('pt-BR');
  const igual = camp.pjs.find((p) => p.nome.trim().toLowerCase() === r.nome.trim().toLowerCase() && r.nome.trim());
  if (igual) Object.assign(igual, { ...r, jogador: igual.jogador, notas: igual.notas, atualizado: hoje });
  else camp.pjs.push(pjNovo({ ...r, atualizado: hoje }));
  salvarCamp();
  aba = 'grupo';
  sessionStorage.setItem('ficha-dnd:abaMestre', aba);
  ctx.render();
  toast(`${r.nome || 'Personagem'} ${igual ? 'atualizado' : 'entrou'} no grupo`, 'sucesso');
}

// ---------- preparação ----------

let abertas = new Set(); // sessões, registros e entradas do diário abertos para editar
const sessaoPorUid = (uid) => camp.sessoes.find((x) => x.uid === uid);
function encontroPorUid(uid) {
  for (const x of camp.sessoes) for (const e of x.encontros) if (e.uid === uid) return e;
  return null;
}
function adicionarAoEncontro(uidEnc, ini, qtd) {
  const e = encontroPorUid(uidEnc);
  if (!e) return;
  const igual = e.inimigos.find((i) => (ini.srd && i.srd === ini.srd) || (!ini.srd && !i.srd && i.nome === ini.nome));
  if (igual) igual.qtd += qtd;
  else e.inimigos.push({ uid: novoUid(), qtd, ...ini });
  toast(`${qtd > 1 ? `${qtd}× ` : ''}${ini.nome} no encontro`, 'sucesso');
}

// XP por ND e limiares de XP por nível de personagem (fácil, médio, difícil, mortal), as regras de montar encontros de D&D 5e.
const XP_ND = { 0: 10, '1/8': 25, '1/4': 50, '1/2': 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000, 16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000 };
const LIMIARES = [null, [25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500], [250, 500, 750, 1100], [300, 600, 900, 1400], [350, 750, 1100, 1700], [450, 900, 1400, 2100], [550, 1100, 1600, 2400], [600, 1200, 1900, 2800], [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500], [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700], [1400, 2800, 4300, 6400], [1600, 3200, 4800, 7200], [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500], [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700]];
const PASSOS = [0.5, 1, 1.5, 2, 2.5, 3, 4];
const NIVEIS_DIF = ['fácil', 'médio', 'difícil', 'mortal'];

/** Nível de cada personagem: soma dos números escritos em "Classe e nível" (Guerreiro 3 / Mago 2 = 5). */
const nivelDoPj = (p) => (String(p.classe).match(/\d+/g) || []).reduce((t, n) => t + Number(n), 0);
function niveisDoGrupo() {
  const fixo = Math.round(Number(camp.nivelGrupo));
  const n = camp.pjs.length || 4;
  if (fixo >= 1) return Array(n).fill(Math.min(20, fixo));
  const lidos = camp.pjs.map(nivelDoPj).filter((x) => x >= 1);
  return lidos.length === camp.pjs.length && lidos.length ? lidos.map((x) => Math.min(20, x)) : [];
}
function nivelMedio() {
  const n = niveisDoGrupo();
  return n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length) : 0;
}

function dificuldade(e) {
  const niveis = niveisDoGrupo();
  const qtd = e.inimigos.reduce((t, i) => t + i.qtd, 0);
  const xp = e.inimigos.reduce((t, i) => t + i.qtd * i.xp, 0);
  if (!qtd) return null;
  let passo = qtd === 1 ? 1 : qtd === 2 ? 2 : qtd <= 6 ? 3 : qtd <= 10 ? 4 : qtd <= 14 ? 5 : 6;
  if (niveis.length && niveis.length < 3) passo += 1;
  if (niveis.length >= 6) passo -= 1;
  const ajustado = Math.round(xp * PASSOS[Math.max(0, Math.min(6, passo))]);
  if (!niveis.length) return { xp, ajustado, nivel: '', semGrupo: true };
  const lim = [0, 1, 2, 3].map((k) => niveis.reduce((t, n) => t + LIMIARES[n][k], 0));
  let k = -1;
  for (let j = 0; j < 4; j++) if (ajustado >= lim[j]) k = j;
  return { xp, ajustado, nivel: k < 0 ? 'trivial' : NIVEIS_DIF[k], lim, semInfo: e.inimigos.some((i) => !i.xp) };
}
const xpDaSessao = (x) => x.encontros.reduce((t, e) => t + e.inimigos.reduce((u, i) => u + i.qtd * i.xp, 0), 0);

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
    ${camp.sessoes.map((x) => `
    <section class="cartao m-sessao ${x.jogada ? 'jogada' : ''}">
      <details data-chave="ses:${x.uid}" ${abertas.has(x.uid) ? 'open' : ''}>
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

// ---------- mundo ----------

let filtroMundo = '';
let buscaMundo = '';

function etiquetasDe(x) {
  return x.etiquetas.split(',').map((t) => t.trim()).filter(Boolean);
}
function listaMundo() {
  const termo = semAcento(buscaMundo).trim();
  const itens = camp.mundo.filter((x) => (!filtroMundo || x.tipo === filtroMundo)
    && (!termo || semAcento(`${x.nome} ${x.texto} ${x.etiquetas}`).includes(termo)));
  if (!itens.length) return `<p class="dica">${camp.mundo.length ? 'Nada encontrado.' : 'Guarde aqui o que o grupo já conheceu e o que você está preparando.'}</p>`;
  return itens.map((x) => {
    const tipo = TIPOS_MUNDO.find(([k]) => k === x.tipo);
    const tags = etiquetasDe(x);
    const ligados = camp.mundo.filter((o) => o.uid !== x.uid && o.nome.trim() && (tags.some((t) => semAcento(o.nome) === semAcento(t)) || etiquetasDe(o).some((t) => semAcento(t) === semAcento(x.nome))));
    return `
    <section class="cartao m-reg ${x.tipo === 'missao' && x.feita ? 'jogada' : ''}">
      <details data-chave="mun:${x.uid}" ${abertas.has(x.uid) ? 'open' : ''}>
        <summary><span class="m-tipo">${tipo[1]}</span><b>${esc(x.nome || 'Sem nome')}</b>${x.tipo === 'missao' && x.feita ? '<small>concluída</small>' : ''}</summary>
        <div class="grade-2">
          <label class="campo"><span>Nome</span><input data-m-mundo="${x.uid}" data-k="nome" value="${esc(x.nome)}" autocomplete="off"></label>
          <label class="campo"><span>Tipo</span><select data-m-mundo="${x.uid}" data-k="tipo">${TIPOS_MUNDO.map(([k, n]) => `<option value="${k}" ${k === x.tipo ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        </div>
        <label class="campo m-espaco"><span>Anotações</span><textarea data-m-mundo="${x.uid}" data-k="texto" rows="3">${esc(x.texto)}</textarea></label>
        <label class="campo m-espaco"><span>Etiquetas (separadas por vírgula; o nome de outro registro liga os dois)</span><input data-m-mundo="${x.uid}" data-k="etiquetas" value="${esc(x.etiquetas)}" autocomplete="off"></label>
        ${x.tipo === 'missao' ? `<label class="linha-check m-espaco"><input type="checkbox" data-m-mundo="${x.uid}" ${x.feita ? 'checked' : ''}> Missão concluída</label>` : ''}
        <button type="button" class="link perigo-texto m-espaco" data-m="excluir-mundo" data-uid="${x.uid}">Excluir</button>
      </details>
      ${tags.length || ligados.length ? `<div class="tags m-tags">${tags.map((t) => `<button type="button" class="tag todas" data-m="etiqueta" data-id="${esc(t)}">${esc(t)}</button>`).join('')}${ligados.filter((o) => !tags.some((t) => semAcento(t) === semAcento(o.nome))).map((o) => `<button type="button" class="tag todas m-ligado" data-m="etiqueta" data-id="${esc(o.nome)}">↔ ${esc(o.nome)}</button>`).join('')}</div>` : ''}
    </section>`;
  }).join('');
}

function abaMundo() {
  return `
    <section class="cartao">
      <h2>Mundo <small>${camp.mundo.length}</small></h2>
      <div class="tags">${TIPOS_MUNDO.map(([k, , plural]) => `<button type="button" class="tag todas" data-m="filtro-mundo" data-id="${k}" aria-pressed="${filtroMundo === k}">${plural} ${camp.mundo.filter((x) => x.tipo === k).length || ''}</button>`).join('')}</div>
      <div class="m-busca-linha m-espaco">
        <input id="m-busca-mundo" type="search" value="${esc(buscaMundo)}" placeholder="Buscar em nomes, anotações e etiquetas" autocomplete="off">
        ${buscaMundo ? '<button type="button" class="link" data-m="limpar-busca">Limpar</button>' : ''}
      </div>
      <button type="button" class="botao largo destaque" data-m="novo-mundo">+ ${filtroMundo ? TIPOS_MUNDO.find(([k]) => k === filtroMundo)[1] : 'Registro'}</button>
    </section>
    <div id="m-lista-mundo" class="m-lista">${listaMundo()}</div>`;
}

// ---------- diário ----------

function textoWhatsApp(d) {
  const data = d.data ? new Date(`${d.data}T12:00`).toLocaleDateString('pt-BR') : '';
  return [
    `*${d.titulo || 'Sessão'}*${data ? ` (${data})` : ''}`,
    d.resumo.trim(),
    d.xp.trim() ? `${camp.progressao === 'xp' ? 'XP' : 'Progresso'}: ${d.xp.trim()}` : '',
    d.tesouros.trim() ? `Tesouros: ${d.tesouros.trim()}` : '',
  ].filter(Boolean).join('\n\n');
}

function abaDiario() {
  return `
    <section class="cartao">
      <h2>Diário <small>${camp.diario.length}</small></h2>
      <p class="dica">O que aconteceu em cada sessão. O botão Enviar monta um resumo pronto para o grupo do WhatsApp.</p>
      <button type="button" class="botao largo destaque" data-m="novo-diario">+ Registrar sessão</button>
    </section>
    ${camp.diario.map((d) => `
    <section class="cartao m-reg">
      <details data-chave="dia:${d.uid}" ${abertas.has(d.uid) ? 'open' : ''}>
        <summary><b>${esc(d.titulo || 'Sessão')}</b><small>${d.data ? new Date(`${d.data}T12:00`).toLocaleDateString('pt-BR') : ''}</small></summary>
        <div class="grade-2">
          <label class="campo"><span>Título</span><input data-m-diario="${d.uid}" data-k="titulo" value="${esc(d.titulo)}" autocomplete="off"></label>
          <label class="campo"><span>Data</span><input type="date" data-m-diario="${d.uid}" data-k="data" value="${esc(d.data)}"></label>
        </div>
        <label class="campo m-espaco"><span>Resumo</span><textarea data-m-diario="${d.uid}" data-k="resumo" rows="4" placeholder="O que o grupo fez, quem conheceu, o que ficou em aberto">${esc(d.resumo)}</textarea></label>
        <div class="grade-2 m-espaco">
          <label class="campo"><span>${camp.progressao === 'xp' ? 'XP de cada um' : 'Marco'}</span><input data-m-diario="${d.uid}" data-k="xp" value="${esc(d.xp)}" autocomplete="off" placeholder="${camp.progressao === 'xp' ? 'Ex.: 300' : 'Ex.: sobem para o nível 4'}"></label>
          <label class="campo"><span>Tesouros entregues</span><input data-m-diario="${d.uid}" data-k="tesouros" value="${esc(d.tesouros)}" autocomplete="off"></label>
        </div>
        <div class="botoes m-espaco">
          <button type="button" class="botao perigo" data-m="excluir-diario" data-uid="${d.uid}">Excluir</button>
          <button type="button" class="botao destaque" data-m="enviar-diario" data-uid="${d.uid}">Enviar resumo</button>
        </div>
      </details>
      ${d.resumo.trim() && !abertas.has(d.uid) ? `<p class="m-resumo">${esc(d.resumo.trim().slice(0, 220))}${d.resumo.trim().length > 220 ? '…' : ''}</p>` : ''}
    </section>`).join('')}`;
}

// ---------- nota rápida ----------

const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** A entrada de hoje no Diário da campanha; cria uma se ainda não houver. */
export function sessaoDeHoje(criar) {
  if (!camp) return null;
  let d = camp.diario.find((x) => x.data === hojeISO());
  if (!d && criar) {
    d = { uid: novoUid(), data: hojeISO(), titulo: `Sessão ${camp.diario.length + 1}`, resumo: '', xp: '', tesouros: '' };
    camp.diario.unshift(d);
  }
  return d;
}
/** Acrescenta uma linha ao resumo da sessão de hoje e devolve o título dela. */
export function anotar(linha) {
  const d = sessaoDeHoje(true);
  d.resumo = d.resumo.trim() ? `${d.resumo.replace(/\s+$/, '')}\n${linha}` : linha;
  salvarCamp();
  ctx.render();
  return d.titulo || 'Sessão de hoje';
}

// ---------- campanha ----------

function abaCampanha() {
  return `
    <section class="cartao">
      <h2>Campanha</h2>
      <label class="campo"><span>Nome</span><input data-m-camp="nome" value="${esc(camp.nome)}" autocomplete="off"></label>
      <label class="campo m-espaco"><span>Progressão</span>
        <select data-m-camp="progressao">
          <option value="marcos" ${camp.progressao === 'marcos' ? 'selected' : ''}>Por marcos</option>
          <option value="xp" ${camp.progressao === 'xp' ? 'selected' : ''}>Por XP</option>
        </select></label>
      <label class="campo m-espaco"><span>Nível do grupo (vazio: soma os níveis escritos nos cartões)</span><input data-m-camp="nivelGrupo" value="${esc(camp.nivelGrupo)}" inputmode="numeric" placeholder="${nivelMedio() || 'Ex.: 3'}"></label>
      <button type="button" class="botao largo" data-m="regras">${ic('livro')} Regras das condições</button>
    </section>
    <section class="cartao">
      <h2>Backup da campanha</h2>
      <p class="dica">A campanha fica salva só neste aparelho, separada das fichas. Guarde uma cópia de vez em quando.</p>
      <div class="botoes">
        <button type="button" class="botao" data-m="exportar">Exportar</button>
        <button type="button" class="botao" data-m="importar">Importar</button>
      </div>
    </section>
    <section class="cartao">
      <h2>Sair do modo mestre</h2>
      <button type="button" class="botao largo destaque" data-m="sair">Voltar para as fichas</button>
      <button type="button" class="botao largo perigo" data-m="excluir-campanha">Excluir esta campanha</button>
    </section>`;
}

/** Bloco da janela de personagens: as campanhas e o botão de criar. */
export function htmlCampanhas() {
  const lista = listarCampanhas();
  return `
    <p class="dica">Modo mestre: iniciativa, inimigos e o grupo à vista. Os jogadores não precisam do app.</p>
    ${lista.length ? `<ul class="lista-personagens">${lista.map((c) => `
      <li class="personagem ${camp?.id === c.id ? 'atual' : ''}">
        <button type="button" class="pers-abrir" data-m="abrir-campanha" data-id="${c.id}" ${camp?.id === c.id ? 'aria-current="true"' : ''}>
          <span class="pers-inicial">${ic('escudo')}</span>
          <span class="pers-texto"><strong>${esc(c.nome)}</strong><small>${camp?.id === c.id ? 'Aberta agora · ' : ''}${c.pjs.length} personage${c.pjs.length === 1 ? 'm' : 'ns'}</small></span>
        </button>
      </li>`).join('')}</ul>` : ''}
    <button type="button" class="botao largo" data-m="nova-campanha">+ Nova campanha</button>`;
}

// ---------- folha (janela de baixo) ----------

function abrirFolha(f) {
  folha = f;
  desenharFolha();
  const dlg = $('#mestre-folha');
  if (!dlg.open) dlg.showModal();
  if (f.tipo === 'monstro') setTimeout(() => $('#mf-busca')?.focus(), 300);
  if (f.tipo === 'pv') setTimeout(() => $('#mf-qtd')?.focus(), 300);
}
function fecharFolha() {
  const dlg = $('#mestre-folha');
  if (dlg.open) dlg.close();
  folha = null;
}

const fracao = (nd) => ({ 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' }[nd] || String(nd));
const semAcento = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function listaMonstros() {
  const termo = semAcento(folha.busca || '').trim();
  const achados = (monstros || []).filter((m) => !termo || semAcento(m.nome).includes(termo) || semAcento(m.en).includes(termo));
  if (!monstros) return '<p class="dica">Carregando monstros…</p>';
  if (!achados.length) return '<p class="dica">Nenhuma criatura com esse nome no SRD. Use "Inimigo à mão" abaixo, para um NPC ou qualquer outro.</p>';
  return `<ul class="lista-magias">${achados.slice(0, 60).map((m) => `
    <li class="sel-item">
      <div class="sel-texto"><b>${esc(m.nome)}</b><small>ND ${fracao(m.nd)} · CA ${m.ca} · PV ${m.pv} (${esc(m.dv)}) · ${esc(m.tipo)}</small></div>
      <button type="button" class="botao destaque" data-m="pegar-monstro" data-id="${m.id}" aria-label="Adicionar ${esc(m.nome)}">+</button>
    </li>`).join('')}</ul>${achados.length > 60 ? `<p class="dica">Mais ${achados.length - 60}: escreva mais do nome.</p>` : ''}`;
}

function desenharFolha() {
  const f = folha;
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
    const m = x.srd && monstros?.find((mm) => mm.id === x.srd);
    if (x.srd && !monstros) carregarMonstros();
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
    const fichas = ctx.listarFichas();
    corpo.innerHTML = `
      <p class="dica">Fichas salvas neste aparelho. O cartão do grupo pega CA, PV, passivas e CD; dá para mudar tudo depois.</p>
      <ul class="lista-magias">${fichas.map((x) => `
        <li class="sel-item"><div class="sel-texto"><b>${esc(x.nome || 'Sem nome')}</b><small>${esc(ctx.resumirFicha(x).classe)}</small></div>
        <button type="button" class="botao destaque" data-m="pegar-ficha" data-id="${x.id}" aria-label="Copiar ${esc(x.nome || 'ficha')}">+</button></li>`).join('')}</ul>`;
  }
}

async function carregarMonstros() {
  if (monstros) return;
  try {
    monstros = await carregarDados('monstros');
  } catch {
    monstros = [];
    toast('Não consegui carregar a lista de monstros. Use "Inimigo à mão".', 'erro');
  }
  if (folha?.tipo === 'monstro' || folha?.tipo === 'comb') desenharFolha();
}

// ---------- eventos ----------

function mudou() {
  salvarCamp();
  ctx.render();
}

async function aoClicar(ev) {
  const alvo = ev.target.closest('[data-m]');
  if (!alvo) return;
  const acao = alvo.dataset.m;
  const uid = alvo.dataset.uid;
  switch (acao) {
    case 'aba': return irPara(alvo.dataset.id);
    case 'ver-pj': {
      abertas.add(uid);
      const d = $(`#pj-${uid} details`);
      if (d) { d.open = true; d.closest('section').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      return;
    }
    case 'ir-combate': return irPara('combate');
    case 'organizar': desenharOrdem(); return $('#ordem').showModal();
    case 'or-mover': return moverOrdem(alvo.dataset.tipo, Number(alvo.dataset.i), Number(alvo.dataset.dir));
    case 'or-padrao': {
      delete ordem.cartoes[aba];
      delete ordem.subs[grupoDe(aba)];
      salvarOrdem();
      ctx.render();
      desenharOrdem();
      return toast('Ordem original de volta', 'sucesso');
    }
    case 'painel': return abrirFolha({ tipo: 'comb', uid });
    case 'grupo-m': {
      const g = alvo.dataset.id;
      return irPara(grupoDe(aba) === g ? subsDe(g)[0][0] : ultimaDoGrupo[g] || subsDe(g)[0][0]);
    }
    // preparação
    case 'nova-sessao': {
      const n = camp.sessoes.length + 1;
      const x = { uid: novoUid(), titulo: `Sessão ${n}`, data: '', objetivo: '', tesouros: '', jogada: false, cenas: [], encontros: [] };
      camp.sessoes.unshift(x);
      abertas.add(x.uid);
      return mudou();
    }
    case 'excluir-sessao': {
      const x = sessaoPorUid(uid);
      const ok = await confirmar({ titulo: `Excluir ${x?.titulo || 'esta sessão'}?`, texto: 'As cenas, os encontros e os tesouros planejados nela serão apagados.' });
      if (!ok) return;
      camp.sessoes = camp.sessoes.filter((s2) => s2.uid !== uid);
      return mudou();
    }
    case 'nova-cena': {
      const x = sessaoPorUid(uid);
      const c = { uid: novoUid(), t: '', feita: false };
      x.cenas.push(c);
      mudou();
      return setTimeout(() => $(`[data-m-cena="${c.uid}"]`)?.focus(), 50);
    }
    case 'tirar-cena': {
      for (const x of camp.sessoes) x.cenas = x.cenas.filter((c) => c.uid !== uid);
      return mudou();
    }
    case 'novo-encontro': {
      const x = sessaoPorUid(uid);
      x.encontros.push({ uid: novoUid(), nome: `Encontro ${x.encontros.length + 1}`, inimigos: [] });
      return mudou();
    }
    case 'tirar-encontro': {
      for (const x of camp.sessoes) x.encontros = x.encontros.filter((e) => e.uid !== uid);
      return mudou();
    }
    case 'inimigo-encontro':
      abrirFolha({ tipo: 'monstro', busca: '', qtd: 1, encontro: uid });
      return carregarMonstros();
    case 'tirar-inimigo': {
      for (const x of camp.sessoes) for (const e of x.encontros) e.inimigos = e.inimigos.filter((i) => i.uid !== uid);
      return mudou();
    }
    case 'encontro-combate': {
      const e = encontroPorUid(uid);
      if (!e?.inimigos.length) return toast('Este encontro ainda não tem inimigos', 'aviso');
      for (const i of e.inimigos) adicionarMonstros(i, i.qtd);
      adicionarGrupo(true);
      salvarCamp();
      return irPara('combate');
    }
    case 'sessao-jogada': {
      const x = sessaoPorUid(uid);
      x.jogada = true;
      const d = {
        uid: novoUid(), data: x.data || new Date().toISOString().slice(0, 10), titulo: x.titulo, resumo: '', xp: camp.progressao === 'xp' && xpDaSessao(x) ? String(Math.floor(xpDaSessao(x) / Math.max(1, camp.pjs.length))) : '',
        tesouros: x.tesouros,
      };
      camp.diario.unshift(d);
      abertas.add(d.uid);
      salvarCamp();
      toast('Sessão levada para o Diário. Escreva o resumo lá.', 'sucesso', { duracao: 5000 });
      return irPara('diario');
    }
    // mundo
    case 'filtro-mundo':
      filtroMundo = filtroMundo === alvo.dataset.id ? '' : alvo.dataset.id;
      return ctx.render();
    case 'etiqueta':
      buscaMundo = alvo.dataset.id;
      return ctx.render();
    case 'limpar-busca':
      buscaMundo = '';
      return ctx.render();
    case 'novo-mundo': {
      const x = { uid: novoUid(), tipo: filtroMundo || 'npc', nome: '', texto: '', etiquetas: '', feita: false };
      camp.mundo.unshift(x);
      abertas.add(x.uid);
      buscaMundo = '';
      mudou();
      return setTimeout(() => $(`[data-m-mundo="${x.uid}"][data-k="nome"]`)?.focus(), 50);
    }
    case 'excluir-mundo': {
      const x = camp.mundo.find((m) => m.uid === uid);
      const ok = await confirmar({ titulo: `Excluir ${x?.nome || 'este registro'}?`, texto: 'Ele sai do mundo da campanha.' });
      if (!ok) return;
      camp.mundo = camp.mundo.filter((m) => m.uid !== uid);
      return mudou();
    }
    // diário
    case 'novo-diario': {
      const d = { uid: novoUid(), data: new Date().toISOString().slice(0, 10), titulo: `Sessão ${camp.diario.length + 1}`, resumo: '', xp: '', tesouros: '' };
      camp.diario.unshift(d);
      abertas.add(d.uid);
      return mudou();
    }
    case 'excluir-diario': {
      const ok = await confirmar({ titulo: 'Excluir este registro?', texto: 'O resumo desta sessão sai do diário.' });
      if (!ok) return;
      camp.diario = camp.diario.filter((d) => d.uid !== uid);
      return mudou();
    }
    case 'enviar-diario': {
      const d = camp.diario.find((x) => x.uid === uid);
      const texto = textoWhatsApp(d);
      if (navigator.share) {
        try { await navigator.share({ text: texto }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      try { await navigator.clipboard.writeText(texto); toast('Resumo copiado. É só colar no grupo.', 'sucesso'); } catch { toast('Não consegui copiar o resumo.', 'erro'); }
      return;
    }
    case 'nova-campanha': {
      const c = criarCampanha(`Campanha ${listarCampanhas().length + 1}`);
      $('#personagens')?.open && $('#personagens').close();
      aba = 'grupo';
      sessionStorage.setItem('ficha-dnd:abaMestre', aba);
      entrar(c.id);
      toast('Campanha criada. Dê um nome a ela na aba Campanha.', 'sucesso', { duracao: 5000 });
      return;
    }
    case 'abrir-campanha': {
      $('#personagens')?.open && $('#personagens').close();
      if (camp?.id === alvo.dataset.id) return;
      salvarCamp();
      return entrar(alvo.dataset.id);
    }
    case 'sair':
      sair();
      ctx.render();
      window.scrollTo(0, 0);
      return toast('De volta às fichas', 'info');
    case 'regras': return ctx.abrirRegraCondicao();
    case 'regra': return ctx.abrirRegraCondicao(alvo.dataset.id);
    case 'excluir-campanha': {
      const ok = await confirmar({ titulo: `Excluir ${camp.nome}?`, texto: 'O grupo e o combate desta campanha serão apagados deste aparelho. Exporte antes se quiser guardar.' });
      if (!ok) return;
      const id = camp.id;
      sair();
      localStorage.removeItem(chCamp(id));
      gravar(CH_INDICE, indice().filter((x) => x !== id));
      ctx.render();
      return toast('Campanha excluída', 'info');
    }
    case 'exportar': {
      const nome = `campanha-${camp.nome.trim().replace(/[^\p{L}\p{N}_-]+/gu, '-')}.json`;
      return ctx.baixarArquivo(new File([JSON.stringify({ tipo: 'campanha-ficha-dnd', ...camp }, null, 2)], nome, { type: 'application/json' }));
    }
    case 'importar': {
      const entrada = document.createElement('input');
      entrada.type = 'file';
      entrada.accept = '.json,application/json';
      entrada.onchange = async () => {
        try {
          const dados = JSON.parse(await entrada.files[0].text());
          if (dados?.tipo !== 'campanha-ficha-dnd') throw new Error('este arquivo não é uma campanha');
          const c = normalizarCamp({ ...dados, id: novoId() });
          gravar(chCamp(c.id), c);
          gravar(CH_INDICE, [...indice(), c.id]);
          salvarCamp();
          entrar(c.id);
          toast(`${c.nome} importada`, 'sucesso');
        } catch (e) {
          toast(`Não consegui importar: ${e.message}`, 'erro');
        }
      };
      entrada.click();
      return;
    }
    // grupo
    case 'novo-pj': {
      const p = pjNovo();
      camp.pjs.push(p);
      abertas.add(p.uid);
      mudou();
      const el = $(`#pj-${p.uid}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => $(`[data-m-pj="${p.uid}"][data-k="nome"]`)?.focus(), 350);
      return;
    }
    case 'excluir-pj': {
      const p = pjPorUid(uid);
      const ok = await confirmar({ titulo: `Tirar ${p?.nome || 'este personagem'} do grupo?`, texto: 'Só o cartão do modo mestre é apagado. A ficha do jogador não muda.', botao: 'Tirar' });
      if (!ok) return;
      camp.pjs = camp.pjs.filter((x) => x.uid !== uid);
      camp.combate.lista = camp.combate.lista.filter((x) => x.ref !== uid);
      return mudou();
    }
    case 'pj-local': return abrirFolha({ tipo: 'pj-local' });
    case 'pegar-ficha': {
      const f = ctx.listarFichas().find((x) => x.id === alvo.dataset.id);
      fecharFolha();
      if (f) adicionarFicha(f);
      return;
    }
    // combate
    case 'add-grupo': adicionarGrupo(); return mudou();
    case 'add-monstro':
      abrirFolha({ tipo: 'monstro', busca: '', qtd: 1 });
      return carregarMonstros();
    case 'qtd':
      folha.qtd = Math.min(20, Math.max(1, folha.qtd + Number(alvo.dataset.d)));
      return desenharFolha();
    case 'pegar-monstro': {
      const m = monstros.find((x) => x.id === alvo.dataset.id);
      if (!m) return;
      if (folha.encontro) {
        adicionarAoEncontro(folha.encontro, { srd: m.id, nome: m.nome, xp: m.xp, ca: String(m.ca), pv: m.pv, des: m.des }, folha.qtd);
        fecharFolha();
        return mudou();
      }
      adicionarMonstros({ nome: m.nome, ca: m.ca, pv: m.pv, des: m.des, srd: m.id }, folha.qtd);
      fecharFolha();
      return mudou();
    }
    case 'monstro-mao': {
      const nome = $('#mf-nome').value.trim();
      if (!nome) { toast('Dê um nome ao inimigo', 'aviso'); return $('#mf-nome').focus(); }
      const extra = { nome, ca: $('#mf-ca').value.trim(), pv: Number($('#mf-pv').value) || 0, des: Number($('#mf-des').value) || 0 };
      if (folha.encontro) {
        adicionarAoEncontro(folha.encontro, { ...extra, srd: '', xp: XP_ND[$('#mf-nd').value.trim()] || 0 }, folha.qtd);
        fecharFolha();
        return mudou();
      }
      adicionarMonstros(extra, folha.qtd);
      fecharFolha();
      return mudou();
    }
    case 'rolar-ini': rolarIniciativas(); return mudou();
    case 'comecar': {
      const lista = ordenados();
      camp.combate.vez = lista[0]?.uid || null;
      camp.combate.rodada = 1;
      return mudou();
    }
    case 'proximo': proximoTurno(1); return mudou();
    case 'voltar-turno': proximoTurno(-1); return mudou();
    case 'limpar-ini':
      for (const x of camp.combate.lista) x.ini = '';
      camp.combate.vez = null;
      return mudou();
    case 'encerrar': {
      const ok = await confirmar({ titulo: 'Encerrar o combate?', texto: 'Todos saem da lista de iniciativa e a contagem volta para a rodada 1.', botao: 'Encerrar' });
      if (!ok) return;
      camp.combate = { rodada: 1, vez: null, lista: [] };
      return mudou();
    }
    case 'tirar': {
      const cb = camp.combate;
      if (cb.vez === uid) proximoTurno(1);
      cb.lista = cb.lista.filter((x) => x.uid !== uid);
      if (cb.vez === uid) cb.vez = null;
      if (folha?.uid === uid) fecharFolha();
      return mudou();
    }
    case 'pv': return abrirFolha({ tipo: 'pv', uid });
    case 'pv-aplicar': {
      const x = combPorUid(folha.uid);
      const campo = $('#mf-qtd').value.trim();
      const qtd = campo === '' ? 1 : Math.max(0, Math.floor(Number(campo) || 0));
      if (!qtd) return;
      x.pv = alvo.dataset.t === 'dano' ? Math.max(0, x.pv - qtd) : Math.min(x.pvMax || Infinity, x.pv + qtd);
      if (x.pv === 0 && alvo.dataset.t === 'dano') toast(`${x.nome} caiu`, 'info');
      salvarCamp();
      ctx.render();
      return desenharFolha();
    }
    case 'pv-cheio': {
      const x = combPorUid(folha.uid);
      x.pv = x.pvMax;
      salvarCamp();
      ctx.render();
      return desenharFolha();
    }
    case 'cond': return abrirFolha({ tipo: 'cond', uid });
    case 'cond-alternar': {
      const x = combPorUid(folha.uid);
      const id = alvo.dataset.id;
      x.cond = x.cond.includes(id) ? x.cond.filter((k) => k !== id) : [...x.cond, id];
      salvarCamp();
      ctx.render();
      return desenharFolha();
    }
    default:
  }
}

document.addEventListener('toggle', (ev) => {
  const d = ev.target;
  if (!camp || d.tagName !== 'DETAILS' || !d.dataset.chave || !/^(ses|mun|dia|pj):/.test(d.dataset.chave)) return;
  const uid = d.dataset.chave.slice(d.dataset.chave.indexOf(':') + 1);
  if (d.open) abertas.add(uid); else abertas.delete(uid);
}, true);

function aoEditar(ev) {
  const el = ev.target;
  if (!camp) return;
  if (el.id === 'mf-busca') {
    if (!folha) return;
    folha.busca = el.value;
    $('#mf-lista').innerHTML = listaMonstros();
    return;
  }
  if (el.dataset?.mIni && ev.type === 'change') {
    const x = combPorUid(el.dataset.mIni);
    if (!x) return;
    const v = el.value.trim();
    x.ini = v === '' || !Number.isFinite(Number(v)) ? '' : Math.round(Number(v));
    return mudou();
  }
  if (el.dataset?.mPj) {
    const p = pjPorUid(el.dataset.mPj);
    if (!p) return;
    p[el.dataset.k] = el.value;
    if (el.dataset.k === 'nome') {
      for (const x of camp.combate.lista) if (x.ref === p.uid) x.nome = el.value || 'Sem nome';
      const h = el.closest('section')?.querySelector('.h2-titulo');
      if (h) h.textContent = el.value || 'Sem nome';
    }
    salvarCamp();
    if (ev.type === 'change') ctx.render();
    return;
  }
  if (el.dataset?.mSessao) {
    const x = sessaoPorUid(el.dataset.mSessao);
    if (!x) return;
    x[el.dataset.k] = el.value;
    salvarCamp();
    if (ev.type === 'change' && el.dataset.k === 'titulo') ctx.render();
    return;
  }
  if (el.dataset?.mCena) {
    for (const x of camp.sessoes) for (const c of x.cenas) if (c.uid === el.dataset.mCena) {
      if (el.type === 'checkbox') { c.feita = el.checked; salvarCamp(); return ctx.render(); }
      c.t = el.value;
    }
    return salvarCamp();
  }
  if (el.dataset?.mEncontro) {
    const e = encontroPorUid(el.dataset.mEncontro);
    if (e) { e.nome = el.value; salvarCamp(); }
    return;
  }
  if (el.dataset?.mQtd && ev.type === 'change') {
    for (const x of camp.sessoes) for (const e of x.encontros) for (const i of e.inimigos) if (i.uid === el.dataset.mQtd) i.qtd = Math.max(1, Math.floor(Number(el.value) || 1));
    return mudou();
  }
  if (el.dataset?.mMundo) {
    const x = camp.mundo.find((m) => m.uid === el.dataset.mMundo);
    if (!x) return;
    if (el.type === 'checkbox') x.feita = el.checked; else x[el.dataset.k] = el.value;
    salvarCamp();
    if (ev.type === 'change' && (el.dataset.k !== 'texto')) ctx.render();
    return;
  }
  if (el.id === 'm-busca-mundo') {
    buscaMundo = el.value;
    const lista = $('#m-lista-mundo');
    if (lista) lista.innerHTML = listaMundo();
    return;
  }
  if (el.dataset?.mDiario) {
    const d = camp.diario.find((x) => x.uid === el.dataset.mDiario);
    if (!d) return;
    d[el.dataset.k] = el.value;
    salvarCamp();
    if (ev.type === 'change' && el.dataset.k === 'titulo') ctx.render();
    return;
  }
  if (el.dataset?.mCamp) {
    camp[el.dataset.mCamp] = el.value;
    salvarCamp();
    if (el.dataset.mCamp === 'nome') $('#topo-nome').textContent = el.value || 'Campanha';
    if (ev.type === 'change') { if (!camp.nome.trim()) camp.nome = 'Campanha'; salvarCamp(); ctx.render(); }
  }
}

// Enter no campo de quantidade aplica dano, como no Combate da ficha.
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter') return;
  if (ev.target.id === 'mf-qtd') { ev.preventDefault(); $('[data-m="pv-aplicar"][data-t="dano"]')?.click(); }
  if (ev.target.dataset?.mIni) { ev.preventDefault(); ev.target.blur(); }
});
