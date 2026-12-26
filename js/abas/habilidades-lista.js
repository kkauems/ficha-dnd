// Cada habilidade da aba Características como cartão de magia: nível, nome, tipo (ação, passiva...), recarga, resumo e anotação.
import { ficha, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { estaRecolhido, chaveDeRecolher, mostrarNivel } from '../magias/lista.js';
import { botaoLivro, usosHab, ajusteUsosHab } from './habilidades-usos.js';
import { TIPOS_HAB, RECARGAS_HAB, FILTROS_HAB, infoHabilidade, passaFiltroHab } from '../nucleo/habilidades.js';

// Filtro ligado na aba (só da tela).
export let filtroHab = '';
registrar('filtrar-hab', (alvo) => { filtroHab = alvo.dataset.filtro; desenhar(); });
/** A busca vai até a habilidade: tira o filtro que a esconde e abre o grupo do tipo dela. */
export function revelarHab(tipo) {
  if (!passaFiltroHab(tipo, filtroHab)) filtroHab = '';
  mostrarNivel(tipo);
}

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

/** Uma habilidade automática (raça, classe ou subclasse), no mesmo cartão das magias: { tipo, html }. */
export function itemHab(chave, nivel, nome, contexto, ehSub, classeUid = '') {
  const info = infoHabilidade(nome);
  const nota = ficha.notasCarac[chave] || '';
  const html = `
    <li class="magia hab">
      <div class="magia-topo">
        <span class="hab-nome">${esc(nome)}</span>
        ${nivel !== null ? `<small class="hab-nivel">Nv ${nivel}</small>` : ''}
        ${botaoLivro(chave, nome, nivel, contexto, classeUid)}
      </div>
      <div class="tags">${seloTipo(info.tipo)}${seloRecarga(info.recarga)}${ehSub ? `<span class="selo-hab">${esc(contexto)}</span>` : ''}</div>
      ${usosHab(chave, nome, nivel, contexto, classeUid)}
      ${info.resumo ? `<p class="hab-resumo">${esc(info.resumo)}</p>` : ''}
      ${nota ? `<p class="hab-resumo nota">${esc(nota)}</p>` : ''}
      <details data-chave="carac-${esc(chave)}">
        <summary>Detalhes${nota ? ' ✎' : ''}</summary>
        <label class="campo"><span>Sua anotação (o que faz, usos, detalhes)</span>
          <textarea data-nota-carac="${esc(chave)}" rows="3">${esc(nota)}</textarea></label>
        ${ajusteUsosHab(chave, nome, classeUid)}
        <p class="dica abaixo"><a href="${esc(linkCaracteristica(nome, contexto))}" target="_blank" rel="noopener">Buscar descrição de ${esc(nome)} ↗</a></p>
      </details>
    </li>`;
  return { tipo: info.tipo, html };
}

const ORDEM_TIPOS = ['A', 'B', 'R', 'E', 'P', 'M'];
const TITULO_GRUPO = { A: 'Ações', B: 'Ações bônus', R: 'Reações', E: 'Ativas', P: 'Passivas', M: 'Escolhas' };

/** Lista agrupada por tipo, com cabeçalho recolhível igual ao dos níveis das magias. Vazia se o filtro esconde tudo. */
export function listaHab(chave, entradas) {
  const lista = entradas.filter((e) => passaFiltroHab(e.tipo, filtroHab));
  const grupos = ORDEM_TIPOS.map((tp) => [tp, lista.filter((e) => e.tipo === tp)]).filter(([, l]) => l.length);
  return grupos.map(([tp, l]) => {
    const rec = estaRecolhido(chave, tp);
    const k = chaveDeRecolher(chave, tp);
    return `
      <li class="subtitulo">
        <span>${TITULO_GRUPO[tp]}</span><small>${l.length}</small>
        <button class="olho" data-acao="recolher-nivel" data-k="${esc(k)}" aria-expanded="${!rec}"
          aria-label="${rec ? 'Mostrar' : 'Recolher'} ${TITULO_GRUPO[tp].toLowerCase()}">${rec ? 'Mostrar' : 'Recolher'}</button>
      </li>${rec ? '' : l.map((e) => e.html).join('')}`;
  }).join('');
}
