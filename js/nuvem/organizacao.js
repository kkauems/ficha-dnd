// A organização das páginas na conta: vai num documento próprio da pasta `conteudo`, junto dos
// Ajustes (a pasta é registrada em preferencias.js). Quem muda dispara `organizacao-mudou`.
import { $ } from '../nucleo/utilidades.js';
import { organizacao, guardar } from '../ui/organizacao.js';
import { juntar } from './preferencias-regras.js';
import { deLocal, paraLocal, anotarOrganizacao, textoDe, camposDe } from './organizacao-regras.js';

export const ID_ORG = 'organizacao';
const CHAVE = 'ficha-dnd:organizacao-datas'; // a data de cada escolha deste aparelho

function ler() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; }
}
function gravar(sombra) {
  try { localStorage.setItem(CHAVE, JSON.stringify(sombra)); } catch { /* sem espaço */ }
}
export function atualizarOrganizacao(data = Date.now()) {
  const sombra = anotarOrganizacao(ler(), deLocal(organizacao), data);
  gravar(sombra);
  return sombra;
}

let mudouTela = false;
export function receberOrganizacao(texto) {
  const antes = atualizarOrganizacao();
  const sombra = juntar(antes, camposDe(texto));
  gravar(sombra);
  if (Object.entries(sombra).some(([k, x]) => antes[k]?.v !== x.v)) {
    paraLocal(sombra, organizacao);
    ['ficha', 'mestre', 'recolhidos'].forEach(guardar);
    mudouTela = true;
  }
  return textoDe(sombra);
}
export const textoOrganizacao = () => {
  const sombra = atualizarOrganizacao();
  return Object.keys(sombra).length ? textoDe(sombra) : null;
};

/** Diz se a tela precisa ser refeita; as sub-abas da ficha são redesenhadas do zero. */
export function organizacaoChegou() {
  if (!mudouTela) return false;
  mudouTela = false;
  const barra = $('#barra-sub');
  if (barra) delete barra.dataset.grupo;
  return true;
}
