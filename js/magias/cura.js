// Cura das magias do Livro do Jogador: dados no círculo da própria magia, o que soma por círculo acima e se leva o
// modificador de conjuração.
const CURAS = {
  'cure-wounds': [1, 8, 1, true], 'healing-word': [1, 4, 1, true], 'mass-cure-wounds': [3, 8, 1, true],
  'mass-healing-word': [1, 4, 1, true], 'prayer-of-healing': [2, 8, 1, true],
};

/** Texto dos dados de cura ("2d8+3"), ou '' se o app não conhece a magia. */
export function curaNoCirculo(id, base, circulo, mod) {
  const c = CURAS[id];
  if (!c) return '';
  const [q, faces, porCirculo, soma] = c;
  const dados = `${q + Math.max(0, circulo - base) * porCirculo}d${faces}`;
  return soma && mod ? `${dados}${mod > 0 ? '+' : ''}${mod}` : dados;
}
