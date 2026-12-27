// Ataques de uma ficha de modelo qualquer: na mesma linha, um nome, um bônus (+7) e um dano (1d8+4 cortante),
// em pedaços separados (tabela) ou numa frase ("Machado. +7 para acertar, 1d8+4 cortante").
import { norm } from './geometria.js';

const BONUS = /^[+\-−–]\s?\d{1,2}$/;
const DANO = /^\+?\d{1,2}d\d+/i;
const FRASE = /^(.{2,40}?)[.:,–—-]?\s+([+\-−–]\s?\d{1,2})\s*(?:to hit|para acertar|para atacar|de acerto|no ataque|ataque)?\s*[,;(.|]?\s*(?:hit:|dano:?|damage:?)?\s*(\d{1,2}d\d+.*)$/i;
const sinal = (t) => t.replace(/[−–]/g, '-').replace(/\s/g, '');

/** Devolve [{ celulas: [nome, bônus, dano], nota, i }] e tira esses pedaços da disputa. */
export function lerAtaques(ctx) {
  const saida = [];
  for (const i of [...ctx.vivos]) {
    const m = !ctx.rotulo.has(i) && i.t.match(FRASE);
    if (m) { saida.push({ celulas: [m[1].replace(/^[•\-–]\s*/, '').trim(), sinal(m[2]), m[3].replace(/[).;]+$/, '').trim()], nota: '', i }); ctx.usar(i); }
  }
  for (const b of ctx.vivos.filter((i) => BONUS.test(i.t.trim()))) {
    const linha = ctx.vivos.filter((i) => i.p === b.p && Math.abs(i.y - b.y) <= 4 && i !== b && i.t);
    const nome = linha.filter((i) => i.x < b.x && b.x - i.x < 260 && /\p{L}{2}/u.test(i.t) && !ctx.rotulo.has(i)).sort((x, y) => y.x - x.x)[0];
    const dano = linha.filter((i) => i.x > b.x && i.x - b.x < 200 && DANO.test(i.t.trim())).sort((x, y) => x.x - y.x)[0];
    if (!nome || !dano) continue;
    const depois = linha.filter((i) => i.x > dano.x && i.x - dano.x - dano.w < 90 && !ctx.rotulo.has(i)).sort((x, y) => x.x - y.x);
    // O tipo do dano pode estar na coluna seguinte ("1d8+4" | "cortante").
    const tipo = depois[0] && /^\D{3,14}$/.test(depois[0].t) && !/\p{L}/u.test(dano.t.replace(/\d+d\d+/i, '')) ? ` ${depois[0].t}` : '';
    saida.push({ celulas: [nome.t.trim(), sinal(b.t.trim()), dano.t.trim() + tipo], nota: depois.map((i) => i.t.trim()).slice(tipo ? 1 : 0).join(' · '), i: nome });
    [b, nome, dano, ...depois].forEach((i) => ctx.usar(i));
  }
  // Fora do título "Ataques" também vale, mas a ordem é a da página.
  return saida.filter((a) => norm(a.celulas[0])).sort((a, b) => a.i.p - b.i.p || a.i.y - b.i.y);
}
