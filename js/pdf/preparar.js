// Monta as páginas da ficha numa área (a do PDF ou a do visor de ficha compartilhada): HTML, caber
// no A4, continuação, descrição das magias e rodapé. Usa a ficha aberta (`ficha` de nucleo/estado.js).
import { ficha } from '../nucleo/estado.js';
import { corPapel } from '../nucleo/cor.js';
import { $, $$, esc } from '../nucleo/utilidades.js';
import { carregarDescricoes } from '../magias/descricao.js';
import { htmlImpressao } from './html.js';
import { ajustarPaginas, paginar, itensDescricaoMagias } from './paginas.js';

export async function prepararPaginas(area, { descricoes = true } = {}) {
  area.innerHTML = htmlImpressao();
  area.classList.add('renderizando');
  // As medidas dependem das letras: sem elas carregadas, o texto é medido com a fonte reserva.
  await Promise.all(['400 11px "Alegreya Sans"', '700 11px "Alegreya Sans"', '700 22px "Alegreya"'].map((f) => document.fonts?.load(f).catch(() => null)));
  await Promise.all($$('img', area).map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
  const continuacao = ajustarPaginas(area);
  if (continuacao.length) {
    paginar(area, 'Continuação', continuacao.map((c) => `<section class="pd-desc" data-cont="${c.k}"><h4>${esc(c.titulo)}</h4>${c.html}</section>`));
    const paginas = $$('.im-pagina', area);
    for (const ref of $$('[data-cont-ref]', area)) {
      const alvo = $(`[data-cont="${ref.dataset.contRef}"]`, area);
      const n = paginas.findIndex((pg) => pg.contains(alvo));
      ref.textContent = n >= 0 ? `pág. ${n + 1}` : 'continuação';
    }
  }
  if (descricoes && ficha.magia.lista.some((m) => (m.nome || '').trim())) {
    await carregarDescricoes();
    paginar(area, 'Descrição das magias', itensDescricaoMagias());
  }
  const todas = $$('.im-pagina', area);
  // Em cada página, e não na área: o visor leva só as páginas.
  const cor = corPapel(ficha.cor);
  if (cor) for (const pg of todas) pg.style.setProperty('--pd-cor', cor);
  for (const [k, pg] of todas.entries()) pg.insertAdjacentHTML('beforeend', `<footer class="pd-rodape">${esc(ficha.nome || '')} · pág. ${k + 1} de ${todas.length}</footer>`);
}
