// A janela "Conteúdo próprio" (#proprio): a lista do que a pessoa criou e a troca entre as telas dela.
// As outras telas se registram: editor (editor.js), exportar e importar (trocas.js).
import { ficha, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, $$, esc } from '../nucleo/utilidades.js';
import { desenharEscolha } from '../nucleo/janela-escolha.js';
import { desenharSeletor } from '../magias/seletor.js';
import { toast } from '../interface.js';
import { CATEGORIAS, nomeConteudo } from './formato.js';
import { guardarProprios, listarProprios } from './acervo.js';
import { listarEmprestados, conteudoPorId } from './catalogo.js';
import { resumoConteudo } from './detalhes.js';

const telas = new Map();
/** { titulo(), sub(), corpo(), rodape(), aoSair() }: só `titulo` e `corpo` são obrigatórios. */
export const registrarTela = (nome, tela) => telas.set(nome, tela);

let atual = '';
let filtro = '';
let busca = '';

export const telaAtual = () => atual;

/** O elemento com foco, pelo id e pelos data- dele, para devolver o foco depois de trocar o HTML. */
const marcaDe = (el) => JSON.stringify([el.id, el.tagName, { ...el.dataset }]);
function lembrarFoco() {
  const el = document.activeElement;
  if (!el?.closest?.('#pp-corpo, #pp-rodape')) return () => {};
  const marca = marcaDe(el);
  return () => $$('#pp-corpo *, #pp-rodape *').find((x) => marcaDe(x) === marca)?.focus({ preventScroll: true });
}

const GRUPO = 'details[data-pp-grupo]';
/** Desenha a tela atual. Com `manter`, ficam a rolagem e os grupos abertos (o formulário só ganhou ou perdeu um campo). */
export function desenharJanela({ manter = false } = {}) {
  const t = telas.get(atual);
  const corpo = $('#pp-corpo');
  const y = manter ? corpo.scrollTop : 0;
  const devolverFoco = lembrarFoco();
  const abertos = manter ? $$(GRUPO, corpo).filter((d) => d.open).map((d) => d.dataset.ppGrupo) : [];
  $('#pp-titulo').textContent = t.titulo();
  $('#pp-sub').textContent = t.sub?.() || '';
  corpo.innerHTML = t.corpo();
  for (const d of $$(GRUPO, corpo)) if (abertos.includes(d.dataset.ppGrupo)) d.open = true;
  const rodape = t.rodape?.() || '';
  $('#pp-rodape').innerHTML = rodape;
  $('#pp-rodape').hidden = !rodape;
  corpo.scrollTop = y;
  devolverFoco();
}

/** Vai para uma tela da janela e a abre se estiver fechada. */
export function irParaTela(nome) {
  if (atual && atual !== nome) telas.get(atual)?.aoSair?.();
  atual = nome;
  desenharJanela();
  const dlg = $('#proprio');
  if (!dlg.open || dlg.classList.contains('fechando')) dlg.showModal();
}

// ---------- a lista ----------

const linha = (x, botao) => `
  <li class="sel-item">
    <div class="sel-texto">
      <b>${esc(nomeConteudo(x))}</b>
      <small>${esc(resumoConteudo(x))}</small>
      ${x.pacote || x.autor ? `<small>${esc([x.pacote, x.autor && `de ${x.autor}`].filter(Boolean).join(' · '))}</small>` : ''}
    </div>
    ${botao}
  </li>`;

function corpoLista() {
  const tudo = listarProprios();
  const termo = busca.trim().toLowerCase();
  const mostrados = tudo.filter((x) => (!filtro || x.categoria === filtro) && (!termo || `${x.nome} ${x.pacote} ${x.autor}`.toLowerCase().includes(termo)))
    .sort((a, b) => nomeConteudo(a).localeCompare(nomeConteudo(b), 'pt-BR'));
  const daFicha = listarEmprestados();
  const criar = CATEGORIAS.filter((c) => !filtro || c.id === filtro);
  const quantos = (id) => tudo.filter((x) => x.categoria === id).length;
  return `
    ${tudo.length ? `<div class="tags pp-filtros">${[['', 'Tudo', tudo.length], ...CATEGORIAS.map((c) => [c.id, c.plural, quantos(c.id)])].map(([id, nome, n]) =>
      `<button type="button" class="tag todas" data-acao="pp-filtro" data-id="${id}" aria-pressed="${filtro === id}">${nome} ${n}</button>`).join('')}</div>` : ''}
    <div class="${criar.length > 1 ? 'grade-2' : ''} pp-criar">${criar.map((c) => `<button type="button" class="botao" data-acao="proprio-criar" data-cat="${c.id}">+ ${c.nome}</button>`).join('')}</div>
    ${tudo.length > 8 ? `<input id="pp-busca" type="search" placeholder="Buscar no seu conteúdo" autocomplete="off" value="${esc(busca)}">` : ''}
    <ul class="lista-magias" id="pp-lista">${htmlLinhas(mostrados, tudo.length)}</ul>
    ${daFicha.length ? `
      <h3>Vieram com esta ficha</h3>
      <p class="dica">Funcionam nela, mas não estão no seu conteúdo. Guarde para usar em outras fichas e poder editar.</p>
      <ul class="lista-magias">${daFicha.map((x) => linha(x, `<button type="button" class="botao pequeno" data-acao="pp-guardar" data-id="${x.id}">Guardar</button>`)).join('')}</ul>` : ''}`;
}
const htmlLinhas = (lista, total) => lista.map((x) => linha(x, `<button type="button" class="botao pequeno" data-acao="proprio-editar" data-id="${x.id}" aria-label="Editar ${esc(nomeConteudo(x))}">Editar</button>`)).join('')
  || `<li class="vazio">${total ? 'Nada encontrado.' : 'Nada criado ainda. Escolha acima o que criar, ou importe um pacote que alguém mandou.'}</li>`;

registrarTela('lista', {
  titulo: () => 'Conteúdo próprio',
  sub: () => 'O que você cria aparece nas listas do app, junto do que vem dos livros.',
  corpo: corpoLista,
  rodape: () => `
    <button type="button" class="botao" data-acao="pp-importar">Importar pacote</button>
    <button type="button" class="botao" data-acao="pp-exportar" ${listarProprios().length ? '' : 'disabled'}>Exportar pacote</button>`,
});

registrar('proprio-abrir', (alvo) => { filtro = alvo.dataset.cat || ''; busca = ''; irParaTela('lista'); });
registrar('pp-voltar', () => irParaTela('lista'));
registrar('pp-filtro', (alvo) => { filtro = alvo.dataset.id; desenharJanela(); });
registrar('pp-guardar', (alvo) => {
  const x = conteudoPorId(alvo.dataset.id);
  const erro = x ? guardarProprios([x]) : 'Não encontrei esse conteúdo.';
  toast(erro || `${nomeConteudo(x)} guardado no seu conteúdo`, erro ? 'erro' : 'sucesso');
  desenharJanela({ manter: true });
});

document.addEventListener('input', (ev) => {
  if (ev.target.id !== 'pp-busca') return;
  busca = ev.target.value;
  const y = ev.target.selectionStart;
  desenharJanela({ manter: true });
  $('#pp-busca')?.focus();
  $('#pp-busca')?.setSelectionRange(y, y);
});

// Enter num campo enviaria o formulário e fecharia a janela: aqui ele só conclui o campo.
$('#proprio')?.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.target.tagName !== 'INPUT' || ev.target.type === 'checkbox') return;
  ev.preventDefault();
  ev.target.blur();
});

// Ao fechar, a tela e a lista que ficaram por baixo mostram o que mudou.
$('#proprio')?.addEventListener('close', (ev) => {
  if (ev.target.id !== 'proprio') return;
  telas.get(atual)?.aoSair?.();
  atual = '';
  if (!ficha) return;
  desenhar();
  if ($('#escolha')?.open) desenharEscolha();
  if ($('#seletor')?.open) desenharSeletor();
  for (const fn of aoFechar) fn();
});
const aoFechar = [];
/** Outras janelas que listam conteúdo se redesenham quando esta fecha. */
export const quandoFecharProprio = (fn) => aoFechar.push(fn);

export const focarPrimeiro = () => $$('#pp-corpo input, #pp-corpo textarea')[0]?.focus();
