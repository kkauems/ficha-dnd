// Máximo de usos de uma habilidade escrito como fórmula em data/habilidades.json (4º campo).
// Formatos: "2"; "prof", "nivel" ou um atributo ("int", "sab"...), com multiplicador ("2int", "5nivel");
// somas ("1+car"); degraus por nível da classe ("1;6:2;15:3" = 1, 2 a partir do nível 6, 3 a partir do 15).
// As criaturas que crescem com o personagem (js/nucleo/criaturas.js) usam as mesmas fórmulas, com mais dois
// valores: "circulo" (do espaço gasto na magia) e "acima" (círculos acima do mínimo dela).

const PARTE = /^(\d*)(prof|nivel|circulo|acima|for|des|con|int|sab|car)?$/;
const DO_CONTEXTO = new Set(['prof', 'nivel', 'circulo', 'acima']);

function parte(texto, ctx) {
  const m = PARTE.exec(texto.trim());
  if (!m || !m[0]) return 0;
  const vezes = m[1] === '' ? 1 : Number(m[1]);
  if (!m[2]) return vezes;
  if (DO_CONTEXTO.has(m[2])) return vezes * (ctx[m[2]] || 0);
  const mod = ctx.mod(m[2]);
  return vezes * (ctx.semMinimo ? mod : Math.max(1, mod)); // usos por atributo são sempre pelo menos 1
}

/** O trecho da fórmula que vale no nível da classe ("2d8;9:3d8" no nível 9 é "3d8"). */
export function degrauDaFormula(formula, nivel) {
  const degraus = String(formula).split(';').map((t) => (t.includes(':') ? t.split(':') : ['0', t]));
  return degraus.reduce((atual, d) => (nivel >= Number(d[0]) ? d : atual), degraus[0])[1];
}

/** Usos da fórmula: ctx = { nivel (da classe), prof, mod(atributo) }. Fórmula vazia vale 0. */
export function calcularUsos(formula, ctx) {
  if (!formula) return 0;
  return degrauDaFormula(formula, ctx.nivel).split('+').reduce((soma, t) => soma + parte(t, ctx), 0);
}
