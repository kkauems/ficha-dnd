// Cartões ao lado, só no computador: à esquerda ficam os títulos e à direita o conteúdo de um cartão por vez.
// Vale para a ficha e o modo mestre; a escolha entre "Ao lado" e "No lugar" fica nos Ajustes, uma para cada modo.
// Nada muda de lugar na página: quem arruma é o CSS (#painel.dividido, em css/computador.css).
import { $, $$ } from '../nucleo/utilidades.js';
import { ajustarAlturas } from '../nucleo/campos.js';

const escolhidos = {}; // página -> chave do que está aberto à direita
let atual = null; // { pagina, marcar } da última página dividida

/** `modo`: 'ficha' ou 'mestre'. As duas preferências vão para a conta (js/nuvem/preferencias.js). */
export const cartoesAoLado = (modo) => window.FichaTema?.ler()[modo === 'mestre' ? 'cartoesMestre' : 'cartoes'] === 'lado';

// Só personagem, anotação e sessão são registros: outros "details" dentro de um cartão abrem como sempre.
const registro = (sec) => (sec.matches('.m-reg, .m-sessao') ? $(':scope > details[data-chave]', sec) : null);
const chaveDe = (sec) => registro(sec)?.dataset.chave || sec.dataset.cartao;

/** Cartões que se escolhem. O que comanda a lista de baixo (busca, filtro, "+ Registro") fica sempre à vista. */
const itens = (painel) => $$(':scope > section.cartao, :scope > .m-lista > section.cartao', painel)
  .filter((sec) => chaveDe(sec) && !('comando' in sec.dataset));

function abrir(sec, sim) {
  const d = registro(sec);
  if (d) {
    d.open = sim;
    atual?.marcar?.(d, sim);
  } else {
    sec.classList.toggle('recolhido', !sim);
    $(':scope > h2 > .h2-titulo', sec)?.setAttribute('aria-expanded', String(sim));
  }
  sec.classList.toggle('ao-lado', sim);
}

/** O lugar do escolhido na lista de títulos, para ela não pular. */
function marcador(sec) {
  const m = document.createElement('div');
  m.className = `cartao no-lado ${registro(sec) ? 'de-registro' : ''}`;
  m.setAttribute('aria-hidden', 'true'); // o título de verdade está ao lado
  m.innerHTML = `<div>${(registro(sec) ? $(':scope > summary', registro(sec)) : $(':scope > h2', sec)).innerHTML}</div>`;
  for (const el of $$('[role], [tabindex], [id]', m)) for (const a of ['role', 'tabindex', 'id', 'aria-expanded']) el.removeAttribute(a);
  for (const el of $$('button, a', m)) el.remove();
  return m;
}

/** Arruma a página já desenhada. Sem `opcoes`, volta ao normal: cada cartão abre no lugar. */
export function dividir(painel, opcoes) {
  if (!painel) return;
  $$('.no-lado', painel).forEach((m) => m.remove());
  $$('.ao-lado', painel).forEach((sec) => sec.classList.remove('ao-lado'));
  painel.classList.remove('dividido');
  painel.style.gridTemplateRows = '';
  atual = opcoes || null;
  const lista = opcoes ? itens(painel) : [];
  if (lista.length < 2) { atual = null; return; }
  const { pagina } = opcoes;
  // Quem acabou de ser aberto (novo, busca, "ver personagem") ganha do que já estava ao lado.
  const novo = lista.find((s) => registro(s)?.open && chaveDe(s) !== escolhidos[pagina]);
  const achado = novo || lista.find((s) => chaveDe(s) === escolhidos[pagina]);
  const sec = achado || lista[0];
  if (achado) escolhidos[pagina] = chaveDe(sec);
  for (const s of lista) abrir(s, s === sec);
  sec.before(marcador(sec));
  painel.classList.add('dividido');
  // Filtros e avisos antes do primeiro cartão ocupam a largura toda; o escolhido começa abaixo deles.
  const filhos = [...painel.children];
  const antes = filhos.findIndex((el) => el.matches('section.cartao, .no-lado, .m-lista'));
  filhos.forEach((el, i) => el.classList.toggle('largura-toda', i < antes));
  const linhas = filhos.reduce((n, el) => n + (el.matches('.m-lista') ? el.children.length : 1), 0) - 1;
  painel.style.gridTemplateRows = `repeat(${linhas}, max-content) 1fr`;
  sec.style.setProperty('--linha', antes + 1);
  sec.style.setProperty('--linhas', linhas + 1 - antes);
  ajustarAlturas($$('textarea', sec));
}

/** Este cartão é um dos títulos da página dividida? */
export const estaNaLista = (sec) => Boolean(sec.closest('#painel.dividido')) && itens(sec.closest('#painel')).includes(sec);

/** Mostra o cartão ao lado e volta ao começo dele, sem redesenhar a página. */
export function escolher(sec) {
  if (sec.classList.contains('ao-lado')) return;
  const painel = sec.closest('#painel');
  escolhidos[atual.pagina] = chaveDe(sec);
  for (const s of itens(painel)) if (s !== sec && registro(s)?.open) abrir(s, false);
  dividir(painel, atual);
  sec.scrollTop = 0;
  // A lista pode estar rolada: o cartão fica preso no alto (sticky) e já aparece.
  $(':scope > h2 > .h2-titulo, :scope > details > summary', sec)?.focus({ preventScroll: true });
}

// Registro: o toque no título escolhe; no que já está ao lado não recolhe. Os cartões passam por js/ui/cartoes.js.
document.addEventListener('click', (ev) => {
  const cab = ev.target.closest?.('#painel.dividido section.cartao > details[data-chave] > summary');
  const sec = cab?.closest('section.cartao');
  if (!sec || registro(sec) !== cab.parentElement || ev.target.closest('button, a, input, select, label')) return;
  ev.preventDefault();
  escolher(sec);
}, true);

// Abertos por código, sem redesenhar.
document.addEventListener('toggle', (ev) => {
  const sec = ev.target.parentElement;
  if (ev.target.open && ev.target.isConnected && sec?.matches?.('#painel.dividido section.cartao:not(.ao-lado)') && registro(sec) === ev.target) escolher(sec);
}, true);
