// Funções de texto com posição usadas para ler PDFs: normalizar, juntar pedaços e montar linhas.
export const norm = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim();
export const ehNumero = (t) => /^[+\-−]?\d{1,3}$/.test(String(t).trim());
export const numero = (t) => Number(String(t).trim().replace('−', '-').replace('+', ''));

const ruido = (t) => /_{3,}/.test(t) || /^TM\s*&|Wizards of the Coast/i.test(t);

/** O PDF costuma partir cada palavra (ou até pedaços dela) num item; junta os da mesma linha. */
export function juntarFragmentos(brutos) {
  const itens = brutos.filter((i) => i.t && i.t.trim() && !ruido(i.t))
    .map((i) => ({ ...i }))
    .sort((a, b) => a.p - b.p || a.y - b.y || a.x - b.x);
  const saida = [];
  const usados = new Set();
  for (const it of itens) {
    if (usados.has(it)) continue;
    let atual = it;
    for (const o of itens) {
      if (o === it || usados.has(o) || o.p !== it.p || Math.abs(o.y - it.y) > 1.2 || Math.abs(o.h - it.h) > 1.5) continue;
      const fim = atual.x + atual.w;
      const folga = o.x - fim;
      if (folga < -1 || folga > 9) continue;
      if (folga >= 0.8 && (ehNumero(o.t) || ehNumero(atual.t))) continue;
      // `corte`: onde a letra muda no meio da linha (o nome em negrito de uma característica, por exemplo).
      const corte = atual.corte ?? (o.f && atual.f && o.f !== atual.f ? atual.t.length : undefined);
      atual = { ...atual, t: atual.t + (folga < 0.8 ? '' : ' ') + o.t, w: o.x + o.w - atual.x, corte };
      usados.add(o);
    }
    usados.add(it);
    saida.push(atual);
  }
  return saida;
}

/** Agrupa itens em linhas (de cima para baixo), cada uma ordenada da esquerda para a direita. */
export function linhasDe(itens) {
  const ord = [...itens].sort((a, b) => a.y - b.y || a.x - b.x);
  const linhas = [];
  for (const it of ord) {
    const ult = linhas[linhas.length - 1];
    if (ult && Math.abs(it.y - ult.y) <= 2.5) ult.itens.push(it);
    else linhas.push({ y: it.y, itens: [it] });
  }
  return linhas.map((l) => l.itens.sort((a, b) => a.x - b.x));
}

/** Texto de uma caixa: linhas curtas viram quebra de linha, linhas cheias continuam a frase. */
export function textoDe(itens) {
  const linhas = linhasDe(itens);
  if (!linhas.length) return '';
  const info = linhas.map((l) => ({
    txt: l.map((c, i) => (i ? (c.x - l[i - 1].x - l[i - 1].w > 40 ? ' — ' : ' ') : '') + c.t.trim()).join(''),
    larg: l.reduce((s, c) => s + c.w, 0),
    y: l[0].y,
  }));
  const max = Math.max(...info.map((i) => i.larg));
  const passos = info.slice(1).map((l, i) => l.y - info[i].y);
  const normal = passos.length ? [...passos].sort((a, b) => a - b)[Math.floor(passos.length / 2)] : 0;
  let out = info[0].txt;
  for (let i = 1; i < info.length; i++) {
    const ant = info[i - 1];
    const vazio = normal && info[i].y - ant.y > normal * 1.7;
    const cheia = ant.larg >= max * 0.82 && !/[.:!?]$/.test(ant.txt) && !ant.txt.includes(' — ');
    out += (vazio ? '\n\n' : cheia ? ' ' : '\n') + info[i].txt;
  }
  return out.trim();
}
