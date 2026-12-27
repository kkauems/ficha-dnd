// Desenha uma página da ficha (já montada no HTML) no PDF como texto e formas de verdade:
// letra nítida, texto que dá para selecionar e pesquisar, e campos preenchíveis onde o HTML pede
// (data-pdf-campo e data-pdf-marca). O layout vem pronto do navegador; aqui só se copia o desenho.
import { SANS, SERIFA } from './fontes-pdf.js';

const PT_POR_MM = 72 / 25.4;
const cor = (css) => {
  const [r, g, b, a = 1] = (css.match(/[\d.]+/g) || []).map(Number);
  return a ? [r, g, b] : null;
};

const proporcoes = new Map(); // onde fica a linha de base em cada fonte
function baseDaFonte(estilo) {
  const chave = `${estilo.fontWeight} 100px ${estilo.fontFamily}`;
  if (!proporcoes.has(chave)) {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = chave;
    const m = ctx.measureText('Hg');
    proporcoes.set(chave, m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) || 0.75);
  }
  return proporcoes.get(chave);
}

/** As linhas de um nó de texto, em px da tela. */
function linhasDoNo(no) {
  const faixa = document.createRange();
  const linhas = [];
  let atual = null;
  for (const m of no.data.matchAll(/[^\s]+/g)) {
    faixa.setStart(no, m.index);
    faixa.setEnd(no, m.index + m[0].length);
    for (const r of faixa.getClientRects()) {
      if (!r.width) continue;
      if (atual && Math.abs(atual.y - r.top) < 2 && r.left >= atual.x) {
        atual.texto += ` ${m[0]}`;
        atual.w = r.right - atual.x;
      } else {
        atual = { texto: m[0], x: r.left, y: r.top, w: r.width, h: r.height };
        linhas.push(atual);
      }
      break;
    }
  }
  return linhas;
}

/** Foto recortada como na tela (cover e cantos redondos), em JPEG. */
function recorte(img, w, h, raio) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * 3);
  c.height = Math.round(h * 3);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.beginPath();
  ctx.roundRect(0, 0, c.width, c.height, Math.min(raio * 3, c.width / 2));
  ctx.clip();
  const k = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
  ctx.drawImage(img, (c.width - img.naturalWidth * k) / 2, (c.height - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
  return c.toDataURL('image/jpeg', 0.92);
}

/**
 * `area` diz onde a página entra: canto (x0, y0) em mm e `k`, mm por px da tela.
 * `campos` vem de criarCampos(pdf).
 */
export function desenharPagina(pdf, pagina, campos, { x0, y0, k }) {
  const base = pagina.getBoundingClientRect();
  const X = (px) => x0 + (px - base.left) * k;
  const Y = (px) => y0 + (px - base.top) * k;

  function caixa(el, estilo, r) {
    const raio = Math.min(parseFloat(estilo.borderTopLeftRadius) * (estilo.borderTopLeftRadius.includes('%') ? r.width / 100 : 1) || 0, r.width / 2, r.height / 2);
    const fundo = cor(estilo.backgroundColor);
    if (fundo && el !== pagina) {
      pdf.setFillColor(...fundo);
      pdf.roundedRect(X(r.left), Y(r.top), r.width * k, r.height * k, raio * k, raio * k, 'F');
    }
    const lados = ['Top', 'Right', 'Bottom', 'Left'].map((l) => ({
      w: estilo[`border${l}Style`] === 'none' ? 0 : parseFloat(estilo[`border${l}Width`]) || 0,
      cor: cor(estilo[`border${l}Color`]),
    }));
    const [t, d, b, e] = lados;
    if (lados.every((l) => l.w === t.w && String(l.cor) === String(t.cor))) {
      if (!t.w || !t.cor) return;
      pdf.setDrawColor(...t.cor);
      pdf.setLineWidth(t.w * k);
      const rr = Math.max(0, raio - t.w / 2) * k;
      pdf.roundedRect(X(r.left + t.w / 2), Y(r.top + t.w / 2), (r.width - t.w) * k, (r.height - t.w) * k, rr, rr, 'S');
      return;
    }
    const barra = (l, x, y, w, h) => {
      if (!l.w || !l.cor) return;
      pdf.setFillColor(...l.cor);
      pdf.rect(X(x), Y(y), w * k, h * k, 'F');
    };
    barra(t, r.left, r.top, r.width, t.w);
    barra(b, r.left, r.bottom - b.w, r.width, b.w);
    barra(e, r.left, r.top, e.w, r.height);
    barra(d, r.right - d.w, r.top, d.w, r.height);
  }

  function escrever(no, estilo) {
    const fonte = parseFloat(estilo.fontSize);
    const serifa = !estilo.fontFamily.includes('Alegreya Sans');
    const negrito = serifa || Number(estilo.fontWeight) >= 600;
    pdf.setFont(serifa ? SERIFA : SANS, negrito ? 'bold' : 'normal');
    pdf.setFontSize(fonte * k * PT_POR_MM);
    pdf.setTextColor(...(cor(estilo.color) || [0, 0, 0]));
    const espaco = (parseFloat(estilo.letterSpacing) || 0) * k;
    const baseline = baseDaFonte(estilo);
    for (const l of linhasDoNo(no)) {
      const texto = (estilo.textTransform === 'uppercase' ? l.texto.toLocaleUpperCase('pt-BR') : l.texto).replace(/●/g, '•').replace(/≥/g, '>=');
      const natural = pdf.getTextWidth(texto);
      if (!natural) continue;
      const escala = (l.w * k - espaco * texto.length) / natural;
      pdf.text(texto, X(l.x), Y(l.y + l.h * baseline), { charSpace: espaco, horizontalScale: Math.abs(escala - 1) > 0.01 ? escala : 1 });
    }
  }

  function campo(el, estilo, r) {
    const fonte = parseFloat(estilo.fontSize) * k * PT_POR_MM;
    const varias = el.hasAttribute('data-multi');
    if (r.height < 8 || r.width < 8) return;
    campos.texto(el.dataset.pdfCampo || 'campo', [X(r.left), Y(r.top), r.width * k, r.height * k], {
      valor: el.textContent.trim(), varias, tamanho: varias ? 9 : Math.round(fonte), centro: estilo.textAlign === 'center',
    });
  }

  function andar(el) {
    const estilo = getComputedStyle(el);
    if (estilo.display === 'none' || estilo.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    caixa(el, estilo, r);
    if (el.dataset.pdfCampo !== undefined) { campo(el, estilo, r); return; }
    if (el.tagName === 'IMG') {
      if (el.naturalWidth) pdf.addImage(recorte(el, r.width, r.height, parseFloat(estilo.borderTopLeftRadius) || 0), 'JPEG', X(r.left), Y(r.top), r.width * k, r.height * k);
      return;
    }
    for (const no of el.childNodes) {
      if (no.nodeType === 1) andar(no);
      else if (no.nodeType === 3 && no.data.trim()) escrever(no, estilo);
    }
    if (el.dataset.pdfMarca !== undefined) {
      campos.marca(el.dataset.pdfMarca || 'marca', [X(r.left), Y(r.top), r.width * k], { ligado: el.dataset.marcada === '1', redondo: estilo.borderTopLeftRadius !== '2px' });
    }
  }
  andar(pagina);
}
