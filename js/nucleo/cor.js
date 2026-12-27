// Cor de destaque de um personagem: id da paleta (js/tema.js) ou #rrggbb. Vazio = a cor padrão do app.
// Vem também de outros aparelhos (sessão, campanha, link): só passa o que tem esse formato.
export const lerCor = (v) => (typeof v === 'string' && /^(#[0-9a-f]{6}|[a-z]{2,12})$/i.test(v) ? v : '');

/** Cor com que uma ficha nova nasce: a última escolhida ('' = a padrão). */
export const corDeNova = () => lerCor(globalThis.FichaTema?.ler().ultima);

/** O tom para o tema em uso, ou '' quando não há cor. */
export const corHex = (v) => globalThis.FichaTema?.corDe(lerCor(v)) || '';

/** O tom para o papel branco do PDF; sem cor na ficha, o destaque padrão do app. */
export const corPapel = (v) => globalThis.FichaTema?.noPapel(lerCor(v)) || '';

/** Bolinha com a cor do personagem, ao lado do nome. Enfeite: o nome já diz quem é. */
export function pontoCor(v) {
  const hex = corHex(v);
  return hex ? `<i class="ponto-cor" style="--cor-pj:${hex}" aria-hidden="true"></i> ` : '';
}
