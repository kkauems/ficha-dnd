// Gera o PDF (jsPDF e fontes, baixados só quando preciso) e o entrega: botão "Gerar PDF" em Ajustes.
import { embutirFicha } from './dados-embutidos.js';
import { toast } from '../interface.js';
import { ficha, definirFicha, salvarAgora } from '../nucleo/estado.js';
import { carregarDescricoes } from '../magias/descricao.js';
import { registrar } from '../nucleo/acoes.js';
import { $, $$, baixarArquivo } from '../nucleo/utilidades.js';
import { prepararPaginas } from './preparar.js';
import { registrarFontes } from './fontes-pdf.js';
import { criarCampos } from './campos.js';
import { desenharPagina } from './vetor.js';
import { ErroApp, SEM_INTERNET } from '../nucleo/erros.js';
import { avisarErro } from '../ui/erros.js';

function carregarScript(src) {
  return new Promise((ok, falha) => {
    if (window.jspdf) return ok();
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => ok();
    el.onerror = () => { el.remove(); falha(new ErroApp(SEM_INTERNET)); };
    document.head.appendChild(el);
  });
}

/**
 * Desenha cada página da ficha num PDF A4 com texto de verdade e campos preenchíveis (vetor.js).
 * `outra`: ficha de outra pessoa; só fica no lugar da aberta enquanto as páginas são montadas.
 */
async function gerarPDF({ descricoes = true, outra = null } = {}) {
  await carregarScript('js/vendor/jspdf.umd.min.js');
  const area = $('#impressao');
  try {
    if (outra) {
      if (descricoes) await carregarDescricoes(); // antes da troca, para ela durar o mínimo
      const aberta = ficha;
      try {
        definirFicha(outra);
        await prepararPaginas(area, { descricoes });
      } finally {
        definirFicha(aberta);
      }
    } else await prepararPaginas(area, { descricoes });
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' }); // sem compress: ele estraga o dicionário dos campos
    await registrarFontes(pdf);
    const campos = criarCampos(pdf);
    const margem = 8;
    const larguraMax = 210 - 2 * margem;
    const alturaMax = 297 - 2 * margem;
    for (const [n, pagina] of $$('.im-pagina', area).entries()) {
      if (n > 0) pdf.addPage();
      const { width, height } = pagina.getBoundingClientRect();
      // Se a página cresceu além do A4 (muito texto), ela é reduzida para caber.
      const k = Math.min(larguraMax / width, alturaMax / height);
      desenharPagina(pdf, pagina, campos, { x0: margem + (larguraMax - width * k) / 2, y0: margem, k });
    }
    pdf.setProperties({ keywords: embutirFicha(outra || ficha, { descricoes }) });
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
/** Gera e oferece o PDF; `botao` fica desligado enquanto isso. */
async function oferecerPDF(botao, { descricoes = true, outra = null } = {}) {
  if (gerandoPDF) return;
  gerandoPDF = true;
  const rotulo = botao?.textContent;
  if (botao) { botao.disabled = true; botao.textContent = 'Gerando PDF...'; }
  try {
    const dona = outra || ficha;
    const blob = await gerarPDF({ descricoes, outra });
    const nome = `ficha-${(dona.nome || 'personagem').trim().replace(/[^\p{L}\p{N}_-]+/gu, '-')}.pdf`;
    const arquivo = new File([blob], nome, { type: 'application/pdf' });
    // O compartilhamento do iPhone só abre a partir de um toque, então o PDF pronto vira um botão.
    const acoes = [{ texto: 'Baixar', aoClicar: () => baixarArquivo(arquivo) }];
    if (navigator.canShare?.({ files: [arquivo] })) acoes.unshift({ texto: 'Compartilhar', aoClicar: () => entregarPDF(arquivo) });
    toast('PDF pronto', 'sucesso', { duracao: 15000, acoes });
  } catch (e) {
    avisarErro('gerar o PDF', e, { tentar: () => oferecerPDF(botao, { descricoes, outra }) });
  } finally {
    gerandoPDF = false;
    if (botao) { botao.disabled = false; botao.textContent = rotulo; }
  }
}

/** PDF de uma ficha recebida (visor do mestre). */
export const imprimirOutra = (outra, botao) => oferecerPDF(botao, { outra });

registrar('imprimir', (botao) => {
  salvarAgora(ficha);
  return oferecerPDF(botao, { descricoes: $('#pdf-descricoes')?.checked ?? true });
});
