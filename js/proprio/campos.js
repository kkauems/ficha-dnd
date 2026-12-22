// Campos dos formulários de conteúdo próprio. Cada um diz o caminho que edita (data-pp="ataque.dano");
// quem lê e grava é js/proprio/editor.js. Os textos da pessoa sempre passam por esc().
import { ATRIBUTOS } from '../regras.js';
import { esc, lerCaminho } from '../nucleo/utilidades.js';

const rotulado = (rotulo, campo, { classe = '', dica = '' } = {}) =>
  `<label class="campo ${classe}"><span>${rotulo}</span>${campo}${dica ? `<small class="dica">${dica}</small>` : ''}</label>`;

/** Uma linha de texto. `lista`: id de um <datalist> com sugestões. */
export const linha = (x, rotulo, caminho, { exemplo = '', max = 100, lista = '', ...op } = {}) =>
  rotulado(rotulo, `<input type="text" data-pp="${caminho}" value="${esc(lerCaminho(x, caminho))}" maxlength="${max}" placeholder="${esc(exemplo)}" autocomplete="off" ${lista ? `list="${lista}"` : ''}>`, op);

/** Dano ou bônus em dados: o editor avisa quando não dá para rolar o que foi escrito. */
export const dado = (x, rotulo, caminho, { exemplo = '2d6+3', ...op } = {}) =>
  rotulado(rotulo, `<input type="text" data-pp="${caminho}" data-pp-dado value="${esc(lerCaminho(x, caminho))}" maxlength="40" placeholder="${esc(exemplo)}" autocomplete="off" autocapitalize="off" spellcheck="false">`, op);

export const numero = (x, rotulo, caminho, { min, max, exemplo = '', decimal = false, vazio = false, redesenha = false, ...op } = {}) => {
  const v = lerCaminho(x, caminho);
  return rotulado(rotulo, `<input type="number" data-pp="${caminho}" ${redesenha ? 'data-pp-redesenha' : ''} value="${vazio && !v ? '' : esc(v ?? '')}" ${min !== undefined ? `min="${min}"` : ''} ${max !== undefined ? `max="${max}"` : ''} step="${decimal ? 'any' : 1}" inputmode="${decimal ? 'decimal' : min < 0 ? 'text' : 'numeric'}" placeholder="${esc(exemplo)}" autocomplete="off">`, op);
};

export const area = (x, rotulo, caminho, { linhas = 4, exemplo = '', ...op } = {}) =>
  rotulado(rotulo, `<textarea data-pp="${caminho}" rows="${linhas}" placeholder="${esc(exemplo)}">${esc(lerCaminho(x, caminho))}</textarea>`, op);

/** Lista de opções. `redesenha`: a escolha mostra ou esconde outros campos. */
export const escolha = (x, rotulo, caminho, opcoes, { redesenha = false, ...op } = {}) => {
  const atual = String(lerCaminho(x, caminho) ?? '');
  return rotulado(rotulo, `<select data-pp="${caminho}" ${redesenha ? 'data-pp-redesenha' : ''}>${opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === atual ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`, op);
};

export const marca = (x, rotulo, caminho, { redesenha = false } = {}) =>
  `<label class="marcador"><input type="checkbox" data-pp="${caminho}" ${redesenha ? 'data-pp-redesenha' : ''} ${lerCaminho(x, caminho) ? 'checked' : ''}><span>${rotulo}</span></label>`;

/** Etiquetas que ligam e desligam (várias de uma vez). */
export const etiquetas = (x, rotulo, caminho, opcoes) => {
  const ligadas = new Set(lerCaminho(x, caminho));
  return `<div class="campo" role="group" aria-label="${rotulo}"><span>${rotulo}</span><div class="tags">${opcoes.map(([v, t]) =>
    `<button type="button" class="tag todas" data-acao="pp-etiqueta" data-caminho="${caminho}" data-valor="${v}" aria-pressed="${ligadas.has(v)}">${esc(t)}</button>`).join('')}</div></div>`;
};

/** Os seis atributos lado a lado (valores, bônus de raça ou resistências). */
export const seisAtributos = (x, caminho, op = {}) =>
  `<div class="pp-atributos">${ATRIBUTOS.map((a) => numero(x, a.sigla, `${caminho}.${a.id}`, op)).join('')}</div>`;

/** Lista de blocos (traços, ações): cada um com os campos de `desenhar(caminho)`, excluir e o botão de adicionar. */
export const blocos = (x, caminho, { nome, novo }, desenhar) => `
  <div class="pp-blocos">
    ${(lerCaminho(x, caminho) || []).map((_, i) => `
      <div class="pp-bloco" data-bloco="${caminho}.${i}">
        ${desenhar(`${caminho}.${i}`)}
        <button type="button" class="link perigo" data-acao="pp-tirar" data-caminho="${caminho}" data-i="${i}">Excluir ${nome}</button>
      </div>`).join('')}
    <button type="button" class="botao" data-acao="pp-mais" data-caminho="${caminho}">+ ${novo}</button>
  </div>`;

/** Parte do formulário que abre e fecha; começa aberta quando já tem algo escrito. */
export const grupo = (chave, titulo, html, aberto, { resumo = '' } = {}) => `
  <details class="pp-grupo" data-pp-grupo="${chave}" ${aberto ? 'open' : ''}>
    <summary>${titulo}${resumo ? ` <small>${resumo}</small>` : ''}</summary>
    <div class="pp-grupo-corpo">${html}</div>
  </details>`;
