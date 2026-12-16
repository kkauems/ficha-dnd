// Janela de busca: buscas recentes, resultados por grupo e ir até o resultado na aba certa.
import { destacar } from '../interface.js';
import { irPara } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { ajustarAltura } from '../nucleo/campos.js';
import { descricoesSRD, carregarDescricoes } from '../magias/descricao.js';
import { alternarCartao } from '../ui/cartoes.js';
import { semAcento, procurar, trechoBusca } from './indice.js';

const CHAVE_BUSCAS = 'ficha-dnd:buscas';
const GRUPOS_BUSCA = ['Ficha', 'Características', 'Magias', 'Combate', 'Itens', 'Diário', 'História', 'Companheiros', 'Guia rápido', 'Magias que você pode aprender'];
let buscaAberta = { termo: '', mais: new Set() };

let resultadosBusca = [];
function desenharBusca() {
  const termo = buscaAberta.termo;
  const caixa = $('#bs-resultados');
  if (!termo.trim()) {
    const recentes = (() => { try { return JSON.parse(localStorage.getItem(CHAVE_BUSCAS)) || []; } catch { return []; } })();
    caixa.innerHTML = recentes.length
      ? `<p class="dica">Buscas recentes</p><div class="tags">${recentes.map((t) => `<button type="button" class="tag todas" data-acao="bs-recente" data-termo="${esc(t)}">${esc(t)}</button>`).join('')}</div>`
      : '<p class="dica">Procure em tudo o que está no personagem: perícias, magias, itens, diário, NPCs, história e suas anotações. Sem acento também acha.</p>';
    return;
  }
  resultadosBusca = procurar(termo);
  if (!resultadosBusca.length) {
    caixa.innerHTML = `<p class="dica">Nada com “${esc(termo)}” neste personagem.</p>`;
    return;
  }
  caixa.innerHTML = GRUPOS_BUSCA.map((g) => {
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

async function abrirBusca() {
  const dlg = $('#busca');
  buscaAberta = { termo: '', mais: new Set() };
  $('#bs-texto').value = '';
  desenharBusca();
  ajustarBuscaAoTeclado();
  if (!dlg.open) dlg.showModal();
  // No iPhone, focar durante a animação de entrada faz o Safari rolar a tela para o lugar
  // onde o campo estava no meio do caminho, e a busca some. Foca só depois que ela parou.
  setTimeout(() => { if (dlg.open) $('#bs-texto').focus({ preventScroll: true }); }, 300);
  if (!descricoesSRD) {
    try {
      await carregarDescricoes();
      if (buscaAberta.termo) desenharBusca();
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
    const lista = [termo, ...(JSON.parse(localStorage.getItem(CHAVE_BUSCAS)) || []).filter((t) => t !== termo)].slice(0, 5);
    localStorage.setItem(CHAVE_BUSCAS, JSON.stringify(lista));
  } catch { /* sem espaço */ }
}

/** Vai até o resultado: troca de aba, abre a caixa onde ele está, rola até lá e pisca. */
function irParaResultado(r) {
  guardarBusca(buscaAberta.termo.trim());
  const dlg = $('#busca');
  // Espera a folha fechar de vez: com ela aberta a página não rola.
  if (dlg.open) { dlg.addEventListener('close', () => irParaResultado2(r), { once: true }); dlg.close(); return; }
  irParaResultado2(r);
}
function irParaResultado2(r) {
  const { e } = r;
  if (!e.aba) return e.depois?.();
  irPara(e.aba);
  const sel = e.campos[r.campo]?.[0] || e.campos[0]?.[0];
  const el = sel && $(sel, $('#conteudo'));
  if (el) {
    const cartao = el.closest('section.recolhido');
    if (cartao) alternarCartao(cartao, true);
    for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) d.open = true;
    if (el.tagName === 'DETAILS') el.open = true;
    if (el.tagName === 'TEXTAREA') ajustarAltura(el);
    // Depois do fechamento da folha e da troca de aba, que voltam a página para o topo.
    setTimeout(() => {
      el.scrollIntoView({ block: 'center' });
      destacar(el.closest('li, .carac, .cartao') || el, 'anim-busca');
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
