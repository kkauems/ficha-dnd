// "Organizar esta página": janela que muda a ordem dos cartões da aba e das sub-abas do grupo.
import { abaAtual, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, $$, esc } from '../nucleo/utilidades.js';
import { setasDeOrdem } from '../nucleo/botoes.js';
import { toast } from '../interface.js';
import { GRUPOS, ordemSalva, salvarOrdem, subsDe, grupoDaAba } from './ordem.js';

/** Põe o botão no fim do painel quando há o que ordenar (mais de um cartão ou de uma sub-aba). */
export function botaoOrganizar(painel, grupo) {
  if ($$(':scope > section.cartao', painel).length > 1 || subsDe(grupo).length > 1) {
    painel.insertAdjacentHTML('beforeend', '<button type="button" class="link organizar-pagina" data-acao="organizar-pagina">Organizar esta página</button>');
  }
}

/**
 * Na ordem escolhida (data-pos), que no computador não é a do HTML: lá os cartões ficam divididos em colunas.
 * Com algum cartão no alto por ter algo ativo, vale o lugar de sempre de cada um (data-repouso).
 */
function cartoesDaPagina() {
  const lugar = (sec) => Number(sec.dataset.repouso ?? sec.dataset.pos);
  return $$('#painel section.cartao[data-pos]').sort((a, b) => lugar(a) - lugar(b))
    .map((sec) => ({ id: sec.dataset.ordem, nome: sec.dataset.nomeOrdem, subiu: 'destaque' in sec.dataset && 'repouso' in sec.dataset }));
}

function desenharOrdem() {
  const g = grupoDaAba(abaAtual);
  const cartoes = cartoesDaPagina();
  const subs = subsDe(g);
  const nomeAba = (GRUPOS[g].find(([id]) => id === abaAtual) || [, ''])[1];
  const linha = (tipo, nome, i, n) => `
    <li><span>${esc(nome)}</span>
      <div class="controles-ordem">
        ${setasDeOrdem([`data-acao="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="-1"`, `Subir ${nome}`, i === 0],
          [`data-acao="or-mover" data-tipo="${tipo}" data-i="${i}" data-dir="1"`, `Descer ${nome}`, i === n - 1])}
      </div></li>`;
  const mexido = (ordemSalva.cartoes[abaAtual]?.length) || (ordemSalva.subs[g]?.length);
  $('#or-corpo').innerHTML = `
    ${cartoes.length > 1 ? `<h3>Cartões de ${esc(nomeAba)}</h3>
    <ul class="lista-ordem">${cartoes.map((c, i) => linha('cartao', c.nome, i, cartoes.length)).join('')}</ul>
    ${cartoes.some((c) => c.subiu) ? '<p class="dica">Cartão com algo ativo sobe sozinho. Quando acaba, volta para o lugar desta lista.</p>' : ''}` : ''}
    ${subs.length > 1 ? `<h3>Sub-abas</h3>
    <ul class="lista-ordem">${subs.map(([, nome], i) => linha('sub', nome, i, subs.length)).join('')}</ul>` : ''}
    ${mexido ? '<button type="button" class="link" data-acao="or-padrao">Voltar à ordem original desta página</button>' : ''}`;
}

function abrirOrdem() {
  desenharOrdem();
  const dlg = $('#ordem');
  if (!dlg.open) dlg.showModal();
}

/** A barra de sub-abas guarda o grupo desenhado; sem ele, é refeita na ordem nova. */
function refazerBarraSub() {
  const barra = $('#barra-sub');
  if (barra) delete barra.dataset.grupo;
}

function moverOrdem(tipo, i, dir) {
  const g = grupoDaAba(abaAtual);
  const lista = tipo === 'sub' ? subsDe(g).map(([id]) => id) : cartoesDaPagina().map((c) => c.id);
  const j = i + dir;
  if (j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  if (tipo === 'sub') ordemSalva.subs[g] = lista;
  else ordemSalva.cartoes[abaAtual] = lista;
  salvarOrdem();
  if (tipo === 'sub') refazerBarraSub();
  desenhar();
  desenharOrdem();
  // Mantém o foco no botão do item que andou, para dar vários toques seguidos.
  const alvo = $(`#or-corpo [data-acao="or-mover"][data-tipo="${tipo}"][data-i="${j}"][data-dir="${dir}"]`);
  (alvo && !alvo.disabled ? alvo : $(`#or-corpo [data-acao="or-mover"][data-tipo="${tipo}"][data-i="${j}"]:not([disabled])`))?.focus();
}

registrar('organizar-pagina', () => abrirOrdem());
registrar('or-mover', (alvo) => moverOrdem(alvo.dataset.tipo, Number(alvo.dataset.i), Number(alvo.dataset.dir)));
registrar('or-padrao', () => {
  Reflect.deleteProperty(ordemSalva.cartoes, abaAtual);
  Reflect.deleteProperty(ordemSalva.subs, grupoDaAba(abaAtual));
  salvarOrdem();
  refazerBarraSub();
  desenhar();
  desenharOrdem();
  return toast('Ordem original de volta', 'sucesso');
});
