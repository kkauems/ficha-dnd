// Ficha aberta só para ler (js/leitura/preparar.js): liga o modo de visualização (vista.js) no lugar das telas do
// app, e a trava. A página já não tem campos nem botões de jogar; a trava cobre as janelas de descrição, que são as
// do app, e garante que nada além de LIVRES aja.
import { definirDesenho, definirNavegacao } from '../nucleo/estado.js';
import { $$ } from '../nucleo/utilidades.js';
import { desenharVista } from './vista.js';

/** Ações que só mostram coisas. Ação nova na visualização entra aqui; fora da lista, não age. */
export const LIVRES = ['vis-ir', 'info-magia', 'info-srd', 'regra-condicao', 'termo'];
const LIVRE = [...LIVRES.map((a) => `[data-acao="${a}"]`), '[data-fechar]', '.fechar-x'].join(',');
const CONTROLE = 'button, input, select, textarea';
const COMANDO = `${CONTROLE}, [data-acao], [data-calc], [data-m], [data-pers], label`;

const travar = (raiz) => { for (const el of $$(CONTROLE, raiz)) if (!el.matches(LIVRE)) el.hidden = true; };
const naJanela = () => document.querySelector('dialog[open]');

function barrar(ev) {
  ev.preventDefault();
  ev.stopImmediatePropagation();
}

/** Liga a visualização e a trava. Os ouvintes ficam na janela, na captura: respondem antes de qualquer outro do app. */
export function ligarLeitura() {
  definirDesenho(desenharVista);
  definirNavegacao(() => {});
  window.addEventListener('click', (ev) => {
    const alvo = ev.target.closest?.(COMANDO);
    if (alvo && !alvo.matches(LIVRE)) barrar(ev);
  }, true);
  for (const tipo of ['input', 'change', 'paste', 'drop']) window.addEventListener(tipo, barrar, true);
  // Fora das janelas, os gestos e os atalhos do app não valem. A página continua rolando.
  for (const tipo of ['pointerdown', 'touchstart']) {
    window.addEventListener(tipo, (ev) => { if (!naJanela()) ev.stopImmediatePropagation(); }, { capture: true, passive: true });
  }
  window.addEventListener('keydown', (ev) => {
    if (naJanela()) return;
    ev.stopImmediatePropagation();
    if (ev.key === 'Escape') window.frameElement?.dispatchEvent(new CustomEvent('leitura-fechar'));
  }, true);
  for (const janela of $$('dialog')) {
    travar(janela);
    new MutationObserver(() => travar(janela)).observe(janela, { childList: true, subtree: true });
  }
}

/** A página já está desenhada: quem abriu o quadro pode mostrá-lo. */
export const leituraPronta = () => window.frameElement?.dispatchEvent(new CustomEvent('leitura-pronta'));
