// Lista de cartão, uma peça só (design system, "Linha de lista"): a linha que abre o detalhe, o fim do detalhe,
// o título com "+ Adicionar", o grupo que recolhe e o cartão vazio. O desenho mora em css/pecas.css.
// Por baixo da linha há um <details data-chave>: o painel ao lado, a busca e o que estava aberto dependem dele.
import { esc } from './utilidades.js';

/**
 * Uma linha: tocar nela abre o detalhe. Todos os textos são HTML pronto.
 * `apoio`: a linha de baixo; `acoes`: até dois botões; `corpo`: leitura, campos e, por último, fimDetalhe().
 * `digitado`: o nome é da pessoa, então não é traduzido.
 */
export function linha({ chave, nome, apoio = '', acoes = '', corpo, classe = '', atributos = '', digitado = false }) {
  return `
    <li class="linha ${classe}" ${atributos}>
      <details data-chave="${esc(chave)}">
        <summary><span class="linha-texto"><b class="linha-nome" ${digitado ? 'data-sem-traducao' : ''}>${nome}</b>${apoio ? `<small class="linha-apoio">${apoio}</small>` : ''}</span></summary>
        <div class="linha-corpo">${corpo}</div>
      </details>
      ${acoes ? `<div class="linha-acoes">${acoes}</div>` : ''}
    </li>`;
}

/** Os pedaços que têm texto, com um ponto entre eles. */
export const juntar = (...partes) => partes.filter((p) => String(p ?? '').trim()).join(' · ');

/** Texto que a pessoa lê no detalhe, com as quebras de linha dela. */
export const leitura = (t) => (String(t ?? '').trim() ? `<p class="leitura">${esc(String(t).trim())}</p>` : '');

/** Campos de montar, usados de vez em quando: ficam recolhidos dentro do detalhe. Nascem abertos se `aberto`. */
export const maisCampos = (chave, titulo, html, aberto = false) => `
  <details class="mais-campos" data-chave="${esc(chave)}" ${aberto ? 'open' : ''}><summary>${titulo}</summary><div class="linha-corpo">${html}</div></details>`;

/** Fim do detalhe: links à esquerda e, à direita, o de excluir. */
export const fimDetalhe = (links, excluir = '') => `<div class="linha-fim"><span>${links}</span>${excluir}</div>`;
export const linkExcluir = (atributos, texto) => `<button type="button" class="link perigo" ${atributos}>${texto}</button>`;
/** Excluir um item de uma lista da ficha (js/ui/listas.js): acontece na hora, com Desfazer. */
export const excluirDaLista = (lista, i, texto) => linkExcluir(`data-acao="remover" data-lista="${esc(lista)}" data-i="${i}"`, texto);

/** "+ Adicionar" no título do cartão. `oque` completa o nome do botão para o leitor de tela. */
export const adicionar = (atributos, oque) => `<button type="button" class="link" ${atributos} aria-label="${esc(`Adicionar ${oque}`)}">+ Adicionar</button>`;

/** Lista sem nada: uma frase e o botão que resolve. */
export const vazio = (frase, botao = '') => `<div class="vazio-bloco"><p class="vazio">${frase}</p>${botao}</div>`;
export const botaoVazio = (atributos, texto) => `<button type="button" class="botao largo" ${atributos}>${texto}</button>`;

/** Título de um grupo dentro do cartão (nível, tipo): discreto, com a mesma seta de recolher do cartão. */
export const tituloGrupo = (atributos, nome, conta, aberto) => `
  <li class="grupo"><button type="button" ${atributos} aria-expanded="${aberto}">${nome} <small>${conta}</small></button></li>`;
