// Importar ficha em PDF: lê o arquivo no próprio aparelho (pdf.js carregado só na hora) e cria um personagem novo.
// PDF com campos preenchíveis (ficha oficial editável) usa os campos; PDF achatado (Canva, impresso) usa o texto por posição.
import { extrairDeTexto } from './extrair-texto.js';
import { extrairDeCampos } from './extrair-campos.js';
import { montarFicha } from './montar.js';
import { linhasEmOrdem } from './monstro-linhas.js';
import { lerMonstros } from './monstro.js';
import { fichaEmbutida } from '../pdf/dados-embutidos.js';
import { importarJSON } from '../armazenamento.js';
import { ErroApp, SEM_INTERNET } from '../nucleo/erros.js';

function carregarScript(src) {
  return new Promise((ok, falha) => {
    if (window.pdfjsLib) return ok();
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => ok();
    el.onerror = () => { el.remove(); falha(new ErroApp(SEM_INTERNET)); };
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
  if (!itens.length) throw new ErroApp('este PDF é só imagem (escaneado ou foto). O app só lê PDF com texto');
  // Ficha de personagem tem o campo do nome; bloco de monstro, não.
  const personagem = itens.some((i) => /^(nome do personagem|character name)$/i.test(i.t.trim()));
  const monstros = personagem ? [] : lerMonstros(linhasEmOrdem(itens));
  if (monstros.length) return { monstros };
  return extrairDeTexto(itens);
}

/**
 * Resultado: { ficha, avisos }; a ficha tem id novo e não sobrescreve nenhum personagem.
 * Com `aceitaMonstros` (modo mestre), um PDF de monstros devolve { monstros }.
 */
export async function importarPDF(arquivo, { aceitaMonstros = false } = {}) {
  const dados = await lerPDF(arquivo);
  if (dados.monstros) {
    if (aceitaMonstros) return { monstros: dados.monstros };
    throw new ErroApp('este PDF é de um monstro. No modo mestre, use Enviar ficha em + Criatura');
  }
  // PDF gerado pelo app: a ficha vem inteira, com id novo.
  if (dados.salva) return { ficha: await importarJSON({ text: async () => dados.salva }), avisos: [] };
  if (!dados.nome && !dados.classe && !Object.keys(dados.atr || {}).length) throw new ErroApp('não reconheci a ficha padrão neste PDF');
  return montarFicha(dados);
}
