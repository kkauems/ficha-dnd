// Grupos do menu inferior e a ordem escolhida pela pessoa (cartões de cada aba e sub-abas de cada grupo).
import { organizacao, salvar } from './organizacao.js';

/** Botões do menu inferior. Grupos com mais de uma aba mostram sub-abas no topo da página. */
export const GRUPOS = {
  aventura: [['mesa', 'Jogar'], ['diario', 'Diário'], ['itens', 'Itens'], ['sessao', 'Sessão']],
  personagem: [['ficha', 'Ficha'], ['pericias', 'Perícias'], ['caracteristicas', 'Características'], ['historia', 'História']],
  acoes: [['combate', 'Combate'], ['magias', 'Magias'], ['companheiros', 'Companheiros']],
  mais: [['ajustes', 'Ajustes e backup'], ['guia', 'Guia rápido'], ['ajuda', 'Ajuda']],
};
// Ficha de outra pessoa aberta só para ler: sem as páginas que são de quem joga ou do aparelho.
if (globalThis.FichaLeitura) {
  GRUPOS.aventura = GRUPOS.aventura.filter(([id]) => id !== 'diario' && id !== 'sessao');
  delete GRUPOS.mais;
}
// Ordem escolhida pela pessoa. Vale para o aparelho todo e vai para a conta.
export const ordemSalva = organizacao.ficha;
export const salvarOrdem = () => salvar('ficha');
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
