// Reconhece pelo nome, em português ou inglês, magias e subclasses do app.
import { MAGIAS, magiaPorId } from '../nucleo/catalogo.js';
import { SUBCLASSES } from '../dados/subclasses.js';
import { carregarDados } from '../dados/carregar.js';
import { norm } from './geometria.js';

const ALIAS_MAGIAS = { 'explosao mistica': 'eldritch-blast' }; // nomes da tradução da ficha padrão

let mapa = null;
export function magiaPeloNome(nome) {
  if (!mapa) {
    mapa = new Map();
    for (const m of MAGIAS) for (const n of [m.nome, m.alt, m.en]) if (n) mapa.set(norm(n), m);
  }
  return mapa.get(norm(nome)) || magiaPorId.get(ALIAS_MAGIAS[norm(nome)]);
}

// Os nomes em inglês vêm do dicionário de tela; sem ele (sem internet), vale só o português.
const ingles = await carregarDados('idioma/en-conteudo').catch(() => ({}));
const COMUNS = new Set(('caminho do da de dos das colegio dominio circulo escola juramento tradicao linhagem ordem o a os as e um uma arquetipo patrono '
  + 'path of the college domain circle school oath way tradition order and archetype patron').split(' '));
const palavras = (t) => norm(t).split(' ').filter((p) => p.length > 1 && !COMUNS.has(p));

/** Subclasse da classe cujo nome mais se parece com o texto (todas as palavras, ou uma que só ela tem), ou null. */
export function subclassePeloNome(classe, texto) {
  const lista = SUBCLASSES[classe] || [];
  const ps = palavras(texto || '');
  if (!ps.length) return null;
  const nomes = lista.flatMap((s) => [s.nome, ingles[s.nome]].filter(Boolean).map((n) => ({ s, ps: palavras(n) })));
  const inteira = nomes.filter((n) => n.ps.length && n.ps.every((p) => ps.includes(p))).sort((a, b) => b.ps.length - a.ps.length)[0];
  if (inteira) return inteira.s;
  const parecidas = new Set(nomes.filter((n) => n.ps.some((p) => ps.includes(p))).map((n) => n.s));
  return parecidas.size === 1 ? [...parecidas][0] : null;
}
