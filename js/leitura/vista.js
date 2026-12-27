// Modo de visualização da ficha (a de um jogador, aberta pelo mestre): uma página só, para consultar.
// Não é o app com os botões travados: aqui só existe o que se lê. As partes ficam em vista-partes.js e
// vista-textos.js; tocar num nome sublinhado abre a descrição. O desenho mora em css/leitura.css.
import { ficha } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, $$ } from '../nucleo/utilidades.js';
import { alto, testes, ataques, recursos, magias, companheiros } from './vista-partes.js';
import { caracteristicas, itens, historia } from './vista-textos.js';

/** Uma parte da página. Sem conteúdo, não aparece (nem no índice). */
const parte = (id, nome, html) => ({ id, nome, html: html.trim() });
const secao = (p) => (p.html ? `<section class="vis-parte" id="vis-${p.id}" aria-labelledby="vis-t-${p.id}"><h2 id="vis-t-${p.id}" tabindex="-1">${p.nome}</h2>${p.html}</section>` : '');

export function htmlVista() {
  // No computador, uma coluna para cada grupo; no celular, um embaixo do outro, o que se usa em combate primeiro.
  const colunas = [
    ['agir', [parte('ataques', 'Ataques', ataques()), parte('recursos', 'Recursos', recursos()), parte('magias', 'Magias', magias()), parte('companheiros', 'Companheiros', companheiros())]],
    ['testes', [parte('testes', 'Testes e perícias', testes())]],
    ['sobre', [parte('caracteristicas', 'Características', caracteristicas()), parte('itens', 'Itens', itens()), parte('historia', 'História', historia())]],
  ];
  const indice = colunas.flatMap(([, partes]) => partes).filter((p) => p.html);
  return `
    <article class="vista">
      ${alto()}
      <nav class="tags vis-indice" aria-label="Partes da ficha">${indice.map((p) => `<button type="button" class="tag todas" data-acao="vis-ir" data-parte="${p.id}">${p.nome}</button>`).join('')}</nav>
      <div class="vis-colunas">${colunas.map(([id, partes]) => `<div class="vis-coluna vis-${id}">${partes.map(secao).join('')}</div>`).join('')}</div>
    </article>`;
}

export function desenharVista() {
  $('#conteudo').innerHTML = htmlVista();
  document.title = ficha.nome || 'Ficha';
}

registrar('vis-ir', (alvo) => {
  const titulo = $(`#vis-t-${alvo.dataset.parte}`);
  if (!titulo) return;
  for (const b of $$('.vis-indice .tag')) b.toggleAttribute('aria-current', b === alvo);
  const suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  titulo.closest('section').scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' });
  titulo.focus({ preventScroll: true });
});
