// Máximo de usos de uma habilidade escrito como fórmula em data/habilidades.json (4º campo).
// Formatos: "2"; "prof", "nivel" ou um atributo ("int", "sab"...), com multiplicador ("2int", "5nivel");
// somas ("1+car"); degraus por nível da classe ("1;6:2;15:3" = 1, 2 a partir do nível 6, 3 a partir do 15).

const PARTE = /^(\d*)(prof|nivel|for|des|con|int|sab|car)?$/;

function parte(texto, ctx) {
  const m = PARTE.exec(texto.trim());
  if (!m || !m[0]) return 0;
  const vezes = m[1] === '' ? 1 : Number(m[1]);
  if (!m[2]) return vezes;
  if (m[2] === 'prof' || m[2] === 'nivel') return vezes * ctx[m[2]];
  return vezes * Math.max(1, ctx.mod(m[2])); // usos por atributo são sempre pelo menos 1
}

/** Usos da fórmula: ctx = { nivel (da classe), prof, mod(atributo) }. Fórmula vazia vale 0. */
export function calcularUsos(formula, ctx) {
  if (!formula) return 0;
  const degraus = String(formula).split(';').map((t) => (t.includes(':') ? t.split(':') : ['0', t]));
  const [, valor] = degraus.reduce((atual, d) => (ctx.nivel >= Number(d[0]) ? d : atual), degraus[0]);
  return valor.split('+').reduce((soma, t) => soma + parte(t, ctx), 0);
}
