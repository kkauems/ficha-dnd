// Livros opcionais (além do Livro do Jogador): ligar ou desligar o conteúdo de cada um. Vêm desligados.
// Guardado no aparelho (e na conta, js/nuvem/preferencias.js) como a lista dos desligados. Um item sem `fonte` é do Livro do Jogador/SRD e aparece sempre.

const CHAVE = 'ficha-dnd:fontes';
export const XANATHAR = 'Guia de Xanathar', TASHA = 'Caldeirão de Tasha', RICHTEN = 'Guia de Van Richten';
export const ASTRAL = 'Guia do Aventureiro Astral';
export const VOLO = 'Guia de Volo', MULTIVERSO = 'Monstros do Multiverso';

/** Livros que dá para desligar nos Ajustes: `fonte` é o valor do campo "fonte" nos dados. */
export const LIVROS = [
  { fonte: XANATHAR, nome: 'Guia de Xanathar para Tudo' },
  { fonte: TASHA, nome: 'Caldeirão de Tasha para Tudo' },
  { fonte: RICHTEN, nome: 'Guia de Van Richten para Ravenloft' },
  { fonte: ASTRAL, nome: 'Guia do Aventureiro Astral (Spelljammer)' },
  { fonte: VOLO, nome: 'Guia de Volo para Monstros' },
  { fonte: MULTIVERSO, nome: 'Mordenkainen: Monstros do Multiverso' },
];

function desligados() {
  try {
    const t = localStorage.getItem(CHAVE);
    if (t === null) return LIVROS.map((l) => l.fonte); // nunca escolheu: todos desligados
    const v = JSON.parse(t);
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}

/** O conteúdo desta fonte aparece nas listas? */
export const livroLigado = (fonte) => !fonte || !desligados().includes(fonte);

/** Mostra o cartão de um livro? Sim se o livro está ligado ou se a ficha já tem algo dele. */
export const mostrarCartao = (fonte, temDados) => livroLigado(fonte) || !!temDados;

export function ligarLivro(fonte, ligado) {
  const lista = desligados().filter((f) => f !== fonte);
  if (!ligado) lista.push(fonte);
  try { localStorage.setItem(CHAVE, JSON.stringify(lista)); } catch { /* sem espaço: segue como estava */ }
  globalThis.window?.dispatchEvent?.(new Event('preferencia-mudou'));
}

/** O item aparece? Vale se o livro dele (`fonte`) ou o outro em que também saiu (`tambem`) está ligado. */
export const itemLigado = (x) => livroLigado(x.fonte) || Boolean(x.tambem && livroLigado(x.tambem));

/**
 * Tira da lista os itens de livros desligados, mas mantém os ids em `manter` (o que a ficha já usa).
 * Um item com `substitui` (ids) é a versão revista de outros: enquanto o livro dele está ligado,
 * os antigos somem da lista.
 */
export function filtrarFontes(lista, manter = []) {
  const trocados = new Set(lista.filter((x) => x.substitui && livroLigado(x.fonte)).flatMap((x) => x.substitui));
  return lista.filter((x) => manter.includes(x.id) || (livroLigado(x.fonte) && !trocados.has(x.id)));
}
