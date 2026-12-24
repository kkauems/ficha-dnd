// Desenhos por cima do mapa: áreas de magia (círculo, quadrado, retângulo, cone, linha) e traço livre.
// Só contas e texto SVG, em quadrados. Sem DOM e sem o estado do mestre: a tela do jogador usa o mesmo.
//
// desenho = { id, t: forma, c: cor, p: [[x, y], …], l? }
//   l: largura da linha em quadrados, ou espessura do traço livre; sem ele, 1
//   circulo: [centro, ponto da borda] · quadrado e retangulo: [canto, canto oposto] · cone e linha: [origem, fim] · livre: o traço

export const FORMAS = { circulo: 'Círculo', quadrado: 'Quadrado', retangulo: 'Retângulo', cone: 'Cone', linha: 'Linha', livre: 'Livre' };
export const CORES = { vermelho: 'Vermelho', azul: 'Azul', verde: 'Verde', roxo: 'Roxo', amarelo: 'Amarelo', branco: 'Branco' };
/** Opções de largura por forma: a da linha é a área da magia (1 quadrado = 1,5 m); a do traço é só o desenho. */
export const LARGURAS = { linha: [1, 2, 3, 4], livre: [1, 2, 3] };
const largura = (t, l) => (l > 1 && LARGURAS[t]?.includes(l) ? { l } : {});
export const MAX_DESENHOS = 60; // cabe com folga no que a sessão ao vivo manda
const MAX_PONTOS = 150;
const PASSO = 0.15; // distância mínima entre pontos do traço livre

const num = (v) => Math.round(Math.min(150, Math.max(-150, v)) * 100) / 100;
const meio = (v) => Math.round(v * 2) / 2; // começa num cruzamento, no meio de um lado ou no centro da casa
const tamanho = ([a, b], [c, d]) => Math.hypot(c - a, d - b);

/** O desenho que sai de um arraste de `de` até `para`, com o tamanho em quadrados inteiros. */
export function formaDoArraste(t, c, de, para, l = 1) {
  const a = de.map(meio);
  const [dx, dy] = [para[0] - a[0], para[1] - a[1]];
  let b;
  if (t === 'circulo') b = [a[0] + Math.max(1, Math.round(Math.hypot(dx, dy))), a[1]];
  else if (t === 'quadrado') {
    const l = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))));
    b = [a[0] + (dx < 0 ? -l : l), a[1] + (dy < 0 ? -l : l)];
  } else if (t === 'retangulo') {
    const lado = (v) => (v < 0 ? -1 : 1) * Math.max(1, Math.round(Math.abs(v)));
    b = [a[0] + lado(dx), a[1] + lado(dy)];
  } else {
    const d = Math.hypot(dx, dy);
    const l = Math.max(1, Math.round(d));
    b = d ? [a[0] + (dx / d) * l, a[1] + (dy / d) * l] : [a[0] + l, a[1]];
  }
  return { t, c, p: [a, b.map(num)], ...largura(t, l) };
}

/** Junta um ponto ao traço livre, se andou o bastante e ainda cabe. */
export function seguirTraco(desenho, ponto) {
  const ultimo = desenho.p.at(-1);
  if (desenho.p.length < MAX_PONTOS && tamanho(ultimo, ponto) >= PASSO) desenho.p.push(ponto.map(num));
}
export const novoTraco = (c, de, l = 1) => ({ t: 'livre', c, p: [de.map(num)], ...largura('livre', l) });

/** Quanto mede a área, em quadrados: raio do círculo, lado do quadrado, comprimento do cone e da linha. */
export function medida({ t, p: [a, b] }) {
  return Math.round(t === 'quadrado' ? Math.abs(b[0] - a[0]) : tamanho(a, b));
}

/** Os dois lados do retângulo ou quadrado, em quadrados. */
export const lados = ({ p: [a, b] }) => [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])].map(Math.round);

/** Cantos do cone e da linha. Cone de 5e: a largura na ponta é igual ao comprimento. A linha tem `l` quadrados de largura. */
function cantos({ t, p: [a, b], l = 1 }) {
  const d = tamanho(a, b) || 1;
  const [nx, ny] = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
  const lado = ([x, y], w) => [num(x + nx * w), num(y + ny * w)];
  return t === 'cone' ? [a, lado(b, d / 2), lado(b, -d / 2)] : [lado(a, l / 2), lado(b, l / 2), lado(b, -l / 2), lado(a, -l / 2)];
}

/** Atributo `d` do path de um desenho. */
export function caminho(desenho) {
  const { t, p } = desenho;
  const [a, b = a] = p;
  if (t === 'circulo') {
    const r = num(tamanho(a, b));
    return `M${num(a[0] - r)} ${a[1]}a${r} ${r} 0 1 0 ${num(2 * r)} 0a${r} ${r} 0 1 0 ${num(-2 * r)} 0z`;
  }
  if (t === 'quadrado' || t === 'retangulo') return `M${a[0]} ${a[1]}H${b[0]}V${b[1]}H${a[0]}z`;
  if (t === 'livre') return `M${p.map((x) => x.join(' ')).join('L')}${p.length === 1 ? 'h0.01' : ''}`;
  return `M${cantos(desenho).map((x) => x.join(' ')).join('L')}z`;
}

/** Retângulo [x0, y0, x1, y1] que envolve o desenho. */
export function caixa(desenho) {
  const { t, p } = desenho;
  let pontos = p;
  if (t === 'circulo') {
    const r = tamanho(p[0], p[1]);
    pontos = [[p[0][0] - r, p[0][1] - r], [p[0][0] + r, p[0][1] + r]];
  } else if (t === 'cone' || t === 'linha') pontos = cantos(desenho);
  const xs = pontos.map((x) => x[0]);
  const ys = pontos.map((x) => x[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** O `alvo` é um traço largo e invisível, para a borracha acertar linhas finas. Só valores conferidos entram no texto. */
export const htmlDesenho = (x) => {
  const d = caminho(x);
  return `<g class="mapa-desenho" data-desenho="${x.id || ''}" data-cor="${x.c}" data-forma="${x.t}" data-l="${x.l || 1}"><path d="${d}"/><path class="alvo" d="${d}"/></g>`;
};

/** O que vem do aparelho ou da rede: só formas e cores conhecidas, números e ids simples. */
export function normalizarDesenhos(lista) {
  if (!Array.isArray(lista)) return [];
  return lista.slice(-MAX_DESENHOS).flatMap((x) => {
    if (!x || !Object.hasOwn(FORMAS, x.t) || !Object.hasOwn(CORES, x.c) || !Array.isArray(x.p)) return [];
    const p = x.p.slice(0, MAX_PONTOS).filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).map((q) => [num(q[0]), num(q[1])]);
    if (p.length < (x.t === 'livre' ? 1 : 2)) return [];
    return [{ id: String(x.id ?? '').replace(/[^a-z0-9]/gi, '').slice(0, 20), t: x.t, c: x.c, p, ...largura(x.t, x.l) }];
  });
}
