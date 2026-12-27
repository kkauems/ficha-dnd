// Tela de computador da ficha: colunas fixas dos lados (testes e estado) e cartões do meio em colunas.
// No celular (menos de 1024 px) nada aqui age: a página é a de sempre, numa coluna só.
import { prepararCartoes } from './cartoes.js';
import { aplicarLateral } from './lateral.js';
import { abaAtual, desenhar, quandoTrocarFicha } from '../nucleo/estado.js';
import { $, $$ } from '../nucleo/utilidades.js';
import * as Mestre from '../mestre.js';
import { ladoTestes, ladoEstado } from '../abas/lados.js';
import { ordemSalva } from './ordem.js';
import { dividir, cartoesAoLado } from './ao-lado.js';
import { VAO, quantasColunas, montarColunas } from './colunas.js';

const tela = (largura) => globalThis.matchMedia?.(`(min-width: ${largura}px)`) || { matches: false };
const TELA = tela(1024); // menu à esquerda e coluna de testes
const TELA_LARGA = tela(1280); // mais a coluna de estado, à direita

// Nestes grupos se joga: os testes ficam à mão. Nos outros o espaço vai para os cartões.
const GRUPOS_COM_TESTES = ['acoes', 'aventura'];

function preencher(lado, html) {
  const rolagem = lado.scrollTop;
  const abertos = new Set($$('details[open][data-chave]', lado).map((d) => d.dataset.chave));
  lado.innerHTML = html;
  lado.hidden = !html;
  for (const d of $$('details[data-chave]', lado)) if (abertos.has(d.dataset.chave)) d.open = true;
  lado.scrollTop = rolagem;
  lado.dataset.rolagem = rolagem; // o painel de detalhe entra depois e devolve a rolagem
}

/** Desenha as colunas fixas. Vem antes dos cálculos, para os números delas entrarem junto. */
export function desenharLados(grupo) {
  const esq = TELA.matches && GRUPOS_COM_TESTES.includes(grupo);
  const dir = TELA_LARGA.matches;
  document.body.classList.toggle('com-testes', esq);
  document.body.classList.toggle('com-estado', dir);
  preencher($('#lado-testes'), esq ? ladoTestes() : '');
  preencher($('#lado-estado'), dir ? ladoEstado(abaAtual) : '');
  for (const id of ['#lado-testes', '#lado-estado']) prepararCartoes($(id), 'lado');
}

/** Tira do meio o que já está na coluna de estado e, no Combate, põe os ataques em primeiro. */
export function tirarRepetidos(painel) {
  if (!TELA_LARGA.matches) return;
  for (const sec of $$(':scope > .morte, :scope > .aviso-caido, :scope > [data-lado], :scope > .cartao > [data-lado]', painel)) sec.remove();
  if (abaAtual === 'combate' && !ordemSalva.cartoes.combate?.length) {
    const ataques = $(':scope > [data-ordem="Ataques"]', painel);
    if (ataques) painel.prepend(ataques);
  }
}

// Itens de lista que abrem no painel lateral, pelo começo do data-chave.
const NO_PAINEL = ['magia', 'etiqueta', 'item', 'ataque', 'caalt', 'recurso', 'sua', 'carac', 'talento', 'opcao', 'ferramenta', 'sessao', 'missao', 'npc', 'link', 'tempo', 'treino', 'comp', 'origem'];
const lateral = {
  seletor: NO_PAINEL.map((p) => `details[data-chave^="${p}-"]`).join(', '),
  ativo: () => TELA.matches && !Mestre.ativo() && window.FichaTema?.ler().detalhes !== 'embaixo',
  redesenhar: () => desenhar(),
};
export const lateralFicha = (main, painel) => aplicarLateral(main, painel, lateral);

let colunasAtuais = 1;
let lembranca = { chave: '', colunas: new Map() };
quandoTrocarFicha(() => { lembranca = { chave: '', colunas: new Map() }; });

// Onde se joga tudo fica à vista; nas outras páginas, um cartão por vez se a pessoa escolheu "Ao lado".
const aoLado = () => TELA.matches && !['mesa', 'sessao'].includes(abaAtual) && cartoesAoLado('ficha');
const colunasDe = (painel) => (TELA.matches && painel && !aoLado() ? quantasColunas(painel.clientWidth) : 1);

/** Divide em colunas cada sequência de cartões. O que não é cartão (dicas, filtros) e o cartão .larga seguem na largura toda. */
export function emColunas(painel) {
  colunasAtuais = colunasDe(painel);
  dividir(painel, aoLado() ? { pagina: abaAtual } : null);
  $$(':scope > section.cartao', painel).forEach((sec, i) => { sec.dataset.pos = i; });
  if (colunasAtuais < 2) return;
  const chave = `${abaAtual}:${colunasAtuais}`;
  if (lembranca.chave !== chave) lembranca = { chave, colunas: new Map() };

  // Mede os cartões já na largura da coluna.
  painel.style.width = `${(painel.clientWidth - VAO * (colunasAtuais - 1)) / colunasAtuais}px`;
  const altura = new Map([...painel.children].map((el) => [el, el.offsetHeight]));
  painel.style.width = '';

  montarColunas(painel, colunasAtuais, lembranca.colunas, {
    alturaDe: (el) => altura.get(el),
    chaveDe: (el) => el.dataset.ordem,
    ehCartao: (el) => el.matches('section.cartao:not(.larga)'),
  });
}

// A janela mudou de tamanho: redesenha só quando muda o número de colunas ou as colunas dos lados.
const refazer = () => { if (!Mestre.ativo() && $('#painel')) desenhar(); };
TELA.addEventListener?.('change', refazer);
TELA_LARGA.addEventListener?.('change', refazer);
globalThis.addEventListener?.('resize', () => { if (TELA.matches && colunasDe($('#painel')) !== colunasAtuais) refazer(); });
