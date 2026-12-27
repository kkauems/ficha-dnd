// Cada habilidade da aba Características como linha: nível, usos e resumo; no detalhe, tipo, recarga, usos e anotação.
import { ficha, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { estaRecolhido, chaveDeRecolher, mostrarNivel } from '../magias/lista.js';
import { linha, juntar, leitura, fimDetalhe, tituloGrupo } from '../nucleo/linha.js';
import { usosHab, usoNaLinha, ajusteUsosHab } from './habilidades-usos.js';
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

export const seloTipo = (tipo) => `<span class="selo">${esc(TIPOS_HAB[tipo] || 'Passiva')}</span>`;
const seloRecarga = (r) => (RECARGAS_HAB[r] ? `<span class="selo">↻ ${RECARGAS_HAB[r]}</span>` : '');

/** Botões de filtro por tipo, com a contagem de cada um. `tipos` são os tipos de todas as habilidades da aba. */
export function barraFiltroHab(tipos) {
  if (!tipos.length) return '';
  const botoes = FILTROS_HAB.map(([id, nome]) => {
    const n = tipos.filter((t) => passaFiltroHab(t, id)).length;
    if (id && !n) return '';
    return `<button type="button" class="tag todas" data-acao="filtrar-hab" data-filtro="${id}" aria-pressed="${filtroHab === id}">${nome} <small>${n}</small></button>`;
  }).join('');
  return `<div class="tags filtro" role="group" aria-label="Filtrar por tipo">${botoes}</div>`;
}

/** Uma habilidade automática (raça, classe ou subclasse) como linha: { tipo, html }. */
export function itemHab(chave, nivel, nome, contexto, ehSub, classeUid = '') {
  const info = infoHabilidade(nome);
  const nota = ficha.notasCarac[chave] || '';
  const uso = usoNaLinha(chave, nome, classeUid);
  const html = linha({
    chave: `carac-${chave}`, nome: esc(nome),
    apoio: juntar(nivel !== null ? `Nv ${nivel}` : '', uso.apoio || (RECARGAS_HAB[info.recarga] ? `↻ ${RECARGAS_HAB[info.recarga]}` : ''), nota.trim() ? 'com anotação' : '', esc(info.resumo || '')),
    acoes: uso.acao,
    corpo: `
      <p class="selos">${seloTipo(info.tipo)}${seloRecarga(info.recarga)}${ehSub ? `<span class="selo">${esc(contexto)}</span>` : ''}</p>
      ${leitura(info.resumo)}
      ${usosHab(chave, nome, nivel, contexto, classeUid)}
      <label class="campo"><span>Sua anotação (o que faz, usos, detalhes)</span>
        <textarea data-nota-carac="${esc(chave)}" rows="3">${esc(nota)}</textarea></label>
      ${ajusteUsosHab(chave, nome, classeUid)}
      ${info.proprio ? '' : fimDetalhe(`<a href="${esc(linkCaracteristica(nome, contexto))}" target="_blank" rel="noopener">Buscar descrição ↗</a>`)}`,
  });
  return { tipo: info.tipo, html };
}

const ORDEM_TIPOS = ['A', 'B', 'R', 'E', 'P', 'M'];
const TITULO_GRUPO = { A: 'Ações', B: 'Ações bônus', R: 'Reações', E: 'Ativas', P: 'Passivas', M: 'Escolhas' };

/** Lista agrupada por tipo, com o mesmo título de recolher dos níveis das magias. Vazia se o filtro esconde tudo. */
export function listaHab(chave, entradas) {
  const lista = entradas.filter((e) => passaFiltroHab(e.tipo, filtroHab));
  const grupos = ORDEM_TIPOS.map((tp) => [tp, lista.filter((e) => e.tipo === tp)]).filter(([, l]) => l.length);
  return grupos.map(([tp, l]) => {
    const aberto = !estaRecolhido(chave, tp);
    return tituloGrupo(`data-acao="recolher-nivel" data-k="${esc(chaveDeRecolher(chave, tp))}"`, TITULO_GRUPO[tp], l.length, aberto) + (aberto ? l.map((e) => e.html).join('') : '');
  }).join('');
}
