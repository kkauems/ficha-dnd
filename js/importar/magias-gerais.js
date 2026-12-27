// Nomes de magia numa parte de magias: lista separada por vírgulas, uma por linha ou a primeira coluna de uma tabela.
import { linhasDe } from './geometria.js';
import { magiaPeloNome } from './indice.js';

const limpar = (t) => t.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/^[\s•▪■◆●○*–—-]+/, '').replace(/[\s.:;,*]+$/, '').replace(/\s+/g, ' ').trim();
const pareceNome = (t) => t.length >= 3 && t.length <= 40 && /^\p{Lu}/u.test(t) && !/\d/.test(t);

/** Acrescenta em `magias` ({ círculo: [nomes] }). Sem o círculo (`nivel` indefinido), nome desconhecido só entra numa lista por vírgulas: numa tabela seria o tempo ou o alcance. */
export function lerMagiasDaSecao(magias, itens, nivel) {
  const por = (n, nome) => { const l = (magias[n] ||= []); if (!l.includes(nome)) l.push(nome); };
  const linhas = linhasDe(itens);
  const textos = linhas.map((l) => l.map((i) => i.t.trim()));
  const corrida = textos.some((l) => l.some((t) => t.includes(',')));
  const tabela = linhas.some((l) => l.length > 1);
  const pedacos = corrida
    ? textos.flat().join(' ').split(/\s*[,;•]\s*|\s+e\s+(?=\p{Lu})|\s+and\s+(?=\p{Lu})/u).map((t) => [t])
    : textos.map((l) => l.flatMap((t) => t.split('\n')));
  for (const celulas of pedacos) {
    celulas.forEach((bruto, coluna) => {
      const nome = limpar(bruto);
      const m = magiaPeloNome(nome);
      if (m) por(m.nivel, nome);
      else if (nivel === undefined && corrida && !tabela && pareceNome(nome)) por('?', nome);
      else if (nivel !== undefined && coluna === 0 && pareceNome(nome)) por(nivel, nome);
    });
  }
}
