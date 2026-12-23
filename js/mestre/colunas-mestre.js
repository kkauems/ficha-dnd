// Abas do mestre no computador (fora a Mesa): os cartões em duas colunas, sem vão embaixo dos fechados.
import { montarColunas } from '../ui/colunas.js';
import { M } from './estado.js';

let lembranca = { aba: '', colunas: new Map() };

/** Esquece a coluna de cada cartão: a ordem mudou. */
export const esquecerColunas = () => { lembranca = { aba: '', colunas: new Map() }; };

/** O primeiro cartão do painel segue na largura toda; em `pai` = lista do Mundo, todos entram. */
export function emColunasMestre(pai) {
  if (!M.larga || M.aba === 'combate' || !pai) return;
  const aba = `${M.camp.id}:${M.aba}`;
  if (lembranca.aba !== aba) lembranca = { aba, colunas: new Map() };
  const primeiro = pai.id === 'painel' ? pai.firstElementChild : null;
  montarColunas(pai, 2, lembranca.colunas, {
    alturaDe: (el) => el.offsetHeight,
    chaveDe: (el) => el.id || el.dataset.cartao,
    ehCartao: (el) => el !== primeiro && el.matches('section.cartao'),
  });
}
