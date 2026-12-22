// Regras de subir de nível que não dependem de tela: níveis de aumento de atributo, truques e magias novas,
// aplicar +2 ou +1/+1 e achar as magias da lista da classe. Tabelas em data/subir-nivel.json (conferir com o livro).
import { carregarDados } from '../dados/carregar.js';
import { naLista } from './catalogo.js';

const tabelas = await carregarDados('subir-nivel');
const tabela = (id) => tabelas.find((t) => t.id === id) || {};
export const LIMITE_ATRIBUTO = 20;

/** Níveis de classe que dão aumento de atributo ou talento. */
export const niveisDeAumento = (classe) => (tabela(classe).aumentos || tabela('padrao').aumentos);
export const dariaAumento = (classe, nivel) => niveisDeAumento(classe).includes(nivel);

const lerFaixas = (faixas, nivel) => (faixas || []).reduce((q, [n, v]) => (nivel >= n ? v : q), 0);
/** Truques que a classe conhece neste nível (0 se a tabela não existe). */
export const truquesConhecidos = (classe, nivel) => lerFaixas(tabela(classe).truques, nivel);
/** Magias conhecidas (bardo, feiticeiro, bruxo, patrulheiro); null para quem prepara. */
export const magiasConhecidas = (classe, nivel) => tabela(classe).conhecidas?.[nivel - 1] ?? null;

/** O que a classe (ou a subclasse conjuradora) aprende ao ir de `nivel` para `nivel + 1`: { truques, magias, grimorio }. */
export function novasMagias(classe, nivel, subclasse = '') {
  const id = tabela(subclasse).id ? subclasse : classe; // subclasses conjuradoras têm tabela própria
  const novo = nivel + 1;
  const truques = truquesConhecidos(id, novo) - truquesConhecidos(id, nivel);
  const conhecidas = magiasConhecidas(id, novo);
  const magias = conhecidas === null ? 0 : conhecidas - (magiasConhecidas(id, nivel) || 0);
  return { truques: Math.max(0, truques), magias: Math.max(0, magias), grimorio: tabela(id).grimorio || 0 };
}

/** Quanto cada atributo pode ainda subir sem passar de 20. */
export const folga = (f, atr) => Math.max(0, LIMITE_ATRIBUTO - (Number(f.atr[atr]) || 0));

/**
 * Aumento de atributo: `escolha` é { modo: 'dois', a } (+2) ou { modo: 'um-um', a, b } (+1 em cada).
 * Retorna a lista de [atributo, ganho] aplicada; respeita o teto de 20. Sem escolha válida, não muda nada.
 */
export function aplicarAumento(f, escolha) {
  if (!escolha?.a) return [];
  const pedido = escolha.modo === 'dois' ? [[escolha.a, 2]] : escolha.b && escolha.b !== escolha.a ? [[escolha.a, 1], [escolha.b, 1]] : [];
  const feito = [];
  for (const [a, v] of pedido) {
    const ganho = Math.min(v, folga(f, a));
    if (!ganho) continue;
    f.atr[a] = (Number(f.atr[a]) || 0) + ganho;
    feito.push([a, ganho]);
  }
  return feito;
}

/** Magias da lista da classe até o círculo dado, ainda fora da ficha. */
export function magiasDisponiveis(magias, classe, circuloMax, jaTem, truque) {
  return magias.filter((m) => naLista(m, classe) && (truque ? m.nivel === 0 : m.nivel >= 1 && m.nivel <= circuloMax) && !jaTem.has(m.id));
}
