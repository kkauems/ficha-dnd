// Catálogo de magias do app (SRD mais as do Livro do Jogador que faltam) e magias de subclasse.
import { MAGIAS_SRD, MAGIAS_LIVRO } from '../dados/carregar.js';
import { carregarDados } from '../dados/carregar.js';
import { subclassePorId } from '../dados/subclasses.js';
import { circuloMaximo } from '../regras.js';
import { TASHA, livroLigado } from './fontes.js';

// Lista de magias do seletor: SRD mais as do Livro do Jogador que faltam, por nível e nome.
const enSRD = new Set(MAGIAS_SRD.map((m) => m.en.toLowerCase()));
export const MAGIAS = [...MAGIAS_SRD, ...MAGIAS_LIVRO.filter((m) => !enSRD.has(m.en.toLowerCase()))];
/** Põe a lista em ordem de nível e nome (de novo quando entram magias próprias, js/proprio/catalogo.js). */
export const ordenarMagias = () => MAGIAS.sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome, 'pt-BR'));
ordenarMagias();
export const magiaPorId = new Map(MAGIAS.map((m) => [m.id, m]));
export const magiaPorEn = new Map(MAGIAS.map((m) => [m.en.toLowerCase(), m]));

// Listas do Caldeirão de Tasha (nomes em inglês por classe): a do artífice é a lista dele;
// as outras são magias a mais para a classe, que só valem com o livro ligado (`classesTasha`).
for (const [classe, nomes] of Object.entries(await carregarDados('listas-tasha'))) {
  for (const n of nomes) {
    const m = magiaPorEn.get(n.toLowerCase());
    if (!m || m.classes.includes(classe)) continue;
    if (classe === 'artifice') m.classes = [...m.classes, classe];
    else (m.classesTasha ||= []).push(classe);
  }
}
/** A magia está na lista da classe só por causa do Caldeirão de Tasha (e o livro está ligado)? */
export const ampliadaNaLista = (m, classe) => Boolean(m.classesTasha?.includes(classe)) && livroLigado(TASHA);
/** A magia está na lista da classe, contando a lista ampliada do Tasha? */
export const naLista = (m, classe) => m.classes.includes(classe) || ampliadaNaLista(m, classe);

export const subclasseDe = (c) => (c ? subclassePorId(c.classe, c.subclasse) : null);

/** Magias extras da subclasse (patrono, domínio, juramento) até o círculo que a classe conjura. */
export function magiasDaSubclasse(c) {
  const sub = subclasseDe(c);
  if (!sub?.magias) return [];
  const max = circuloMaximo(c);
  // Algumas dependem de uma escolha da subclasse (ex.: o tipo de gênio): `magiasPor` = { grupo, <id da opção>: [nomes] }.
  const porEscolha = sub.magiasPor ? (c.escolhas?.[sub.magiasPor.grupo] || []).flatMap((id) => sub.magiasPor[id] || []) : [];
  return [...sub.magias, ...porEscolha].map((n) => magiaPorEn.get(n.toLowerCase())).filter((m) => m && m.nivel <= max);
}

/** Dados de uma magia da ficha no catálogo (SRD, livros ou própria). */
export const srdDaMagia = (m) => (m?.srd ? magiaPorId.get(m.srd) : null)
  || MAGIAS.find((x) => x.nome.toLowerCase() === (m?.nome || '').trim().toLowerCase()) || null;
