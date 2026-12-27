// Monta as páginas da ficha numa área (a do PDF, a do visor ou a prévia no Grupo do mestre): HTML, caber
// no A4, continuação, descrição das magias e rodapé. Usa a ficha aberta (`ficha` de nucleo/estado.js).
import { normalizar } from '../armazenamento.js';
import { ficha, definirFicha } from '../nucleo/estado.js';
import { corPapel } from '../nucleo/cor.js';
import { $, $$, esc } from '../nucleo/utilidades.js';
import { carregarDescricoes } from '../magias/descricao.js';
import { htmlImpressao } from './html.js';
import { ajustarPaginas, paginar, itensDescricaoMagias } from './paginas.js';

/** As medidas dependem das letras: sem elas carregadas, o texto é medido com a fonte reserva. */
const carregarLetras = () => Promise.all(['400 11px "Alegreya Sans"', '700 11px "Alegreya Sans"', '700 22px "Alegreya"'].map((f) => document.fonts?.load(f).catch(() => null)));

/** Leva para páginas de continuação o texto que não coube no A4. */
function caber(area) {
  const continuacao = ajustarPaginas(area);
  if (!continuacao.length) return;
  paginar(area, 'Continuação', continuacao.map((c) => `<section class="pd-desc" data-cont="${c.k}"><h4>${esc(c.titulo)}</h4>${c.html}</section>`));
  const paginas = $$('.im-pagina', area);
  for (const ref of $$('[data-cont-ref]', area)) {
    const alvo = $(`[data-cont="${ref.dataset.contRef}"]`, area);
    const n = paginas.findIndex((pg) => pg.contains(alvo));
    ref.textContent = n >= 0 ? `pág. ${n + 1}` : 'continuação';
  }
}

/** Cor e rodapé, quando já se sabe quantas páginas são. */
function acabar(area) {
  const todas = $$('.im-pagina', area);
  // Em cada página, e não na área: o visor leva só as páginas.
  const cor = corPapel(ficha.cor);
  if (cor) for (const pg of todas) pg.style.setProperty('--pd-cor', cor);
  for (const [k, pg] of todas.entries()) pg.insertAdjacentHTML('beforeend', `<footer class="pd-rodape">${esc(ficha.nome || '')} · pág. ${k + 1} de ${todas.length}</footer>`);
}

export async function prepararPaginas(area, { descricoes = true } = {}) {
  area.innerHTML = htmlImpressao();
  area.classList.add('renderizando');
  await carregarLetras();
  await Promise.all($$('img', area).map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
  caber(area);
  if (descricoes && ficha.magia.lista.some((m) => (m.nome || '').trim())) {
    await carregarDescricoes();
    paginar(area, 'Descrição das magias', itensDescricaoMagias());
  }
  acabar(area);
}

/**
 * As páginas de uma ficha recebida, sem a foto. O PDF desenha sempre `ficha`, então ela é trocada só durante o
 * desenho, sem nenhuma espera no meio: nada mais do app (gravar, sincronizar) chega a ver a ficha de fora.
 */
export async function paginasDe(dados) {
  await carregarLetras();
  const visita = normalizar(structuredClone(dados));
  visita.historia.foto = '';
  const original = ficha;
  const area = document.createElement('div'); // área própria: a do PDF pode estar em uso
  area.className = 'impressao renderizando';
  document.body.append(area);
  try {
    definirFicha(visita);
    area.innerHTML = htmlImpressao();
    caber(area);
    acabar(area);
    return $$('.im-pagina', area);
  } finally {
    definirFicha(original);
    area.remove();
  }
}
