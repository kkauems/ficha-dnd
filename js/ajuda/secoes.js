// Peças da explicação das páginas, usadas pela janela do "?" e pela aba Ajuda.
import { esc } from '../nucleo/utilidades.js';

export const itens = (lista) => `<dl class="ajuda-itens">${lista.map(([nome, texto]) => `<dt>${esc(nome)}</dt><dd>${esc(texto)}</dd>`).join('')}</dl>`;

export const bloco = (titulo, corpo, chave) => `<details class="guia-secao"${chave ? ` data-chave="${chave}"` : ''}><summary>${esc(titulo)}</summary><div class="guia-corpo">${corpo}</div></details>`;

/** Todas as páginas (menos `excetoId`) recolhidas, cada uma com o botão de ir até ela. */
export const blocosPaginas = (textos, excetoId, en) => Object.entries(textos.PAGINAS).filter(([k]) => k !== excetoId).map(([k, [n, r, p]]) => bloco(n,
  `<p class="dica">${esc(r)}</p>${itens(p)}<button type="button" class="botao largo" data-acao="ajuda-ir" data-pagina="${k}">${en ? 'Go to this page' : 'Ir para esta página'}</button>`, `ajuda-${k}`)).join('');
