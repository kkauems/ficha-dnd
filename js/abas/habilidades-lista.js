// Cada habilidade da aba Características como cartão de magia: nível, nome, tipo (ação, passiva...), recarga, resumo e anotação.
import { ficha, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { TIPOS_HAB, RECARGAS_HAB, FILTROS_HAB, infoHabilidade, passaFiltroHab } from '../nucleo/habilidades.js';

// Filtro ligado na aba (só da tela).
export let filtroHab = '';
registrar('filtrar-hab', (alvo) => { filtroHab = alvo.dataset.filtro; desenhar(); });

const linkCaracteristica = (nome, contexto) =>
  `https://www.google.com/search?q=${encodeURIComponent(`${nome.replace(/\s*\(.*\)$/, '')} ${contexto} D&D 5e`)}`;

export const seloTipo = (tipo) => `<span class="selo-hab tipo-${tipo}">${esc(TIPOS_HAB[tipo] || 'Passiva')}</span>`;
const seloRecarga = (r) => (RECARGAS_HAB[r] ? `<span class="selo-hab recarga">↻ ${RECARGAS_HAB[r]}</span>` : '');

/** Botões de filtro por tipo, com a contagem de cada um. `tipos` são os tipos de todas as habilidades da aba. */
export function barraFiltroHab(tipos) {
  if (!tipos.length) return '';
  const botoes = FILTROS_HAB.map(([id, nome]) => {
    const n = tipos.filter((t) => passaFiltroHab(t, id)).length;
    if (id && !n) return '';
    return `<span class="tag todas" role="button" tabindex="0" data-acao="filtrar-hab" data-filtro="${id}" aria-pressed="${filtroHab === id}">${nome} <small>${n}</small></span>`;
  }).join('');
  return `<div class="tags filtro" role="group" aria-label="Filtrar por tipo">${botoes}</div>`;
}

/** Item de uma habilidade automática (raça, classe ou subclasse). Devolve '' se o filtro a esconde. */
export function itemHab(chave, nivel, nome, contexto, ehSub) {
  const info = infoHabilidade(nome);
  if (!passaFiltroHab(info.tipo, filtroHab)) return '';
  const nota = ficha.notasCarac[chave] || '';
  return `
    <li class="carac ${ehSub ? 'da-sub' : ''}">
      <details data-chave="carac-${esc(chave)}">
        <summary>
          ${nivel !== null ? `<small class="carac-nivel">${nivel}</small>` : ''}<span class="carac-nome">${esc(nome)}</span>
          ${seloTipo(info.tipo)}${seloRecarga(info.recarga)}${nota ? '<span class="carac-tem-nota" aria-label="tem anotação">✎</span>' : ''}
          ${info.resumo ? `<span class="carac-resumo">${esc(info.resumo)}</span>` : ''}
        </summary>
        <label class="campo"><span>Sua anotação (o que faz, usos, detalhes)</span>
          <textarea data-nota-carac="${esc(chave)}" rows="3">${esc(nota)}</textarea></label>
        <a href="${esc(linkCaracteristica(nome, contexto))}" target="_blank" rel="noopener">Buscar descrição ↗</a>
      </details>
      ${nota ? `<p class="carac-nota">${esc(nota)}</p>` : ''}
    </li>`;
}
