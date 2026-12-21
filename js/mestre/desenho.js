// Desenho do modo mestre: abas de baixo, sub-abas, topo, painel e a ordem escolhida de cartões e sub-abas.

import { destacar, toast } from '../interface.js';
import { ic } from '../icones.js';
import { $, $$, esc, M, combPorUid, desenhos, acao } from './estado.js';

// Abas de baixo e as sub-abas de cada uma.
const GRUPOS_MESTRE = { sessao: [['combate', 'Combate'], ['preparo', 'Preparação'], ['referencia', 'Tabelas']], grupo: [['grupo', 'Grupo']], mundo: [['mundo', 'Mundo'], ['diario', 'Diário']], campanha: [['campanha', 'Campanha']] };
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
  const salva = ordem.cartoes[M.aba];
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
  if (!M.navOriginal) M.navOriginal = nav.innerHTML;
  const grupo = grupoDe(M.aba);
  nav.innerHTML = ABAS.map(([id, nome, svg]) => `<button class="aba" data-m="grupo-m" data-id="${id}" aria-current="${id === grupo ? 'page' : 'false'}"><svg viewBox="0 0 24 24" aria-hidden="true">${svg}</svg><span>${nome}</span></button>`).join('');
  $('#topo-nome').textContent = M.camp.nome;
  $('#topo-sub').textContent = `Modo mestre · ${M.camp.pjs.length} personage${M.camp.pjs.length === 1 ? 'm' : 'ns'}`;
  $('#topo-foto').hidden = true;
  $('#topo-inicial').hidden = false;
  $('#topo-inicial').innerHTML = ic('escudo');
  $('#topo-insp').hidden = true;
  const vez = M.camp.combate.vez && combPorUid(M.camp.combate.vez);
  $('#chip-rodada').hidden = !vez;
  $('.topo-status').hidden = !vez;
  if (vez) {
    $('#topo-rodada').textContent = `Rodada ${M.camp.combate.rodada}`;
    $('#topo-vez').textContent = vez.nome;
    $('#chip-rodada').setAttribute('aria-label', `Rodada ${M.camp.combate.rodada}, vez de ${vez.nome}. Ir para o combate`);
  }
  const rolagem = window.scrollY;
  if (!$('#painel', main)) main.innerHTML = '<div id="barra-sub"></div><div id="painel"></div>';
  const barra = $('#barra-sub', main);
  const subs = subsDe(grupo);
  barra.innerHTML = subs.length > 1 ? `<div class="sub-abas-fixas"><div class="sub-abas m-sub" role="tablist">${subs.map(([id, nome]) => `<button role="tab" data-m="aba" data-id="${id}" aria-selected="${id === M.aba}">${nome}</button>`).join('')}</div></div>` : '';
  delete barra.dataset.grupo;
  const abertos = new Set($$('details[open][data-chave]', main).map((d) => d.dataset.chave));
  $('#painel', main).innerHTML = (desenhos[M.aba] || desenhos.combate)();
  for (const d of $$('details[data-chave]', main)) if (abertos.has(d.dataset.chave)) d.open = true;
  const painel = $('#painel', main);
  ordenarCartoes(painel);
  if (cartoesComTitulo(painel).length > 1 || subs.length > 1) painel.insertAdjacentHTML('beforeend', '<button type="button" class="link organizar-pagina" data-m="organizar">Organizar esta página</button>');
  for (const t of $$('textarea', main)) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; }
  window.scrollTo(0, rolagem);
}

function desenharOrdem() {
  const g = grupoDe(M.aba);
  const cartoes = cartoesComTitulo($('#painel')).map(tituloDe);
  const subs = subsDe(g);
  const nomeAba = (GRUPOS_MESTRE[g].find(([id]) => id === M.aba) || [, ''])[1];
  const linha = (tipo, nome, i, n) => `
    <li><span>${esc(nome)}</span>
      <div class="controles-ordem">
        <button type="button" class="icone" data-m="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir ${esc(nome)}">↑</button>
        <button type="button" class="icone" data-m="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Descer ${esc(nome)}">↓</button>
      </div></li>`;
  const mexido = ordem.cartoes[M.aba]?.length || ordem.subs[g]?.length;
  $('#or-corpo').innerHTML = `
    ${cartoes.length > 1 ? `<h3>Cartões de ${esc(nomeAba)}</h3><ul class="lista-ordem">${cartoes.map((c, i) => linha('cartao', c, i, cartoes.length)).join('')}</ul>` : ''}
    ${subs.length > 1 ? `<h3>Sub-abas</h3><ul class="lista-ordem">${subs.map(([, nome], i) => linha('sub', nome, i, subs.length)).join('')}</ul>` : ''}
    ${mexido ? '<button type="button" class="link" data-m="or-padrao">Voltar à ordem original desta página</button>' : ''}`;
}
function moverOrdem(tipo, i, dir) {
  const g = grupoDe(M.aba);
  const lista = tipo === 'sub' ? subsDe(g).map(([id]) => id) : cartoesComTitulo($('#painel')).map(tituloDe);
  const j = i + dir;
  if (j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  if (tipo === 'sub') ordem.subs[g] = lista; else ordem.cartoes[M.aba] = lista;
  salvarOrdem();
  M.ctx.render();
  desenharOrdem();
  const alvo = $(`#or-corpo [data-m="or-mover"][data-tipo="${tipo}"][data-i="${j}"][data-dir="${dir}"]`);
  (alvo && !alvo.disabled ? alvo : $(`#or-corpo [data-m="or-mover"][data-tipo="${tipo}"][data-i="${j}"]:not([disabled])`))?.focus();
}

export function irPara(nova) {
  if (nova === M.aba) return window.scrollTo(0, 0);
  M.aba = nova;
  ultimaDoGrupo[grupoDe(nova)] = nova;
  sessionStorage.setItem('ficha-dnd:abaMestre', M.aba);
  M.ctx.render();
  window.scrollTo(0, 0);
  destacar($('#painel'), 'anim-aba');
}

acao('aba', (alvo) => irPara(alvo.dataset.id));
acao('ir-combate', () => irPara('combate'));
acao('organizar', () => { desenharOrdem(); $('#ordem').showModal(); });
acao('or-mover', (alvo) => moverOrdem(alvo.dataset.tipo, Number(alvo.dataset.i), Number(alvo.dataset.dir)));
acao('or-padrao', () => {
  delete ordem.cartoes[M.aba];
  delete ordem.subs[grupoDe(M.aba)];
  salvarOrdem();
  M.ctx.render();
  desenharOrdem();
  toast('Ordem original de volta', 'sucesso');
});
acao('grupo-m', (alvo) => {
  const g = alvo.dataset.id;
  irPara(grupoDe(M.aba) === g ? subsDe(g)[0][0] : ultimaDoGrupo[g] || subsDe(g)[0][0]);
});
