// Campos de formulário ligados à ficha (data-campo="caminho") e listas que mudam de ordem.
// O app.js trata a edição (aoEditar) e as ações organizar/mover.
import { ficha } from './estado.js';
import { esc, lerCaminho } from './utilidades.js';
import { setasDeOrdem } from './botoes.js';

// Listas em modo de organizar (estado só da tela, não vai para o backup).
export const organizando = new Set();

/** `aria`: nome do campo para o leitor de tela quando não há rótulo escrito (o placeholder serve, se houver). */
export function campo(caminho, { rotulo, aria = '', tipo = 'text', min, max, classe = '', placeholder = '', modo, rerender } = {}) {
  const valor = lerCaminho(ficha, caminho);
  const attrs = [
    `data-campo="${caminho}"`,
    `type="${tipo}"`,
    `value="${esc(valor)}"`,
    placeholder ? `placeholder="${esc(placeholder)}"` : '',
    !rotulo && (aria || placeholder) ? `aria-label="${esc(aria || placeholder)}"` : '',
    min !== undefined ? `min="${min}"` : '',
    max !== undefined ? `max="${max}"` : '',
    modo ? `inputmode="${modo}"` : '',
    tipo === 'number' ? 'data-tipo="num"' : '',
    rerender ? 'data-rerender' : '',
    'autocomplete="off"',
  ].filter(Boolean).join(' ');
  const input = `<input ${attrs}>`;
  return rotulo ? `<label class="campo ${classe}"><span>${rotulo}</span>${input}</label>` : input;
}

/**
 * As caixas crescem com o texto (até 60% da tela; depois rolam por dentro).
 * Primeiro solta todas, depois mede todas e só então muda: medir e mudar uma por uma
 * faz o navegador recalcular a página inteira a cada caixa.
 */
export function ajustarAlturas(caixas) {
  const visiveis = [...caixas].filter((t) => t.offsetParent);
  for (const t of visiveis) t.style.height = 'auto';
  const max = Math.round(window.innerHeight * 0.6);
  const alvos = visiveis.map((t) => t.scrollHeight + 2);
  visiveis.forEach((t, i) => {
    t.style.height = `${Math.min(alvos[i], max)}px`;
    t.classList.toggle('rolando', alvos[i] > max);
  });
}
export const ajustarAltura = (t) => ajustarAlturas([t]);

export function texto(caminho, rotulo, linhas = 5) {
  return `<label class="campo"><span>${rotulo}</span><textarea data-campo="${caminho}" rows="${linhas}">${esc(lerCaminho(ficha, caminho))}</textarea></label>`;
}

export function selecao(caminho, opcoes, { rotulo, aria = '', rerender } = {}) {
  const atual = String(lerCaminho(ficha, caminho));
  const ops = opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === atual ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const sel = `<select data-campo="${caminho}" ${!rotulo && aria ? `aria-label="${esc(aria)}"` : ''} ${rerender ? 'data-rerender' : ''}>${ops}</select>`;
  return rotulo ? `<label class="campo"><span>${rotulo}</span>${sel}</label>` : sel;
}

export function marcador(caminho, rotulo) {
  const v = lerCaminho(ficha, caminho);
  return `<label class="marcador"><input type="checkbox" data-campo="${caminho}" data-tipo="bool" ${v ? 'checked' : ''}><span>${rotulo}</span></label>`;
}

/**
 * Lista que pode mudar de ordem: mostra "Organizar" e, nesse modo, troca a lista pela
 * versão compacta (só o nome, com ↑ ↓). A ordem é a mesma em todo o app e no PDF.
 * `resumo`: o que se diz da lista inteira (peso, sintonia), na mesma linha do "Organizar".
 */
export function ordenavel(lista, html, resumo = '') {
  const itens = lerCaminho(ficha, lista) || [];
  if (itens.length < 2) { organizando.delete(lista); return (resumo ? `<div class="barra-lista"><span class="dica">${resumo}</span></div>` : '') + html; }
  const modo = organizando.has(lista);
  const nome = (x) => x.nome || x.titulo || x.url || 'Sem nome';
  const barra = `<div class="barra-lista"><span class="dica">${modo ? 'Use ↑ ↓ para mudar a ordem.' : resumo}</span><button class="link" data-acao="organizar" data-chave="${esc(lista)}">${modo ? 'Concluir' : 'Organizar'}</button></div>`;
  if (!modo) return barra + html;
  return `${barra}<ul class="lista-ordem">${itens.map((x, i) => `
    <li><span>${esc(nome(x))}</span>
      <div class="controles-ordem">
        ${setasDeOrdem([`data-acao="mover" data-lista="${esc(lista)}" data-i="${i}" data-dir="-1"`, `Subir ${nome(x)}`, i === 0],
          [`data-acao="mover" data-lista="${esc(lista)}" data-i="${i}" data-dir="1"`, `Descer ${nome(x)}`, i === itens.length - 1])}
      </div></li>`).join('')}</ul>`;
}

/** Bolinhas de usos (espaços de magia, recursos): tocar marca ou desmarca. */
export function pipsEspacos(total, usados, acao, extra, rotulo) {
  return Array.from({ length: total }, (_, k) => `
    <button class="pip ${k < usados ? 'usado' : ''}" data-acao="${acao}" ${extra} data-k="${k}"
      aria-label="${rotulo} ${k + 1}: ${k < usados ? 'usado' : 'livre'}"></button>`).join('');
}
