// Modo mestre: um caderno de apoio para conduzir a sessão.
// Princípio: o app ajuda, a mesa manda. Nada aqui exige que os jogadores usem o app,
// e toda rolagem aceita o número que saiu no dado físico.

import { CONDICOES, novoUid } from './regras.js';
import { toast, confirmar, destacar } from './interface.js';
import { ic } from './icones.js';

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
  if (navOriginal) { $('.abas').innerHTML = navOriginal; navOriginal = ''; }
  const barra = $('#barra-sub');
  if (barra) { barra.innerHTML = ''; delete barra.dataset.grupo; }
}

// ---------- desenho ----------

const ABAS = [
  ['combate', 'Combate', '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="M14.5 6.5 18 3h3v3l-3.5 3.5"/><path d="m5 14 4 4"/><path d="m7 17-3 3"/><path d="m3 19 2 2"/>'],
  ['grupo', 'Grupo', '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.6c2.7.1 4.5 1.8 5 4.9"/>'],
  ['campanha', 'Campanha', '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'],
];

export function render(main) {
  document.body.classList.add('modo-mestre');
  const nav = $('.abas');
  if (!navOriginal) navOriginal = nav.innerHTML;
  nav.innerHTML = ABAS.map(([id, nome, svg]) => `<button class="aba" data-m="aba" data-id="${id}" aria-current="${id === aba ? 'page' : 'false'}"><svg viewBox="0 0 24 24" aria-hidden="true">${svg}</svg><span>${nome}</span></button>`).join('');
  $('#topo-nome').textContent = camp.nome;
  $('#topo-sub').textContent = `Modo mestre · ${camp.pjs.length} personage${camp.pjs.length === 1 ? 'm' : 'ns'}`;
  $('#topo-foto').hidden = true;
  $('#topo-inicial').hidden = false;
  $('#topo-inicial').innerHTML = ic('escudo');
  $('#topo-insp').hidden = true;
  const rolagem = window.scrollY;
  if (!$('#painel', main)) main.innerHTML = '<div id="barra-sub"></div><div id="painel"></div>';
  const barra = $('#barra-sub', main);
  barra.innerHTML = '';
  delete barra.dataset.grupo;
  const abertos = new Set($$('details[open][data-chave]', main).map((d) => d.dataset.chave));
  $('#painel', main).innerHTML = aba === 'grupo' ? abaGrupo() : aba === 'campanha' ? abaCampanha() : abaCombate();
  for (const d of $$('details[data-chave]', main)) if (abertos.has(d.dataset.chave)) d.open = true;
  for (const t of $$('textarea', main)) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; }
  window.scrollTo(0, rolagem);
}

function irPara(nova) {
  if (nova === aba) return window.scrollTo(0, 0);
  aba = nova;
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
  const m = x.srd && monstros?.find((mm) => mm.id === x.srd);
  return `
    <li class="m-comb ${vez ? 'vez' : ''} ${fora(x) ? 'fora' : ''}" data-uid="${x.uid}">
      <input class="m-ini" type="number" inputmode="numeric" data-m-ini="${x.uid}" value="${x.ini}" placeholder="–" aria-label="Iniciativa de ${esc(x.nome)}">
      <div class="m-info">
        <b>${vez ? '<span class="m-seta" aria-label="Vez de">▶</span> ' : ''}${esc(x.nome)}</b>
        <small>${info}${fora(x) ? ' · fora de combate' : ''}</small>
        ${conds ? `<div class="m-conds">${conds}</div>` : ''}
      </div>
      <div class="m-acoes">
        ${x.tipo === 'mon' ? `<button type="button" class="botao pequeno" data-m="pv" data-uid="${x.uid}">PV</button>` : ''}
        <button type="button" class="icone" data-m="cond" data-uid="${x.uid}" aria-label="Condições de ${esc(x.nome)}">${ic('alerta')}</button>
        <button type="button" class="icone perigo" data-m="tirar" data-uid="${x.uid}" aria-label="Tirar ${esc(x.nome)} do combate">✕</button>
      </div>
      ${m && m.at.length ? `<details class="m-det" data-chave="det:${x.uid}"><summary>Ataques${m.multi ? ' (tem ataque múltiplo)' : ''}</summary><ul>${m.at.map((a) => `<li><b>${esc(a.n)}</b>${a.r ? ` (recarga ${a.r})` : ''}: ${[a.a != null ? `${a.a >= 0 ? '+' : ''}${a.a} para acertar` : '', a.cd ? `CD ${a.cd}` : '', a.d ? esc(a.d) : ''].filter(Boolean).join(', ')}</li>`).join('')}</ul></details>` : ''}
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

function adicionarGrupo() {
  const cb = camp.combate;
  const ja = new Set(cb.lista.filter((x) => x.tipo === 'pj').map((x) => x.ref));
  const novos = camp.pjs.filter((p) => !ja.has(p.uid));
  if (!novos.length) return toast('O grupo inteiro já está no combate', 'info');
  for (const p of novos) cb.lista.push({ uid: novoUid(), tipo: 'pj', ref: p.uid, srd: '', nome: p.nome || 'Sem nome', ini: '', desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [], ordem: proximaOrdem() });
  toast(`${novos.length === 1 ? '1 personagem entrou' : `${novos.length} personagens entraram`} no combate`, 'sucesso');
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
        <tbody>${pjs.map((p) => `<tr><td><b>${esc(p.nome || 'Sem nome')}</b>${p.jogador ? `<small>${esc(p.jogador)}</small>` : ''}</td><td>${esc(p.ca) || '–'}</td><td>${esc(p.perc) || '–'}</td><td>${esc(p.intu) || '–'}</td><td>${esc(p.inv) || '–'}</td><td>${esc(p.cd) || '–'}</td></tr>`).join('')}</tbody>
      </table></div>`
        : '<p class="dica">Cadastre cada personagem com o que você costuma consultar na mesa. Leva menos de um minuto e só muda quando alguém sobe de nível.</p>'}
      <div class="botoes">
        <button type="button" class="botao destaque" data-m="novo-pj">+ Personagem</button>
        <button type="button" class="botao" data-m="pj-local">Copiar de uma ficha</button>
      </div>
      <p class="dica abaixo">Opcional: quem usa o app pode mandar a ficha pelo link de "Compartilhar ficha". Aberto aqui, o link preenche o cartão sozinho.</p>
    </section>
    ${pjs.map((p) => `
    <section class="cartao m-pj" id="pj-${p.uid}">
      <h2><span class="h2-titulo">${esc(p.nome || 'Sem nome')}</span> <button type="button" class="link perigo-texto" data-m="excluir-pj" data-uid="${p.uid}">Excluir</button></h2>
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
    <h3 class="pers-secao">Campanhas (modo mestre)</h3>
    ${lista.length ? `<ul class="lista-personagens">${lista.map((c) => `
      <li class="personagem ${camp?.id === c.id ? 'atual' : ''}">
        <button type="button" class="pers-abrir" data-m="abrir-campanha" data-id="${c.id}" ${camp?.id === c.id ? 'aria-current="true"' : ''}>
          <span class="pers-inicial">${ic('escudo')}</span>
          <span class="pers-texto"><strong>${esc(c.nome)}</strong><small>${camp?.id === c.id ? 'Aberta agora · ' : ''}${c.pjs.length} personage${c.pjs.length === 1 ? 'm' : 'ns'}</small></span>
        </button>
      </li>`).join('')}</ul>` : '<p class="dica">Para conduzir a sessão: iniciativa, inimigos e o grupo à vista. Os jogadores não precisam do app.</p>'}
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
    titulo.textContent = 'Adicionar inimigo';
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
    monstros = (await import('./dados/monstros.js')).MONSTROS;
  } catch {
    monstros = [];
    toast('Não consegui carregar a lista de monstros. Use "Inimigo à mão".', 'erro');
  }
  if (folha?.tipo === 'monstro') desenharFolha();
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
      adicionarMonstros({ nome: m.nome, ca: m.ca, pv: m.pv, des: m.des, srd: m.id }, folha.qtd);
      fecharFolha();
      return mudou();
    }
    case 'monstro-mao': {
      const nome = $('#mf-nome').value.trim();
      if (!nome) { toast('Dê um nome ao inimigo', 'aviso'); return $('#mf-nome').focus(); }
      adicionarMonstros({ nome, ca: $('#mf-ca').value.trim(), pv: Number($('#mf-pv').value) || 0, des: Number($('#mf-des').value) || 0 }, folha.qtd);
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
  if (el.dataset?.mCamp) {
    camp[el.dataset.mCamp] = el.value || (el.dataset.mCamp === 'nome' ? '' : camp[el.dataset.mCamp]);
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
