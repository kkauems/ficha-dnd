// Importar ficha em PDF: lê o arquivo no próprio aparelho (pdf.js carregado só na hora) e cria um personagem novo.
// PDF com campos preenchíveis (ficha oficial editável) usa os campos; PDF achatado (Canva, impresso) usa o texto por posição.
import { extrairDeTexto } from './extrair-texto.js';
import { extrairDeCampos } from './extrair-campos.js';
import { montarFicha } from './montar.js';
import { fichaEmbutida } from '../pdf/dados-embutidos.js';
import { importarJSON } from '../armazenamento.js';

function carregarScript(src) {
  return new Promise((ok, falha) => {
    if (window.pdfjsLib) return ok();
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => ok();
    el.onerror = () => falha(new Error('sem internet para baixar o leitor de PDF'));
    document.head.appendChild(el);
  });
}

/** Lê o PDF e devolve os dados no formato de extrair-texto.js. */
export async function lerPDF(arquivo) {
  await carregarScript('js/vendor/pdf.min.js');
  const pdfjs = window.pdfjsLib;
  pdfjs.GlobalWorkerOptions.workerSrc = 'js/vendor/pdf.worker.min.js';
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) }).promise;
  const salva = fichaEmbutida((await doc.getMetadata().catch(() => null))?.info?.Keywords);
  if (salva) return { salva };
  const itens = [];
  const campos = {};
  for (let p = 1; p <= doc.numPages; p++) {
    const pagina = await doc.getPage(p);
    const altura = pagina.getViewport({ scale: 1 }).height;
    for (const it of (await pagina.getTextContent()).items) {
      if (!it.str || !it.str.trim()) continue;
      itens.push({ p, t: it.str, x: it.transform[4], y: altura - it.transform[5], w: it.width, h: it.height });
    }
    for (const a of await pagina.getAnnotations()) {
      if (a.subtype !== 'Widget' || !a.fieldName) continue;
      const v = a.checkBox ? a.fieldValue && a.fieldValue !== 'Off' : (Array.isArray(a.fieldValue) ? a.fieldValue.join('\n') : a.fieldValue);
      if (!(a.fieldName in campos) || (v && !campos[a.fieldName])) campos[a.fieldName] = v;
    }
  }
  const preenchidos = Object.values(campos).filter((v) => typeof v === 'string' && v.trim()).length;
  if (preenchidos >= 5) return extrairDeCampos(campos);
  if (!itens.length) throw new Error('este PDF não tem texto (parece uma imagem escaneada)');
  return extrairDeTexto(itens);
}

/** Resultado: { ficha, avisos }; a ficha tem id novo e não sobrescreve nenhum personagem. */
export async function importarPDF(arquivo) {
  const dados = await lerPDF(arquivo);
  // PDF gerado pelo app: a ficha vem inteira, com id novo.
  if (dados.salva) return { ficha: await importarJSON({ text: async () => dados.salva }), avisos: [] };
  if (!dados.nome && !dados.classe && !Object.keys(dados.atr || {}).length) throw new Error('não reconheci a ficha padrão neste PDF');
  return montarFicha(dados);
}
