// Bônus de atributo da raça: quais são, em que atributo cada um entra e a conta nos atributos da ficha.
// Os da raça podem mudar de atributo (Personalizar sua origem, do Caldeirão de Tasha); os "à sua escolha"
// (Meio-Elfo, Humano Variante, Linhagem Personalizada) valem sempre.
// ficha.racaBonusEm = { raca: id, em: [atributo de cada parcela] }; '' ainda não escolhido.

/** Parcela de escolha que já tinha sido somada à mão antes de o app guardar a escolha. */
const JA_SOMADA = '-';

/**
 * Bônus da raça, do maior para o menor: [{ valor, padrao }]; `padrao` vazio é à escolha do jogador.
 * Raça `livre` (livros novos): +2 e +1, ou +1 em três, conforme `tres`.
 */
export function parcelasDaRaca(r, tres = false) {
  if (r.livre) return (tres ? [1, 1, 1] : [2, 1]).map((valor) => ({ valor, padrao: '' }));
  const fixas = Object.entries(r.bonus).map(([atr, valor]) => ({ valor, padrao: atr })).sort((a, b) => b.valor - a.valor);
  return [...fixas, ...Array.from({ length: r.escolha || 0 }, () => ({ valor: r.valorEscolha || 1, padrao: '' }))];
}

/** Dá para mudar os bônus de lugar? No Humano, cada atributo já recebe o seu. */
export const podeMoverBonus = (r) => Object.keys(r.bonus).length > 0 && Object.keys(r.bonus).length < 6;

/** A ficha usa +1 em três atributos (raça `livre`)? */
export const usaTres = (f, r) => Boolean(r.livre) && f.racaBonusEm?.raca === r.id && f.racaBonusEm.em.length === 3;

/** As parcelas desta raça nesta ficha. */
export const parcelasNaFicha = (f, r) => parcelasDaRaca(r, usaTres(f, r));

/** Troca entre +2/+1 e +1/+1/+1; se os bônus já estavam somados, desfaz a soma para escolher de novo. */
export function trocarModoLivre(f, r, tres) {
  if (!r.livre || usaTres(f, r) === tres) return false;
  tirarBonusDaRaca(f, r);
  f.racaBonusEm = { raca: r.id, em: parcelasDaRaca(r, tres).map(() => '') };
  return true;
}

/** Em que atributo cada parcela entra nesta ficha. */
export function ondeEntram(f, r) {
  const parcelas = parcelasNaFicha(f, r);
  const guardado = f.racaBonusEm;
  if (guardado?.raca === r.id && guardado.em.length === parcelas.length) return guardado.em;
  const jaSomado = f.racaBonusAplicado === r.id;
  return parcelas.map((p) => p.padrao || (jaSomado ? JA_SOMADA : ''));
}

export const parcelaEscondida = (atr) => atr === JA_SOMADA;
export const faltaEscolher = (f, r) => ondeEntram(f, r).includes('');

function somar(f, parcelas, em, sinal) {
  em.forEach((atr, k) => {
    if (atr && !parcelaEscondida(atr)) f.atr[atr] = (Number(f.atr[atr]) || 0) + sinal * parcelas[k].valor;
  });
}

/**
 * Põe a parcela k no atributo. Dois bônus não caem no mesmo: se outro já estava nele, os dois trocam.
 * Se os bônus já estavam somados, corrige os atributos na hora.
 */
export function moverBonus(f, r, k, atr) {
  const parcelas = parcelasNaFicha(f, r);
  const antes = ondeEntram(f, r);
  if (!parcelas[k] || antes[k] === atr) return false;
  const em = [...antes];
  const outra = em.indexOf(atr);
  if (outra >= 0) em[outra] = em[k];
  em[k] = atr;
  if (f.racaBonusAplicado === r.id) {
    somar(f, parcelas, antes, -1);
    somar(f, parcelas, em, 1);
  }
  f.racaBonusEm = { raca: r.id, em };
  return true;
}

/** Desfaz a soma dos bônus da raça (ao trocar de raça). Devolve false se não estavam somados. */
export function tirarBonusDaRaca(f, r) {
  if (f.racaBonusAplicado !== r.id) return false;
  somar(f, parcelasNaFicha(f, r), ondeEntram(f, r), -1);
  f.racaBonusAplicado = '';
  delete f.racaBonusEm;
  return true;
}

/** Soma os bônus aos atributos, uma vez só. */
export function aplicarBonusDaRaca(f, r) {
  if (f.racaBonusAplicado === r.id || faltaEscolher(f, r)) return false;
  const em = ondeEntram(f, r);
  somar(f, parcelasNaFicha(f, r), em, 1);
  f.racaBonusEm = { raca: r.id, em };
  f.racaBonusAplicado = r.id;
  return true;
}

/**
 * A raça mudou no editor de conteúdo próprio (`de` → `para`, mesmo id): cada bônus que continua fica no
 * atributo em que estava, o novo entra no atributo da raça e, se já estavam somados, os atributos acompanham.
 */
export function trocarBonusDaRaca(f, de, para) {
  const somado = f.racaBonusAplicado === para.id;
  if (!somado && f.racaBonusEm?.raca !== para.id) return;
  const antigas = parcelasDaRaca(de), novas = parcelasDaRaca(para);
  const antes = ondeEntram(f, de);
  const livres = antes.filter((_, k) => !antigas[k].padrao);
  const em = novas.map((p) => (p.padrao ? antes[antigas.findIndex((a) => a.padrao === p.padrao)] || p.padrao : livres.shift() || ''));
  const semRepetir = em.map((atr, k) => (atr && !parcelaEscondida(atr) && em.indexOf(atr) < k ? '' : atr));
  if (somado) {
    somar(f, antigas, antes, -1);
    somar(f, novas, semRepetir, 1);
  }
  f.racaBonusEm = { raca: para.id, em: semRepetir };
}

/** Personagem do guia de criação: os bônus já entraram nos atributos; `extras` são os escolhidos pelo jogador. */
export function guardarBonusDoGuia(f, r, extras) {
  f.racaBonusAplicado = r?.id || '';
  if (r) f.racaBonusEm = { raca: r.id, em: [...parcelasDaRaca(r, extras.length === 3).map((p) => p.padrao).filter(Boolean), ...extras] };
}
