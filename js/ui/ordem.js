// Grupos do menu inferior e a ordem escolhida pela pessoa (cartões de cada aba e sub-abas de cada grupo).
import { organizacao, salvar } from './organizacao.js';

/** Botões do menu inferior. Grupos com mais de uma aba mostram sub-abas no topo da página. */
export const GRUPOS = {
  aventura: [['mesa', 'Jogar'], ['diario', 'Diário'], ['itens', 'Itens'], ['sessao', 'Sessão']],
  personagem: [['ficha', 'Ficha'], ['pericias', 'Perícias'], ['caracteristicas', 'Características'], ['historia', 'História']],
  acoes: [['combate', 'Combate'], ['magias', 'Magias'], ['companheiros', 'Companheiros']],
  mais: [['ajustes', 'Ajustes e backup'], ['guia', 'Guia rápido'], ['ajuda', 'Ajuda']],
};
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
const COMECO = ['Pontos de vida', 'Números da mesa'];
/**
 * Mesa: os cartões com algo ativo agora (`ativos`: concentração, condições, efeitos) sobem sozinhos.
 * Se a página da pessoa começa por PV e Números da mesa, vão para logo abaixo deles; senão, para o topo.
 * `original` é a ordem do app: o que ela põe antes dos PV (sessão, Forma Selvagem) não conta como outro começo.
 */
export function subirDestaque(ids, ativos, original) {
  if (!ativos.length) return ids;
  const resto = ids.filter((x) => !ativos.includes(x));
  const antesDosPV = original.slice(0, Math.max(0, original.indexOf(COMECO[0])));
  const comeco = resto.filter((x) => !antesDosPV.includes(x)).slice(0, COMECO.length);
  if (!COMECO.every((x) => comeco.includes(x))) return [...ids.filter((x) => ativos.includes(x)), ...resto];
  const fim = Math.max(...COMECO.map((x) => ids.indexOf(x)));
  const sobem = ids.filter((x, i) => i > fim && ativos.includes(x)); // quem já está mais alto não desce
  return [...ids.slice(0, fim + 1), ...sobem, ...ids.slice(fim + 1).filter((x) => !sobem.includes(x))];
}
export const subsDe = (g) => ordenarPor(GRUPOS[g] || [], ([id]) => id, ordemSalva.subs[g]);
export const grupoDaAba = (aba) => Object.keys(GRUPOS).find((g) => GRUPOS[g].some(([id]) => id === aba));
/** Aba que o botão do menu abre: a última usada, se ainda for do grupo (abas mudam de grupo entre versões). */
export const abaDoGrupo = (g, ultima) => (grupoDaAba(ultima) === g ? ultima : subsDe(g)[0][0]);
