// Janela de busca: buscas recentes, resultados por grupo e ir até o resultado na aba certa.
import { destacar } from '../interface.js';
import { irPara } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { ajustarAltura } from '../nucleo/campos.js';
import { descricoesSRD, carregarDescricoes } from '../magias/descricao.js';
import { aoFechar } from '../ui/folhas.js';
import { alternarCartao } from '../ui/cartoes.js';
import { revelarMagia } from '../magias/lista.js';
import { revelarHab } from '../abas/habilidades-lista.js';
import * as Mestre from '../mestre.js';
import { anunciarContagem } from '../ui/anunciar.js';
import { semAcento, procurar, indiceBusca, trechoBusca, GRUPOS_BUSCA } from './indice.js';

// A mesma janela procura na ficha ou, no modo mestre, na campanha (js/mestre/busca.js).
const NA_FICHA = {
  chave: 'ficha-dnd:buscas', grupos: GRUPOS_BUSCA, titulo: 'Buscar na ficha', dica: 'NPC, magia, item, anotação...', onde: 'neste personagem',
  ajuda: 'Procure em tudo o que está no personagem: perícias, magias, itens, diário, NPCs, história e suas anotações. Sem acento também acha.',
};
const NA_CAMPANHA = {
  chave: 'ficha-dnd:buscas-mestre', grupos: Mestre.GRUPOS_BUSCA, titulo: 'Buscar na campanha', dica: 'NPC, criatura, regra, magia...', onde: 'na campanha nem nas regras',
  ajuda: 'Procure em tudo: combate, grupo, mundo, sessões, diário, criaturas, armadilhas, itens, condições, regras e magias. Sem acento também acha.',
};
let modo = NA_FICHA;
let buscaAberta = { termo: '', mais: new Set(), lista: null }; // lista: o índice, montado uma vez por abertura

let resultadosBusca = [];
function desenharBusca() {
  const termo = buscaAberta.termo;
  const caixa = $('#bs-resultados');
  if (!termo.trim()) {
    const recentes = (() => { try { return JSON.parse(localStorage.getItem(modo.chave)) || []; } catch { return []; } })();
    caixa.innerHTML = recentes.length
      ? `<p class="dica">Buscas recentes</p><div class="tags">${recentes.map((t) => `<button type="button" class="tag todas" data-acao="bs-recente" data-termo="${esc(t)}">${esc(t)}</button>`).join('')}</div>`
      : `<p class="dica">${modo.ajuda}</p>`;
    return;
  }
  buscaAberta.lista ||= modo === NA_CAMPANHA ? Mestre.indiceBusca() : indiceBusca();
  resultadosBusca = procurar(termo, buscaAberta.lista);
  anunciarContagem(resultadosBusca.length);
  if (!resultadosBusca.length) {
    caixa.innerHTML = `<p class="dica">Nada com “${esc(termo)}” ${modo.onde}.</p>`;
    return;
  }
  // Quem tem o nome exato puxa o grupo dele para o alto.
  const exato = resultadosBusca[0]?.pontos >= 100 ? resultadosBusca[0].e.grupo : '';
  const grupos = exato ? [exato, ...modo.grupos.filter((g) => g !== exato)] : modo.grupos;
  caixa.innerHTML = grupos.map((g) => {
    const doGrupo = resultadosBusca.map((r, k) => ({ r, k })).filter(({ r }) => r.e.grupo === g);
    if (!doGrupo.length) return '';
    const todos = buscaAberta.mais.has(g);
    const mostra = todos ? doGrupo : doGrupo.slice(0, 5);
    return `
      <section class="bs-grupo ${g === 'Magias que você pode aprender' ? 'bs-fora' : ''}">
        <h3>${esc(g)} <small>${doGrupo.length}</small></h3>
        <ul>${mostra.map(({ r, k }) => `
          <li><button type="button" class="bs-item" data-acao="bs-ir" data-k="${k}">
            <b>${trechoBusca(r.e.titulo, semAcento(termo).join('').split(/\s+/).filter(Boolean))}</b>
            ${r.trecho && semAcento(r.e.campos[r.campo]?.[1]).join('') !== semAcento(r.e.titulo).join('') ? `<span>${r.trecho}</span>` : ''}
          </button></li>`).join('')}</ul>
        ${doGrupo.length > 5 && !todos ? `<button type="button" class="link" data-acao="bs-mais" data-g="${esc(g)}">Ver mais ${doGrupo.length - 5}</button>` : ''}
      </section>`;
  }).join('');
}

/** Chegaram dados que o índice não tinha (descrições das magias, criaturas). */
function refazerIndice() {
  buscaAberta.lista = null;
  if (buscaAberta.termo) desenharBusca();
}

async function abrirBusca() {
  const dlg = $('#busca');
  buscaAberta = { termo: '', mais: new Set(), lista: null };
  modo = Mestre.ativo() ? NA_CAMPANHA : NA_FICHA;
  $('#bs-titulo').textContent = modo.titulo;
  $('#bs-texto').placeholder = modo.dica;
  $('#bs-texto').value = '';
  desenharBusca();
  ajustarBuscaAoTeclado();
  if (!dlg.open) dlg.showModal();
  // No iPhone, focar durante a animação de entrada faz o Safari rolar a tela para o lugar
  // onde o campo estava no meio do caminho, e a busca some. Foca só depois que ela parou.
  setTimeout(() => { if (dlg.open) $('#bs-texto').focus({ preventScroll: true }); }, 300);
  if (modo === NA_CAMPANHA) {
    if (await Mestre.prepararBusca()) refazerIndice();
    return;
  }
  if (!descricoesSRD) {
    try {
      await carregarDescricoes();
      refazerIndice();
    } catch { /* sem as descrições, procura só nos nomes */ }
  }
}

/** A busca fica logo acima do teclado e encolhe para a parte da tela que ele deixa livre. */
function ajustarBuscaAoTeclado() {
  const vv = window.visualViewport;
  const dlg = $('#busca');
  if (!vv || !dlg) return;
  dlg.style.setProperty('--vv-altura', `${Math.round(vv.height)}px`);
  // Parte de baixo da tela coberta pelo teclado (no iPhone a página não encolhe sozinha).
  dlg.style.setProperty('--vv-baixo', `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`);
}
window.visualViewport?.addEventListener('resize', ajustarBuscaAoTeclado);
window.visualViewport?.addEventListener('scroll', ajustarBuscaAoTeclado);

function guardarBusca(termo) {
  try {
    const lista = [termo, ...(JSON.parse(localStorage.getItem(modo.chave)) || []).filter((t) => t !== termo)].slice(0, 5);
    localStorage.setItem(modo.chave, JSON.stringify(lista));
  } catch { /* sem espaço */ }
}

/** Vai até o resultado: troca de aba, abre a caixa onde ele está, rola até lá e pisca. */
function irParaResultado(r) {
  guardarBusca(buscaAberta.termo.trim());
  const dlg = $('#busca');
  // Espera a folha fechar de vez: com ela aberta a página não rola.
  // e a volta do histórico: com um detalhe ao lado, abrir outro no meio disso fecharia o novo.
  if (dlg.open) { aoFechar(dlg, () => irParaResultado2(r)); return; }
  irParaResultado2(r);
}
function irParaResultado2(r) {
  const { e } = r;
  if (!e.aba) return e.depois?.();
  if (e.magia) revelarMagia(e.magia); // oculta, recolhida ou fora do filtro: aparece antes de ir
  if (e.hab) revelarHab(e.hab);
  irPara(e.aba);
  const sel = e.campos[r.campo]?.[0] || e.campos[0]?.[0];
  const achar = () => sel && ($(sel, $('#conteudo')) || $(sel, $('#lateral') || document.createElement('i')));
  const el = achar();
  if (el) {
    const cartao = el.closest('section.recolhido');
    if (cartao) alternarCartao(cartao, true);
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    if (el.tagName === 'DETAILS') el.open = true;
    if (el.tagName === 'TEXTAREA') ajustarAltura(el);
    // Depois da troca de aba, que volta a página para o topo. Com o detalhe ao lado, a tela foi
    // redesenhada: na lista fica a linha marcada, e o campo está na coluna.
    setTimeout(() => {
      const agora = achar() || el;
      const linha = agora.closest('#lateral') ? $('#painel .linha-aqui') : agora;
      if (linha !== agora) agora.closest('.campo')?.scrollIntoView({ block: 'nearest' });
      (linha || agora).scrollIntoView({ block: 'center' });
      destacar((linha || agora).closest('li, .carac, .cartao') || agora, 'anim-busca');
    }, 80);
  }
  if (e.depois) setTimeout(e.depois, el ? 450 : 0);
}

registrar('abrir-busca', () => abrirBusca());
registrar('bs-ir', (alvo) => {
  const r = resultadosBusca[Number(alvo.dataset.k)];
  return r && irParaResultado(r);
});
registrar('bs-mais', (alvo) => {
  buscaAberta.mais.add(alvo.dataset.g);
  desenharBusca();
});
registrar('bs-recente', (alvo) => {
  $('#bs-texto').value = alvo.dataset.termo;
  buscaAberta.termo = alvo.dataset.termo;
  desenharBusca();
});

// Tecla / abre a busca (fora de campos e janelas).
document.addEventListener('keydown', (ev) => {
  if (ev.key !== '/' || ev.ctrlKey || ev.metaKey) return;
  const t = ev.target;
  if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || document.querySelector('dialog[open]')) return;
  ev.preventDefault();
  abrirBusca();
});
let tempoBusca = 0;
document.addEventListener('input', (ev) => {
  if (ev.target.id !== 'bs-texto') return;
  buscaAberta.termo = ev.target.value;
  buscaAberta.mais.clear();
  clearTimeout(tempoBusca);
  tempoBusca = setTimeout(desenharBusca, 120);
});
