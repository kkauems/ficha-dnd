// Grupos do menu inferior e a ordem escolhida pela pessoa (cartões de cada aba e sub-abas de cada grupo).

/** Botões do menu inferior. Grupos com mais de uma aba mostram sub-abas no topo da página. */
export const GRUPOS = {
  personagem: [['ficha', 'Ficha'], ['pericias', 'Perícias'], ['caracteristicas', 'Características'], ['historia', 'História']],
  acoes: [['combate', 'Combate'], ['magias', 'Magias'], ['companheiros', 'Companheiros']],
  aventura: [['mesa', 'Jogar'], ['diario', 'Diário'], ['itens', 'Itens'], ['sessao', 'Sessão']],
  mais: [['ajustes', 'Ajustes e backup'], ['guia', 'Guia rápido'], ['ajuda', 'Ajuda']],
};
// Ordem escolhida pela pessoa. Vale para o aparelho todo.
const CHAVE_ORDEM = 'ficha-dnd:ordem';
export const ordemSalva = (() => { try { const o = JSON.parse(localStorage.getItem(CHAVE_ORDEM)) || {}; return { cartoes: o.cartoes || {}, subs: o.subs || {} }; } catch { return { cartoes: {}, subs: {} }; } })();
export function salvarOrdem() { try { localStorage.setItem(CHAVE_ORDEM, JSON.stringify(ordemSalva)); } catch { /* sem espaço */ } }
/** Põe os itens na ordem salva; os que a ordem não conhece ficam logo depois do vizinho de antes. */
export function ordenarPor(itens, chave, salva) {
  if (!salva?.length) return itens;
  let ultimo = -1;
  const pos = itens.map((x, i) => {
    const k = salva.indexOf(chave(x));
    ultimo = k >= 0 ? k : ultimo + 0.001;
    return { x, p: ultimo, i };
  });
  return pos.sort((a, b) => a.p - b.p || a.i - b.i).map((o) => o.x);
}
export const subsDe = (g) => ordenarPor(GRUPOS[g] || [], ([id]) => id, ordemSalva.subs[g]);
export const grupoDaAba = (aba) => Object.keys(GRUPOS).find((g) => GRUPOS[g].some(([id]) => id === aba));
/** Aba que o botão do menu abre: a última usada, se ainda for do grupo (abas mudam de grupo entre versões). */
export const abaDoGrupo = (g, ultima) => (grupoDaAba(ultima) === g ? ultima : subsDe(g)[0][0]);
