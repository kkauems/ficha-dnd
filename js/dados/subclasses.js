// Subclasses do Livro do Jogador (2014) e o patrono Celestial (Guia de Xanathar).
// Os dados ficam em data/subclasses.json (uma subclasse por linha): nomes e níveis das características
// e a lista de magias extras; o texto das regras fica no livro.
// magias: nomes em inglês (para achar na lista de magias). tipoMagias:
//   'sempre'    magias de domínio/juramento, sempre preparadas;
//   'expandida' entram na lista de magias da classe (patronos do bruxo).
import { carregarDados } from './carregar.js';

const dados = await carregarDados('subclasses');

/** Nome do tipo de subclasse por classe (ex.: bárbaro → Caminho Primitivo). */
export const TERMO_SUBCLASSE = dados.termos;

/** Subclasses por classe: { id, nome, caracteristicas: [[nível, nome], ...], magias?, tipoMagias? }. */
export const SUBCLASSES = dados.classes;

export const subclassePorId = (classe, id) => (SUBCLASSES[classe] || []).find((s) => s.id === id);
