// Favoritos da Mesa: chaves "tipo:id" guardadas em ficha.favoritos, na ordem em que foram fixadas.
// tipo: ataque, magia, item, carac (uid), talento (id) e hab (chave da característica automática).

export const chaveFavorito = (tipo, id) => `${tipo}:${id}`;
export const tipoDoFavorito = (chave) => chave.slice(0, chave.indexOf(':'));
export const idDoFavorito = (chave) => chave.slice(chave.indexOf(':') + 1);
export const ehFavorito = (ficha, chave) => ficha.favoritos.includes(chave);

/** Fixa ou desafixa. Devolve true se ficou fixado. */
export function alternarFavorito(ficha, chave) {
  const i = ficha.favoritos.indexOf(chave);
  if (i < 0) ficha.favoritos.push(chave); else ficha.favoritos.splice(i, 1);
  return i < 0;
}

/** Lista vinda de fora: só textos "tipo:id", sem repetir. */
export const limparFavoritos = (v) => [...new Set((Array.isArray(v) ? v : [])
  .filter((c) => typeof c === 'string' && /^(ataque|magia|item|carac|talento|hab):./.test(c)))];
