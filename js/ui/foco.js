// Foco do teclado e do leitor de tela. Redesenhar troca os elementos da tela por outros iguais e o navegador
// perde o foco; aqui ele volta ao mesmo botão ou campo. Também: setas nas sub-abas e atalho para o conteúdo.
import { $, $$ } from '../nucleo/utilidades.js';

// Mudam a cada desenho e não identificam o elemento.
const VOLATEIS = new Set(['data-ordem', 'data-pos', 'data-nome-ordem', 'data-de']);
const REGIOES = ['#lateral', '#painel', '#barra-sub', '#lado-testes', '#lado-estado', '#topo-mestre', '.abas'];

const comAtributos = (el, nomes) => el.tagName.toLowerCase() + nomes.map((n) => `[${n}="${CSS.escape(el.getAttribute(n))}"]`).join('');

/** Seletores do elemento, do mais exato ao mais solto (para quando o item exato foi removido). */
export function seletoresDe(el) {
  if (el.id) return [`#${CSS.escape(el.id)}`];
  const dados = [...el.attributes].map((a) => a.name).filter((n) => n.startsWith('data-') && !VOLATEIS.has(n));
  if (dados.length) {
    const acao = dados.filter((n) => ['data-acao', 'data-m', 'data-lista', 'data-dir'].includes(n));
    return [comAtributos(el, dados), ...(acao.length && acao.length < dados.length ? [comAtributos(el, acao)] : [])];
  }
  const cartao = el.closest('[data-cartao]')?.dataset.cartao;
  if (cartao && el.matches('.h2-titulo')) return [`[data-cartao="${CSS.escape(cartao)}"] > h2 > .h2-titulo`];
  const caixa = el.closest('details[data-chave]')?.dataset.chave;
  if (caixa && el.tagName === 'SUMMARY') return [`details[data-chave="${CSS.escape(caixa)}"] > summary`];
  return [el.tagName.toLowerCase() + [...el.classList].map((c) => `.${CSS.escape(c)}`).join('')];
}

/** O foco sumiu junto com o elemento? (Se alguém já o pôs em outro lugar, fica lá.) */
const perdido = () => !document.activeElement || document.activeElement === document.body || document.activeElement.tagName === 'DIALOG';

/**
 * Põe o foco num elemento recriado. No iPhone, focar um <select> pelo código reabre o menu que a pessoa
 * acabou de fechar: em tela de toque o foco vai para o rótulo em volta dele (ou fica onde está).
 */
export function focarDeNovo(el, opcoes) {
  if (el?.tagName === 'SELECT' && globalThis.matchMedia?.('(pointer: coarse)').matches) {
    el = el.closest('label');
    if (el) el.tabIndex = -1;
  }
  el?.focus(opcoes);
}

/** Guarda onde está o foco; a função devolvida o põe de volta se o redesenho o perdeu. */
export function lembrarFoco() {
  const el = document.activeElement;
  if (perdido() || !el.closest) return () => {};
  const janela = el.closest('dialog');
  const regiao = REGIOES.find((r) => el.closest(r));
  if (!janela && !regiao) return () => {}; // topo e botões flutuantes não são redesenhados
  const coluna = el.closest('[data-rola]')?.dataset.rola; // na mesa, o mesmo combatente está na ordem, na grade e no mapa
  const dentro = (raiz) => (coluna && $(`[data-rola="${coluna}"]`, raiz)) || raiz;
  const seletores = seletoresDe(el).map((s) => [s, $$(s, dentro(janela || $(regiao))).indexOf(el)]);
  const cartao = el.closest('[data-cartao]')?.dataset.cartao;
  const visivel = el.matches(':focus-visible');
  return () => {
    if (!perdido()) return;
    const raiz = janela?.open ? janela : $(regiao || '#painel');
    if (!raiz) return;
    let alvo = null;
    for (const [s, n] of seletores) {
      const iguais = $$(s, dentro(raiz)).filter((x) => !x.disabled);
      alvo ||= iguais[Math.min(Math.max(n, 0), iguais.length - 1)] || null;
    }
    alvo ||= cartao && $(`[data-cartao="${CSS.escape(cartao)}"] > h2 > .h2-titulo`, raiz);
    focarDeNovo(alvo || $('.fechar-x', raiz) || $('#painel'), { preventScroll: true, focusVisible: visivel });
  };
}

/** Uma parada só por grupo de abas: Tab entra na aba aberta, e as setas andam entre elas. */
export function prepararAbas(raiz = document) {
  for (const aba of $$('[role="tablist"] [role="tab"]', raiz)) aba.tabIndex = aba.getAttribute('aria-selected') === 'true' ? 0 : -1;
}

const PASSOS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
document.addEventListener('keydown', (ev) => {
  const aba = ev.target.closest?.('[role="tab"]');
  if (!aba || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const abas = $$('[role="tab"]', aba.closest('[role="tablist"]'));
  const i = abas.indexOf(aba);
  const alvo = ev.key === 'Home' ? abas[0] : ev.key === 'End' ? abas.at(-1)
    : ev.key in PASSOS ? abas[(i + PASSOS[ev.key] + abas.length) % abas.length] : null;
  if (!alvo) return;
  ev.preventDefault();
  alvo.focus();
  alvo.click();
});

// "Pular para o conteúdo": primeiro item da página, só aparece com o foco do teclado.
document.addEventListener('click', (ev) => {
  if (!ev.target.closest?.('.pular')) return;
  ev.preventDefault();
  $('#painel')?.focus();
});
