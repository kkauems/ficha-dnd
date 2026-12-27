// Importar ficha em PDF: lê o arquivo no próprio aparelho (pdf.js carregado só na hora) e cria um personagem novo.
// Aqui o PDF vira pedaços de texto e campos com posição; quem entende o que é cada um é js/importar/interpretar.js.
import { interpretar } from './interpretar.js';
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

/** O que está escrito dentro de um campo preenchível, com o lugar dele na página (o valor pode ter várias linhas). */
function doCampo(a, p, altura) {
  const [x0, y0, x1, y1] = a.rect;
  const base = { p, x: x0, w: x1 - x0, campo: a.fieldName, dica: a.alternativeText || '' };
  if (a.checkBox || a.radioButton) return { ...base, y: altura - y0 - 2, h: y1 - y0, marcado: Boolean(a.fieldValue && a.fieldValue !== 'Off' && (!a.radioButton || a.fieldValue === a.buttonValue)) };
  const t = Array.isArray(a.fieldValue) ? a.fieldValue.join('\n') : a.fieldValue;
  // Texto de uma linha fica no meio do campo; o de várias começa no alto.
  const alto = y1 - y0;
  return { ...base, t: typeof t === 'string' ? t.trim() : '', y: altura - y1 + (alto > 40 ? 11 : alto / 2 + 3), h: 9 };
}

/** Tudo o que há no PDF: `itens` (texto impresso com posição) e `campos` (preenchíveis, também com posição). */
export async function coletar(doc) {
  const itens = [];
  const campos = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const pagina = await doc.getPage(p);
    const altura = pagina.getViewport({ scale: 1 }).height;
    for (const it of (await pagina.getTextContent()).items) {
      if (!it.str || !it.str.trim()) continue;
      itens.push({ p, t: it.str, x: it.transform[4], y: altura - it.transform[5], w: it.width, h: it.height, f: it.fontName });
    }
    for (const a of await pagina.getAnnotations()) if (a.subtype === 'Widget' && a.fieldName) campos.push(doCampo(a, p, altura));
  }
  return { itens, campos };
}

/** Abre o PDF. Devolve { salva } (ficha gerada pelo app) ou { itens, campos }. */
export async function lerPDF(arquivo) {
  await carregarScript('js/vendor/pdf.min.js');
  const pdfjs = window.pdfjsLib;
  pdfjs.GlobalWorkerOptions.workerSrc = 'js/vendor/pdf.worker.min.js';
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) }).promise;
  const salva = fichaEmbutida((await doc.getMetadata().catch(() => null))?.info?.Keywords);
  return salva ? { salva } : coletar(doc);
}

/**
 * Resultado: { ficha }; a ficha tem id novo e não sobrescreve nenhum personagem. Vem null quando a pessoa
 * desiste na conferência (js/importar/conferir.js), por onde passa toda ficha que não foi gerada pelo app.
 * Com `aceitaMonstros` (modo mestre), um PDF de monstros devolve { monstros }.
 */
export async function importarPDF(arquivo, { aceitaMonstros = false } = {}) {
  const lido = await lerPDF(arquivo);
  // PDF gerado pelo app: a ficha vem inteira, com id novo.
  if (lido.salva) return { ficha: await importarJSON({ text: async () => lido.salva }) };
  if (!lido.itens.length && !lido.campos.some((c) => c.t)) throw new ErroApp('este PDF é só imagem (escaneado ou foto). O app só lê PDF com texto');
  const dados = interpretar(lido);
  const monstros = dados.personagem ? [] : lerMonstros(linhasEmOrdem(lido.itens));
  if (monstros.length) {
    if (aceitaMonstros) return { monstros };
    throw new ErroApp('este PDF é de um monstro. No modo mestre, use Enviar ficha em + Criatura');
  }
  if (dados.lidos < 3) throw new ErroApp('não reconheci uma ficha de personagem preenchida neste PDF');
  return { ficha: await (await import('./conferir.js')).conferirFicha(dados) };
}
