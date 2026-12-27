// Moedas de uma ficha de modelo qualquer: "45 po, 12 pp", "PO: 45" ou a sigla com o número ao lado.
// PP é prata em português e platina em inglês: quem decide é a presença de siglas que só existem em inglês.
import { norm } from './geometria.js';
import { MOEDAS_PT, MOEDAS_EN } from './rotulos-gerais.js';
import { vizinhos, votar } from './localizar.js';

const LISTA = /^(?:\s*(?:e|and|,|;|\||•)?\s*[\d.]+\s*(?:pc|pp|pe|po|pl|cp|sp|ep|gp)\b\.?)+\s*$/i;
const INVERSA = /^(?:\s*[,;|•]?\s*(?:pc|pp|pe|po|pl|cp|sp|ep|gp)\s*:?\s*[\d.]+)+\s*$/i;
const valor = (t) => Number(String(t).replace(/\./g, ''));

export function lerMoedas(ctx, d) {
  const siglas = ctx.vivos.filter((i) => !i.campo && /^(pc|pp|pe|po|pl|cp|sp|ep|gp)$/.test(norm(i.t)) && i.t === i.t.toUpperCase());
  const linhas = ctx.vivos.filter((i) => LISTA.test(i.t) || INVERSA.test(i.t));
  const ingles = [...siglas, ...linhas].some((i) => /\b(cp|sp|ep|gp)\b/i.test(i.t));
  const mapa = ingles ? MOEDAS_EN : MOEDAS_PT;
  const por = (sigla, n) => { const id = mapa[sigla.toLowerCase()]; if (id && Number.isFinite(n)) d.moedas[id] ??= n; };
  for (const i of linhas) {
    if (LISTA.test(i.t)) for (const m of i.t.matchAll(/([\d.]+)\s*([a-z]{2})\b/gi)) por(m[2], valor(m[1]));
    else for (const m of i.t.matchAll(/([a-z]{2})\s*:?\s*([\d.]+)/gi)) por(m[1], valor(m[2]));
    ctx.usar(i);
  }
  const ehSigla = new Set(siglas);
  const ler = (r, lado) => {
    const n = vizinhos(r, ctx.vivos, lado, 40)[0];
    return n && !ehSigla.has(n.i) && /^\d[\d.]*$/.test(n.i.t) ? { v: valor(n.i.t), usados: [n.i], dist: n.dist } : null;
  };
  if (siglas.length < 2) return;
  for (const { r, v, usados } of votar(siglas, ler).lista) { por(norm(r.t), v); usados.forEach((u) => ctx.usar(u)); }
  siglas.forEach((i) => ctx.usar(i));
}
