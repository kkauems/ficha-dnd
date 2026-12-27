// Contas puras das preferências na conta. Cada campo é {v, em}: o valor e quando a pessoa o escolheu;
// entre dois aparelhos vale a escolha mais nova. Campo que ninguém mexeu não entra, para o padrão de
// um aparelho novo não passar por cima do que está guardado.

export const FORMATO = 'ficha-dnd-preferencias';

/**
 * Anota em `sombra` o que mudou. `atual` e `padrao`: {campo: valor}. `semSombra` é a data de um campo
 * visto pela primeira vez fora do padrão (1 = escolha antiga, de data desconhecida).
 */
export function anotar(sombra, atual, padrao, agora, semSombra = agora) {
  const nova = { ...sombra };
  for (const [k, v] of Object.entries(atual)) {
    if (nova[k]) { if (nova[k].v !== v) nova[k] = { v, em: agora }; } else if (v !== padrao[k]) nova[k] = { v, em: semSombra };
  }
  return nova;
}

/** Junta o que veio da nuvem: o mais novo vence e, no empate, a nuvem. */
export function juntar(sombra, nuvem) {
  const nova = { ...sombra };
  for (const [k, x] of Object.entries(nuvem)) if (!nova[k] || x.em >= nova[k].em) nova[k] = x;
  return nova;
}

/** Texto para a nuvem, com os campos em ordem (o mesmo conteúdo dá sempre o mesmo texto). */
export function paraTexto(sombra) {
  const campos = Object.fromEntries(Object.keys(sombra).sort().map((k) => [k, { v: sombra[k].v, em: sombra[k].em }]));
  return JSON.stringify({ nome: 'Preferências', formato: FORMATO, campos });
}

/** Os campos de um texto da nuvem; só entra o que tem data e um valor do mesmo tipo do padrão. */
export function deTexto(texto, padrao) {
  const saida = {};
  let campos;
  try { campos = JSON.parse(texto)?.campos; } catch { return saida; }
  for (const [k, p] of Object.entries(padrao)) {
    const x = campos && Object.hasOwn(campos, k) ? campos[k] : null;
    if (x && Number.isFinite(x.em) && typeof x.v === typeof p && String(x.v).length <= 40) saida[k] = { v: x.v, em: x.em };
  }
  return saida;
}
