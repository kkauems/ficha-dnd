// Desenho do modo mestre: abas de baixo, sub-abas, topo, painel e a ordem escolhida de cartões e sub-abas.

import { vizinha } from '../ui/gestos-abas-contas.js';
import { textoDoNo } from '../idioma/original.js';
import { destacar, toast } from '../interface.js';
import { ic } from '../icones.js';
import { lembrarFoco, prepararAbas } from '../ui/foco.js';
import { mostrarEscolhida } from '../ui/segmentado.js';
import { subAbas, setasDeOrdem } from '../nucleo/botoes.js';
import { anunciar } from '../ui/anunciar.js';
import { prepararCartoes } from '../ui/cartoes.js';
import { organizacao, salvar } from '../ui/organizacao.js';
import { $, $$, esc, M, combPorUid, telaLarga, LARGA, desenhos, quadros, acao } from './estado.js';
import { atualizar as lerFichas } from './convite.js';
import { dividir, cartoesAoLado } from '../ui/ao-lado.js';

// Abas de baixo e as sub-abas de cada uma.
const GRUPOS_MESTRE = { sessao: [['combate', 'Combate'], ['preparo', 'Preparação'], ['referencia', 'Tabelas']], grupo: [['grupo', 'Grupo']], mundo: [['mundo', 'Mundo'], ['diario', 'Diário']], mais: [['campanha', 'Campanha'], ['ajustes', 'Ajustes'], ['guia', 'Guia rápido']] };
// Ordem escolhida pela pessoa: cartões de cada aba e sub-abas de cada grupo (no aparelho todo).
const ordem = organizacao.mestre;
const salvarOrdem = () => salvar('mestre');
function ordenarPor(itens, chave, salva) {
  if (!salva?.length) return itens;
  let ultimo = -1;
  return itens.map((x, i) => { const k = salva.indexOf(chave(x)); ultimo = k >= 0 ? k : ultimo + 0.001; return { x, p: ultimo, i }; })
    .sort((a, b) => a.p - b.p || a.i - b.i).map((o) => o.x);
}
const subsDe = (g) => ordenarPor(GRUPOS_MESTRE[g] || [], ([id]) => id, ordem.subs[g]);
// Cartões que mudam de lugar: os que têm título (os da lista, como cada registro do Mundo, ficam onde estão).
const tituloDe = (sec) => [...(($(':scope > h2 > .h2-titulo', sec) || $(':scope > h2', sec))?.childNodes || [])].filter((n) => n.nodeType === 3).map(textoDoNo).join('').trim();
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
  ['mais', 'Mais', '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'],
];

// No computador cabe tudo no menu, sem sub-abas.
const ICONE = Object.fromEntries(ABAS.map(([id, , svg]) => [id, svg]));
const MENU_LARGO = [
  ['combate', 'Mesa', ICONE.sessao],
  ['grupo', 'Grupo', ICONE.grupo],
  ['mundo', 'Mundo', ICONE.mundo],
  ['preparo', 'Preparar', '<path d="M8 6h12M8 12h12M8 18h12"/><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>'],
  ['referencia', 'Tabelas', '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/>'],
  ['diario', 'Diário', '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h6"/>'],
  ['campanha', 'Campanha', '<path d="M5 21V4"/><path d="M5 4h13l-3 4 3 4H5"/>'],
  ['ajustes', 'Ajustes', '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>'],
  ['guia', 'Guia', '<path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.500c-3-.5-6 0-8 1.500z"/><path d="M12 6v14.500"/>'],
];
globalThis.matchMedia?.(LARGA)?.addEventListener?.('change', () => { if (M.camp) M.ctx.render(); });
const botaoAba = (acaoM, [id, nome, svg], atual) => `<button class="aba" data-m="${acaoM}" data-id="${id}" aria-current="${id === atual ? 'page' : 'false'}"><svg viewBox="0 0 24 24" aria-hidden="true">${svg}</svg><span>${nome}</span></button>`;

// Na Mesa há campos sempre abertos (dano, nota) e partes com rolagem própria (colunas, mapa):
// guarda o que foi digitado e a rolagem antes de redesenhar, e devolve depois (o foco: js/ui/foco.js).
function guardarTela(main) {
  const campos = $$('input[id]', main).map((el) => [el.id, el.value, el.dataset.de]);
  const rolagens = $$('[data-rola]', main).map((el) => [el.dataset.rola, el.scrollTop, el.scrollLeft]);
  return () => {
    for (const [id, valor, de] of campos) { const el = document.getElementById(id); if (el && el.dataset.de === de && !el.value) el.value = valor; }
    for (const [nome, y, x] of rolagens) { const el = $(`[data-rola="${nome}"]`, main); if (el) { el.scrollTop = y; el.scrollLeft = x; } }
  };
}
let turnoDito = null;
/** Diz de quem é a vez quando ela muda; na tela isso é a cor do contorno. */
function dizerVez(vez) {
  const { rodada } = M.camp.combate;
  const turno = vez ? `${M.camp.id}:${rodada}:${vez.uid}` : '';
  if (turnoDito !== null && turno && turno !== turnoDito) anunciar(`Rodada ${rodada}, vez de ${vez.nome}`);
  turnoDito = turno;
}
let vezMostrada = null;
/** Leva a linha e o cartão da vez para dentro da parte visível das colunas, quando a vez muda. */
function mostrarVez() {
  const { vez } = M.camp.combate;
  if (!M.larga || M.aba !== 'combate' || vez === vezMostrada) return;
  vezMostrada = vez;
  for (const sel of ['.mm-linha.vez', '.mm-card.vez', '.mapa-peca.vez']) $(sel)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function desenharTopo() {
  const topo = $('#topo-mestre');
  if (!topo) return;
  topo.innerHTML = M.larga ? desenhos.topo() : '';
  topo.hidden = !topo.innerHTML;
  document.documentElement.style.setProperty('--topo-h', `${$('.topo').offsetHeight}px`);
}

export function render(main) {
  M.renderPendente = M.arraste;
  if (M.arraste) return; // redesenhar agora perderia a peça que está sendo arrastada
  const devolverFoco = lembrarFoco();
  M.larga = telaLarga();
  document.body.classList.toggle('mestre-largo', M.larga);
  document.body.classList.toggle('mestre-mesa', M.larga && M.aba === 'combate');
  document.body.classList.add('modo-mestre');
  const nav = $('.abas');
  if (!M.navOriginal) M.navOriginal = nav.innerHTML;
  const grupo = grupoDe(M.aba);
  // Só troca o menu quando muda: botão refeito repete a animação do ícone, que parecia piscar a cada mudança no mapa.
  const menu = document.createElement('template');
  menu.innerHTML = M.larga ? MENU_LARGO.map((a) => botaoAba('aba', a, M.aba)).join('') : ABAS.map((a) => botaoAba('grupo-m', a, grupo)).join('');
  if (nav.innerHTML !== menu.innerHTML) nav.innerHTML = menu.innerHTML;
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
  dizerVez(vez);
  desenharTopo();
  const rolagem = window.scrollY;
  const devolverTela = guardarTela(main);
  if (!$('#painel', main)) main.innerHTML = '<div id="barra-sub"></div><div id="painel" tabindex="-1"></div>';
  const barra = $('#barra-sub', main);
  const subs = subsDe(grupo);
  barra.innerHTML = subs.length > 1 && !M.larga ? `<div class="sub-abas-fixas">${subAbas('', subs.map(([id, nome]) => [`data-m="aba" data-id="${id}"`, nome, id === M.aba]))}</div>` : '';
  delete barra.dataset.grupo;
  prepararAbas(barra);
  mostrarEscolhida($('.segmentado', barra), false);
  const nomeAba = (M.larga ? MENU_LARGO : subs).find(([id]) => id === M.aba)?.[1] || '';
  $('#titulo-pagina').textContent = `${nomeAba}: ${M.camp.nome}, modo mestre`;
  $('#painel', main).setAttribute('role', barra.innerHTML ? 'tabpanel' : 'region');
  $('#painel', main).setAttribute('aria-label', nomeAba);
  const abertos = new Set($$('details[open][data-chave]', main).map((d) => d.dataset.chave));
  $('#painel', main).innerHTML = (desenhos[M.aba] || desenhos.combate)();
  for (const d of $$('details[data-chave]', main)) if (abertos.has(d.dataset.chave)) d.open = true;
  const painel = $('#painel', main);
  ordenarCartoes(painel);
  if (cartoesComTitulo(painel).length > 1 || (subs.length > 1 && !M.larga)) painel.insertAdjacentHTML('beforeend', '<button type="button" class="link organizar-pagina" data-m="organizar">Organizar esta página</button>');
  prepararCartoes(painel, `m-${M.aba}`, $$('section.cartao', painel));
  for (const t of $$('textarea', main)) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; }
  dividirMestre(painel);
  window.scrollTo(0, rolagem);
  devolverTela();
  devolverFoco();
  queueMicrotask(() => lerFichas()); // fichas dos jogadores chegam com qualquer aba aberta
  mostrarVez();
}

/** Títulos à esquerda e o cartão escolhido à direita, se for essa a escolha nos Ajustes. A Mesa tem colunas próprias. */
export function dividirMestre(painel) {
  const marcar = (d, sim) => { const uid = d.dataset.chave.split(':')[1]; if (sim) M.abertas.add(uid); else M.abertas.delete(uid); };
  dividir(painel, M.larga && M.aba !== 'combate' && cartoesAoLado('mestre') ? { pagina: `m-${M.aba}`, marcar } : null);
}

function desenharOrdem() {
  const g = grupoDe(M.aba);
  const cartoes = cartoesComTitulo($('#painel')).map(tituloDe);
  const subs = M.larga ? [] : subsDe(g);
  const nomeAba = (GRUPOS_MESTRE[g].find(([id]) => id === M.aba) || [, ''])[1];
  const linha = (tipo, nome, i, n) => `
    <li><span>${esc(nome)}</span>
      <div class="controles-ordem">
        ${setasDeOrdem([`data-m="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="-1"`, `Subir ${nome}`, i === 0],
          [`data-m="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="1"`, `Descer ${nome}`, i === n - 1])}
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

export const abaAberta = () => M.aba;

export function irPara(nova) {
  if (nova === M.aba) return window.scrollTo(0, 0);
  M.aba = nova;
  ultimaDoGrupo[grupoDe(nova)] = nova;
  sessionStorage.setItem('ficha-dnd:abaMestre', M.aba);
  M.ctx.render();
  window.scrollTo(0, 0);
  destacar($('#painel'), 'anim-aba');
}

/** Deslizar o dedo: a aba ao lado, na ordem do menu e das sub-abas. */
export function passarAba(dir) {
  if (quadros.passarParte?.(dir)) return;
  const abas = Object.keys(GRUPOS_MESTRE).flatMap((g) => subsDe(g).map(([id]) => id));
  const nova = vizinha(abas, M.aba, dir);
  if (!nova) return;
  irPara(nova);
  $('#painel').classList.remove('anim-aba');
  destacar($('#painel'), dir > 0 ? 'anim-vem-dir' : 'anim-vem-esq');
}

/** Vai até um registro (pj, ses, mun ou dia) na aba dele e o abre. */
export function abrirRegistro(aba, chave, uid) {
  M.abertas.add(uid);
  if (M.aba === aba) M.ctx.render(); else irPara(aba);
  const d = $(`[data-chave="${chave}:${uid}"]`);
  if (!d) return;
  d.open = true;
  // Espera a janela da busca fechar, que devolve a página para onde estava.
  setTimeout(() => { d.closest('section').scrollIntoView({ block: 'center' }); destacar(d.closest('section'), 'anim-busca'); }, 80);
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
