// "Incluir páginas com a descrição das magias" ao gerar o PDF: a última escolha, guardada no aparelho.
const CHAVE = 'ficha-dnd:pdf-descricoes';

export function pdfComDescricoes() {
  try { return localStorage.getItem(CHAVE) !== '0'; } catch { return true; }
}

export function guardarPdfComDescricoes(sim) {
  try { localStorage.setItem(CHAVE, sim ? '1' : '0'); } catch { /* sem armazenamento */ }
  globalThis.window?.dispatchEvent?.(new Event('preferencia-mudou'));
}
