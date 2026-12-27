// Trava da ficha aberta só para ler (js/leitura/preparar.js). Dá para trocar de página, abrir e recolher cartões,
// filtrar e ler descrições; o que muda a ficha ou rola dados não age. Botão que só servia para isso some, e o que
// também informa (o bônus de uma perícia, o dano de um ataque) vira texto.
import { $$ } from '../nucleo/utilidades.js';

/** Ações que só mostram coisas. Ação nova que não muda a ficha entra aqui; fora da lista, não age. */
export const LIVRES = ['info-magia', 'info-srd', 'info-hab', 'info-item', 'info-carac', 'info-ataque', 'regra-condicao', 'termo', 'recolher-nivel', 'filtrar', 'filtrar-hab', 'mostrar-ocultas', 'ir-mesa'];
const LIVRE = [...LIVRES.map((a) => `[data-acao="${a}"]`), '[data-aba]', '[data-grupo]', '[data-fechar]', '.fechar-x', '.ver-mais', '#chip-pv', '#chip-ca'].join(',');
const COMANDO = 'button, [data-acao], [data-calc], [data-m], [data-pers], label, input, select, textarea';
const CAMPO = 'input, select, textarea';
const BUSCA = 'input[type="search"]';

function travarCampo(el) {
  if (el.matches(BUSCA)) return;
  if (!el.dataset.campo && el.matches('input:not([type="checkbox"])') && !el.value) { el.hidden = true; return; } // de digitar e aplicar (dano, cura)
  if (el.matches('select, [type="checkbox"], [type="radio"], [type="range"], [type="file"]')) el.disabled = true;
  else el.readOnly = true;
  el.tabIndex = -1;
  el.removeAttribute('placeholder');
}

function travarBotao(el) {
  if (el.matches(LIVRE)) return;
  // Sem texto dentro (um dado, uma lupa) o botão não informa nada.
  if (el.matches('.icone, .botao, .link, .fab-dados, .tag:not([aria-pressed="true"])') || !el.textContent.trim()) { el.hidden = true; return; }
  el.classList.add('so-texto');
  el.tabIndex = -1;
  el.setAttribute('aria-disabled', 'true');
}

function travar(raiz) {
  for (const el of $$(CAMPO, raiz)) travarCampo(el);
  for (const el of $$('button', raiz)) travarBotao(el);
  for (const el of $$('[data-calc][role="button"]', raiz)) { el.removeAttribute('role'); el.removeAttribute('tabindex'); }
  // Fileira em que não sobrou botão nenhum não deixa o espaço dela.
  for (const el of $$('.botoes', raiz)) el.hidden = !el.querySelector(':scope > :not([hidden])');
}

function barrar(ev) {
  ev.preventDefault();
  ev.stopImmediatePropagation();
}

function conferir(ev) {
  // Segurar um ataque abre o jeito de rolar, mesmo pelo nome dele, que aqui só mostra a descrição.
  if (ev.type === 'pointerdown') {
    if (ev.target.closest?.(`${COMANDO}, .mesa-ataque-nome`)) ev.stopImmediatePropagation();
    return;
  }
  const alvo = ev.target.closest?.(COMANDO);
  if (!alvo || alvo.matches(LIVRE) || alvo.matches(BUSCA)) return;
  barrar(ev);
}

/** Liga a trava. Os ouvintes ficam na janela, na captura: respondem antes de qualquer outro do app. */
export function ligarLeitura() {
  for (const tipo of ['click', 'pointerdown', 'contextmenu']) window.addEventListener(tipo, conferir, true);
  for (const tipo of ['input', 'change', 'paste', 'drop']) window.addEventListener(tipo, (ev) => { if (!ev.target.matches?.(BUSCA)) barrar(ev); }, true);
  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    window.frameElement?.dispatchEvent(new CustomEvent('leitura-fechar'));
  });
  new MutationObserver(() => travar(document.body)).observe(document.body, { childList: true, subtree: true });
}

/** A primeira página já está desenhada: quem abriu o quadro pode mostrá-lo. */
export function leituraPronta() {
  travar(document.body);
  window.frameElement?.dispatchEvent(new CustomEvent('leitura-pronta'));
}
