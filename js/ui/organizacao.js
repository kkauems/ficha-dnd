// A organização escolhida pela pessoa: ordem dos cartões e das sub-abas (ficha e mestre) e cartões
// recolhidos. Fica no aparelho; js/nuvem/organizacao.js a leva para a conta. Sem DOM.

const CHAVES = { ficha: 'ficha-dnd:ordem', mestre: 'ficha-dnd:ordem-mestre', recolhidos: 'ficha-dnd:cartoes' };
const ler = (chave) => { try { return JSON.parse(localStorage.getItem(chave)) || {}; } catch { return {}; } };

/** Os objetos são sempre os mesmos: quem importou enxerga o que muda. */
export const organizacao = { ficha: { cartoes: {}, subs: {} }, mestre: { cartoes: {}, subs: {} }, recolhidos: {} };

function trocar(destino, origem) {
  for (const k of Object.keys(destino)) Reflect.deleteProperty(destino, k);
  Object.assign(destino, origem);
}
/** Lê de novo do aparelho (na abertura e quando outra aba do navegador mexeu). */
export function recarregar() {
  for (const modo of ['ficha', 'mestre']) {
    const o = ler(CHAVES[modo]);
    trocar(organizacao[modo].cartoes, o.cartoes);
    trocar(organizacao[modo].subs, o.subs);
  }
  trocar(organizacao.recolhidos, ler(CHAVES.recolhidos));
}

/** Grava 'ficha', 'mestre' ou 'recolhidos', sem avisar a conta (usado pelo que chegou dela). */
export function guardar(parte) {
  try { localStorage.setItem(CHAVES[parte], JSON.stringify(organizacao[parte])); } catch { /* sem espaço */ }
}
/** A pessoa mudou algo: grava e avisa. */
export function salvar(parte) {
  guardar(parte);
  globalThis.window?.dispatchEvent?.(new CustomEvent('organizacao-mudou'));
}

recarregar();
globalThis.window?.addEventListener?.('storage', (ev) => { if (Object.values(CHAVES).includes(ev.key)) recarregar(); });
