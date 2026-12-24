// Mapa quadriculado: tamanho, peças, distância, névoa e a versão que os jogadores podem receber.
// Só regras, sem DOM e sem o estado do mestre: a tela do jogador usa as mesmas.
//
// mapa = { col, lin, fundo, nevoa, pecas, desenhos }
//   fundo: id da imagem guardada no aparelho (js/mapa/imagem.js), ou vazio
//   nevoa: null (desligada) ou um texto de col × lin caracteres, linha a linha; "1" é quadrado revelado
//   pecas: { [uid do combatente]: [x, y, lado] }, em quadrados, a partir do canto de cima
//   desenhos: áreas de magia e traços por cima do mapa (desenhos.js)

import { caixa, normalizarDesenhos } from './desenhos.js';

export const MIN = 5;
export const MAX = 60;
const METROS = 1.5; // cada quadrado

const entre = (v, a, b) => Math.min(b, Math.max(a, v));
const inteiro = (v, padrao) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.round(Number(v)) : padrao);

export const novoMapa = (col = 24, lin = 16) => ({ col, lin, fundo: '', nevoa: null, pecas: {}, desenhos: [] });

export function normalizarMapa(m) {
  if (!m || typeof m !== 'object') return null;
  const col = entre(inteiro(m.col, 24), MIN, MAX);
  const lin = entre(inteiro(m.lin, 16), MIN, MAX);
  const mapa = { ...novoMapa(col, lin), fundo: String(m.fundo ?? '') };
  if (typeof m.nevoa === 'string' && m.nevoa.length === col * lin && /^[01]*$/.test(m.nevoa)) mapa.nevoa = m.nevoa;
  mapa.desenhos = normalizarDesenhos(m.desenhos);
  for (const [uid, p] of Object.entries(m.pecas || {})) {
    if (Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]))) colocar(mapa, uid, Number(p[0]), Number(p[1]), entre(inteiro(p[2], 1), 1, 4));
  }
  return mapa;
}

/** Quantos quadrados de lado ocupa uma criatura do tamanho dado (monstros.json, `tam`). */
export const ladoDoTamanho = (tam) => ({ Grande: 2, Enorme: 3, Imenso: 4 }[tam] || 1);

// ---- peças ----
/** Põe ou move a peça, sem deixar sair do mapa. */
export function colocar(mapa, uid, x, y, lado = mapa.pecas[uid]?.[2] || 1) {
  mapa.pecas[uid] = [entre(Math.round(x), 0, mapa.col - lado), entre(Math.round(y), 0, mapa.lin - lado), lado];
}
export function tirarSemDono(mapa, lista) {
  const uids = new Set(lista.map((x) => x.uid));
  for (const uid of Object.keys(mapa.pecas)) if (!uids.has(uid)) delete mapa.pecas[uid];
}
const livre = (mapa, lado, x, y) => Object.values(mapa.pecas).every(([a, b, l]) => x + lado <= a || a + l <= x || y + lado <= b || b + l <= y);

/** O lugar livre mais perto de `de`. Mapa cheio: devolve o próprio `de`. */
export function vagaLivre(mapa, lado, de) {
  let melhor = null;
  for (let y = 0; y <= mapa.lin - lado; y++) {
    for (let x = 0; x <= mapa.col - lado; x++) {
      if (!livre(mapa, lado, x, y)) continue;
      const d = Math.hypot(x - de[0], y - de[1]);
      if (!melhor || d < melhor.d) melhor = { d, x, y };
    }
  }
  return melhor ? [melhor.x, melhor.y] : de;
}

/** Põe no mapa quem ainda não está: personagens à esquerda, inimigos à direita. */
export function porTodos(mapa, lista, ladoDe = () => 1) {
  const meio = Math.floor(mapa.lin / 2);
  for (const x of lista) {
    if (mapa.pecas[x.uid]) continue;
    const lado = Math.min(ladoDe(x), mapa.col, mapa.lin);
    const de = [x.tipo === 'pj' ? Math.floor(mapa.col / 5) : Math.floor((mapa.col * 3) / 4), meio];
    colocar(mapa, x.uid, ...vagaLivre(mapa, lado, de), lado);
  }
}

// ---- distância ----
/** Em quadrados; a diagonal conta como um (regra básica do Livro do Jogador). */
export const distancia = ([x, y], [a, b]) => Math.max(Math.abs(x - a), Math.abs(y - b));
export const metros = (quadrados) => `${(quadrados * METROS).toLocaleString('pt-BR')} m`;

/** Peças com o centro dentro do círculo. centro em quadrados (com fração), raio em quadrados. */
export function noCirculo(mapa, [cx, cy], raio) {
  return Object.entries(mapa.pecas).filter(([, [x, y, l]]) => Math.hypot(x + l / 2 - cx, y + l / 2 - cy) <= raio + 1e-6).map(([uid]) => uid);
}

// ---- névoa ----
export function ligarNevoa(mapa) { mapa.nevoa = '0'.repeat(mapa.col * mapa.lin); }
export const coberto = (mapa, x, y) => mapa.nevoa !== null && mapa.nevoa[y * mapa.col + x] !== '1';

/** Revela (ou cobre) o retângulo entre dois quadrados, em qualquer sentido. */
export function pintarNevoa(mapa, [x0, y0], [x1, y1], revelar) {
  if (mapa.nevoa === null) return;
  const n = [...mapa.nevoa];
  const [ax, bx] = [Math.max(0, Math.min(x0, x1)), Math.min(mapa.col - 1, Math.max(x0, x1))];
  const [ay, by] = [Math.max(0, Math.min(y0, y1)), Math.min(mapa.lin - 1, Math.max(y0, y1))];
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) n[y * mapa.col + x] = revelar ? '1' : '0';
  mapa.nevoa = n.join('');
}

/** Desenho (atributo `d` de um path em quadrados) das partes cobertas. */
export function caminhoNevoa(mapa) {
  if (mapa.nevoa === null) return '';
  let d = '';
  for (let y = 0; y < mapa.lin; y++) {
    for (let x = 0; x < mapa.col; x++) {
      if (!coberto(mapa, x, y)) continue;
      const de = x;
      while (x < mapa.col && coberto(mapa, x, y)) x++;
      d += `M${de} ${y}h${x - de}v1h-${x - de}z`;
    }
  }
  return d;
}

/** Muda o tamanho sem perder o que foi revelado; quadrado novo entra coberto. */
export function redimensionar(mapa, col, lin) {
  const c = entre(inteiro(col, mapa.col), MIN, MAX);
  const l = entre(inteiro(lin, mapa.lin), MIN, MAX);
  if (mapa.nevoa !== null) {
    let n = '';
    for (let y = 0; y < l; y++) for (let x = 0; x < c; x++) n += x < mapa.col && y < mapa.lin && !coberto(mapa, x, y) ? '1' : '0';
    mapa.nevoa = n;
  }
  mapa.col = c;
  mapa.lin = l;
  // Peça que ficaria em cima de outra vai para o lugar livre mais perto.
  const antigas = Object.entries(mapa.pecas);
  mapa.pecas = {};
  for (const [uid, [x, y, lado = 1]] of antigas) {
    const dentro = [entre(x, 0, mapa.col - lado), entre(y, 0, mapa.lin - lado)];
    colocar(mapa, uid, ...(livre(mapa, lado, ...dentro) ? dentro : vagaLivre(mapa, lado, dentro)), lado);
  }
}

/** Há quadrado revelado dentro do retângulo [x0, y0, x1, y1]? */
function algoAVista(mapa, [x0, y0, x1, y1]) {
  if (mapa.nevoa === null) return true;
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(mapa.lin, Math.ceil(y1)); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(mapa.col, Math.ceil(x1)); x++) if (!coberto(mapa, x, y)) return true;
  }
  return false;
}

/**
 * O que pode sair do aparelho do mestre: sem peças ocultas, sem desenho todo na névoa, sem inimigo que está inteiro na névoa e sem quem já
 * saiu do combate. Personagem e aliado aparecem mesmo na névoa. `fundo` diz só se há imagem: ela vai já pintada (imagemPublica).
 */
export function mapaPublico(mapa, lista) {
  if (!mapa) return null;
  const pecas = {};
  for (const x of lista) {
    const p = mapa.pecas[x.uid];
    if (!p || x.oculto) continue;
    const [a, b, l] = p;
    let visivel = x.tipo === 'pj' || Boolean(x.aliado);
    for (let i = 0; i < l && !visivel; i++) for (let j = 0; j < l && !visivel; j++) visivel = !coberto(mapa, a + i, b + j);
    if (visivel) pecas[x.uid] = [...p];
  }
  const desenhos = (mapa.desenhos || []).filter((d) => algoAVista(mapa, caixa(d)));
  return { col: mapa.col, lin: mapa.lin, fundo: Boolean(mapa.fundo), nevoa: mapa.nevoa, pecas, desenhos };
}
