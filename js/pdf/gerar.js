// Gera o PDF (html2canvas + jsPDF, baixados só quando preciso) e o entrega: botão "Gerar PDF" em Ajustes.
import { toast } from '../interface.js';
import { ficha, salvarAgora } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, $$, esc, baixarArquivo } from '../nucleo/utilidades.js';
import { carregarDescricoes } from '../magias/descricao.js';
import { htmlImpressao } from './html.js';
import { ajustarPaginas, paginar, itensDescricaoMagias } from './paginas.js';

function carregarScript(src) {
  return new Promise((ok, falha) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => ok();
    el.onerror = () => falha(new Error('sem internet para baixar o gerador de PDF'));
    document.head.appendChild(el);
  });
}

// A fonte embutida do PDF (Helvetica) só tem o alfabeto latino: o resto vira o parecido.
const TROCA_PDF = { '−': '-', '–': '-', '—': '-', '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...', '•': '-', '✦': '*', '★': '*', '→': '->', '←': '<-', '≥': '>=', '≤': '<=' };
const textoPDF = (t) => [...t.normalize('NFC')].map((c) => (c.charCodeAt(0) < 256 ? c : TROCA_PDF[c] ?? '')).join('');

/**
 * Onde está cada linha de texto da página, em px a partir do canto dela.
 * Roda na cópia que o html2canvas desenha, então as posições batem com a imagem.
 */
function linhasDeTexto(pagina) {
  const base = pagina.getBoundingClientRect();
  const doc = pagina.ownerDocument;
  const linhas = [];
  const andar = doc.createTreeWalker(pagina, NodeFilter.SHOW_TEXT);
  const faixa = doc.createRange();
  for (let no = andar.nextNode(); no; no = andar.nextNode()) {
    const pai = no.parentElement;
    if (!pai || !no.data.trim()) continue;
    const estilo = doc.defaultView.getComputedStyle(pai);
    if (estilo.visibility === 'hidden' || Number(estilo.opacity) === 0) continue;
    const fonte = parseFloat(estilo.fontSize) || 12;
    let atual = null;
    for (const m of no.data.matchAll(/\S+/g)) {
      faixa.setStart(no, m.index);
      faixa.setEnd(no, m.index + m[0].length);
      const r = faixa.getClientRects()[0];
      if (!r || !r.width) continue;
      const x = r.left - base.left;
      const y = r.top - base.top;
      if (atual && Math.abs(atual.y - y) < 2 && x >= atual.x) {
        atual.texto += ` ${m[0]}`;
        atual.w = x + r.width - atual.x;
      } else {
        atual = { texto: m[0], x, y, w: r.width, h: r.height, fonte };
        linhas.push(atual);
      }
    }
  }
  return { linhas, largura: base.width, altura: base.height };
}

/** Escreve o texto invisível por cima da imagem: dá para selecionar, copiar e pesquisar. */
function textoInvisivel(pdf, medida, x0, y0, escala) {
  pdf.setFont('helvetica', 'normal');
  for (const l of medida.linhas) {
    const texto = textoPDF(l.texto);
    if (!texto.trim()) continue;
    const tamanho = (l.fonte * escala) / 0.3528; // mm para pt
    pdf.setFontSize(tamanho);
    const natural = pdf.getTextWidth(texto);
    if (!natural) continue;
    pdf.text(texto, x0 + l.x * escala, y0 + (l.y + l.h * 0.8) * escala, {
      renderingMode: 'invisible',
      horizontalScale: (l.w * escala) / natural,
    });
  }
}

/** Desenha cada página da ficha e monta um PDF A4: a imagem da página com o texto selecionável por cima. */
async function gerarPDF({ descricoes = true } = {}) {
  await carregarScript('js/vendor/html2canvas.min.js');
  await carregarScript('js/vendor/jspdf.umd.min.js');
  const area = $('#impressao');
  area.innerHTML = htmlImpressao();
  area.classList.add('renderizando');
  try {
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
    for (const [k, pg] of todas.entries()) pg.insertAdjacentHTML('beforeend', `<footer class="pd-rodape">${esc(ficha.nome || '')} · pág. ${k + 1} de ${todas.length}</footer>`);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const margem = 8;
    const larguraMax = 210 - 2 * margem;
    const alturaMax = 297 - 2 * margem;
    const paginas = $$('.im-pagina', area);
    for (const [k, pagina] of paginas.entries()) {
      let medida = null;
      pagina.dataset.pdfAtual = '1';
      const canvas = await window.html2canvas(pagina, {
        scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: 820,
        onclone: (doc) => { const copia = doc.querySelector('[data-pdf-atual]'); if (copia) medida = linhasDeTexto(copia); },
      });
      delete pagina.dataset.pdfAtual;
      // Se a página cresceu além do A4 (muito texto), ela é reduzida para caber.
      const proporcao = canvas.height / canvas.width;
      let largura = larguraMax;
      let altura = largura * proporcao;
      if (altura > alturaMax) {
        altura = alturaMax;
        largura = altura / proporcao;
      }
      if (k > 0) pdf.addPage();
      const x0 = margem + (larguraMax - largura) / 2;
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', x0, margem, largura, altura);
      if (medida?.largura) textoInvisivel(pdf, medida, x0, margem, largura / medida.largura);
    }
    return pdf.output('blob');
  } finally {
    area.classList.remove('renderizando');
  }
}

/** Compartilha (celular) ou baixa o PDF. Precisa ser chamado direto de um toque. */
async function entregarPDF(arquivo) {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: arquivo.name });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  baixarArquivo(arquivo);
}

let gerandoPDF = false;
async function imprimir() {
  if (gerandoPDF) return;
  gerandoPDF = true;
  salvarAgora(ficha);
  const botao = $('[data-acao="imprimir"]');
  if (botao) { botao.disabled = true; botao.textContent = 'Gerando PDF...'; }
  try {
    const blob = await gerarPDF({ descricoes: $('#pdf-descricoes')?.checked ?? true });
    const nome = `ficha-${(ficha.nome || 'personagem').trim().replace(/[^\p{L}\p{N}_-]+/gu, '-')}.pdf`;
    const arquivo = new File([blob], nome, { type: 'application/pdf' });
    // O compartilhamento do iPhone só abre a partir de um toque, então o PDF pronto vira um botão.
    const acoes = [{ texto: 'Baixar', aoClicar: () => baixarArquivo(arquivo) }];
    if (navigator.canShare?.({ files: [arquivo] })) acoes.unshift({ texto: 'Compartilhar', aoClicar: () => entregarPDF(arquivo) });
    toast('PDF pronto', 'sucesso', { duracao: 15000, acoes });
  } catch (e) {
    toast(`Não consegui gerar o PDF: ${e.message}`, 'erro');
  } finally {
    gerandoPDF = false;
    if (botao) { botao.disabled = false; botao.textContent = 'Gerar PDF'; }
  }
}

registrar('imprimir', () => imprimir());
