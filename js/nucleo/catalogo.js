// Catálogo de magias do app (SRD mais as do Livro do Jogador que faltam) e magias de subclasse.
import { MAGIAS_SRD, MAGIAS_LIVRO } from '../dados/carregar.js';
import { subclassePorId } from '../dados/subclasses.js';
import { circuloMaximo } from '../regras.js';

// Lista de magias do seletor: SRD mais as do Livro do Jogador que faltam, por nível e nome.
const enSRD = new Set(MAGIAS_SRD.map((m) => m.en.toLowerCase()));
export const MAGIAS = [...MAGIAS_SRD, ...MAGIAS_LIVRO.filter((m) => !enSRD.has(m.en.toLowerCase()))];
/** Põe a lista em ordem de nível e nome (de novo quando entram magias próprias, js/proprio/catalogo.js). */
export const ordenarMagias = () => MAGIAS.sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome, 'pt-BR'));
ordenarMagias();
export const magiaPorId = new Map(MAGIAS.map((m) => [m.id, m]));
export const magiaPorEn = new Map(MAGIAS.map((m) => [m.en.toLowerCase(), m]));

export const subclasseDe = (c) => (c ? subclassePorId(c.classe, c.subclasse) : null);

/** Magias extras da subclasse (patrono, domínio, juramento) até o círculo que a classe conjura. */
export function magiasDaSubclasse(c) {
  const sub = subclasseDe(c);
  if (!sub?.magias) return [];
  const max = circuloMaximo(c);
  return sub.magias.map((n) => magiaPorEn.get(n.toLowerCase())).filter((m) => m && m.nivel <= max);
}

/** Dados de uma magia da ficha no catálogo (SRD, livros ou própria). */
export const srdDaMagia = (m) => (m?.srd ? magiaPorId.get(m.srd) : null)
  || MAGIAS.find((x) => x.nome.toLowerCase() === (m?.nome || '').trim().toLowerCase()) || null;
