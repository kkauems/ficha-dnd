// Transforma os pedaços de texto de um PDF em linhas na ordem de leitura. Os livros usam duas
// colunas: cada página é cortada no corredor vazio do meio, quando há um.
import { linhasDe, juntarFragmentos } from './geometria.js';

/** x do corredor entre duas colunas, ou null se a página é de uma coluna só. */
function corredor(itens) {
  if (itens.length < 20) return null;
  const esq = Math.min(...itens.map((i) => i.x));
  const larg = Math.max(...itens.map((i) => i.x + i.w)) - esq;
  let melhor = null;
  for (let x = esq + larg * 0.35; x <= esq + larg * 0.65; x += 2) {
    const cortam = itens.filter((i) => i.x < x - 1 && i.x + i.w > x + 1).length;
    const direita = itens.filter((i) => i.x >= x).length;
    // Só título de página pode atravessar o corredor, e cada lado precisa de texto de verdade.
    if (cortam <= itens.length * 0.03 && direita > itens.length * 0.2 && itens.length - direita > itens.length * 0.2
      && (!melhor || cortam < melhor.cortam)) melhor = { x, cortam };
  }
  return melhor?.x ?? null;
}

/** Rodapé de página ("Título · 21") e número solto. */
const RODAPE = /·\s*\d{1,4}$|^\d{1,4}$/;
const textoDaLinha = (l) => l.map((c) => c.t.replace(/[\u200b\ufeff]/g, '').trim()).join(' ').replace(/\s+/g, ' ').trim();

/** itens: {p, t, x, y, w, h}. Devolve as linhas de texto, coluna por coluna. */
export function linhasEmOrdem(itens) {
  const saida = [];
  for (const p of [...new Set(itens.map((i) => i.p))].sort((a, b) => a - b)) {
    const daPagina = itens.filter((i) => i.p === p);
    const x = corredor(daPagina);
    const colunas = x === null ? [daPagina] : [daPagina.filter((i) => i.x < x), daPagina.filter((i) => i.x >= x)];
    for (const col of colunas) saida.push(...linhasDe(juntarFragmentos(col)).map(textoDaLinha).filter((l) => l && !RODAPE.test(l)));
  }
  return saida;
}
