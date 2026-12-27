// Pacote de conteúdo próprio: o arquivo (ou link) que leva raças, magias, itens e monstros para outra pessoa.
// Formato: { formato: 'ficha-dnd-conteudo', versao: 1, nome, autor, em, itens: [conteúdos] }.
// Quem lê nunca confia no arquivo: lerPacote() passa tudo por normalizarLista().
// Sem tela aqui: a janela de importar está em importar.js, e a campanha ao vivo pode usar estas funções.
import { MAX_LISTA, categoriaPorId, iguais, normalizarLista } from './formato.js';
import { proprioPorId } from './acervo.js';
import { conteudoPorId } from './catalogo.js';
import { ErroApp } from '../nucleo/erros.js';

export const FORMATO = 'ficha-dnd-conteudo';
const VERSAO_PACOTE = 1;
const MAX_TEXTO = 3000000; // caracteres
const PREFIXO = '#conteudo=';

const curto = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** Junta as magias próprias que os monstros da lista conjuram. */
export function comDependencias(itens) {
  const juntos = new Map(itens.map((x) => [x.id, x]));
  for (const x of itens) {
    if (!x.conj) continue;
    for (const id of [...x.conj.aVontade, ...x.conj.porDia.flatMap((d) => d.m), ...x.conj.espacos.flatMap((e) => e[1])]) {
      const magia = juntos.has(id) ? null : conteudoPorId(id);
      if (magia) juntos.set(id, magia);
    }
  }
  return [...juntos.values()];
}

/** Monta o pacote com estes conteúdos. O nome do autor só entra se a pessoa escreveu um. */
export function criarPacote(itens, { nome = '', autor = '' } = {}) {
  const quem = curto(autor, 60);
  return {
    formato: FORMATO, versao: VERSAO_PACOTE, nome: curto(nome, 80) || 'Conteúdo próprio', autor: quem, em: Date.now(),
    itens: comDependencias(itens).map((x) => (quem && !x.autor ? { ...x, autor: quem } : x)),
  };
}

/** Este objeto (já lido do JSON) diz ser um pacote? */
export const ehPacote = (d) => Boolean(d) && typeof d === 'object' && d.formato === FORMATO;

/** Lê um pacote de texto ou objeto. Lança Error com o motivo, em português, se não der. */
export function lerPacote(entrada) {
  let d = entrada;
  if (typeof entrada === 'string') {
    if (entrada.length > MAX_TEXTO) throw new ErroApp('o arquivo é grande demais para ser um pacote de conteúdo');
    try { d = JSON.parse(entrada); } catch { throw new ErroApp('o arquivo está incompleto ou não é um pacote de conteúdo'); }
  }
  if (!ehPacote(d)) throw new ErroApp('este arquivo não é um pacote de conteúdo');
  if (Number(d.versao) > VERSAO_PACOTE) throw new ErroApp('o pacote foi feito numa versão mais nova do app. Atualize o app e tente de novo');
  const nome = curto(d.nome, 80) || 'Pacote sem nome';
  const autor = curto(d.autor, 60);
  const itens = normalizarLista(d.itens).map((x) => ({ ...x, pacote: nome, autor: x.autor || autor }));
  if (!itens.length) throw new ErroApp('o pacote não tem nenhum conteúdo que o app reconheça');
  const total = Math.min(Array.isArray(d.itens) ? d.itens.length : 0, MAX_LISTA);
  return { nome, autor, itens, descartados: total - itens.length };
}

/** Compara o pacote com o acervo: { novos, mudaram, jaTem }. "Mudaram" são os que existem aqui com outro texto. */
export function compararPacote(itens) {
  const grupos = { novos: [], mudaram: [], jaTem: [] };
  const conteudo = (x) => ({ ...x, pacote: '', autor: '' }); // de quem veio não conta como mudança
  for (const x of itens) {
    const meu = proprioPorId(x.id);
    if (!meu) grupos.novos.push(x);
    else if (meu.categoria === x.categoria && iguais(conteudo(meu), conteudo(x))) grupos.jaTem.push(x);
    else grupos.mudaram.push(x);
  }
  return grupos;
}

/** "2 raças, 1 magia": quantos há de cada categoria. */
export function contar(itens) {
  const n = {};
  for (const x of itens) n[x.categoria] = (n[x.categoria] || 0) + 1;
  return Object.entries(n).map(([c, q]) => `${q} ${(q === 1 ? categoriaPorId(c).nome : categoriaPorId(c).plural).toLowerCase()}`).join(', ');
}

export function nomeArquivo(nome) {
  const base = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).toLowerCase();
  return `conteudo-${base || 'proprio'}-${new Date().toISOString().slice(0, 10)}.json`;
}

/** Link com o pacote inteiro dentro (comprimido, depois do #): serve para mandar poucos conteúdos por mensagem. */
export async function linkDoPacote(pacote) {
  const { comprimir } = await import('../compartilhar.js');
  return `${location.origin}${location.pathname}${PREFIXO}1.${await comprimir(JSON.stringify(pacote))}`;
}
/** Pacote de um link, ou null se o link não tiver pacote. */
export async function pacoteDoLink(hash) {
  if (!hash.startsWith(PREFIXO)) return null;
  const [versao, dados] = hash.slice(PREFIXO.length).split('.');
  if (versao !== '1' || !dados) throw new ErroApp('o link é de uma versão mais nova do app ou está cortado');
  const { descomprimir } = await import('../compartilhar.js');
  let texto;
  try { texto = await descomprimir(dados, MAX_TEXTO); } catch { throw new ErroApp('o link está cortado ou não é de um pacote'); }
  return lerPacote(texto);
}
