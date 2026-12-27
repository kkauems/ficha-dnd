// Computador, abas do mestre fora a Mesa: os cartões ficam empilhados à esquerda, só com o título, e o
// escolhido abre à direita. Nada muda de lugar na página: quem arruma é o CSS (#painel.dividido).
import { $, $$, M } from './estado.js';

const escolhidos = {}; // aba -> chave do que está aberto à direita

// Só personagem, anotação e sessão são registros: outros "details" dentro de um cartão abrem como sempre.
const registro = (sec) => (sec.matches('.m-reg, .m-sessao') ? $(':scope > details[data-chave]', sec) : null);
const chaveDe = (sec) => registro(sec)?.dataset.chave || sec.dataset.cartao;
const uidDe = (d) => d.dataset.chave.split(':')[1];

/** Cartões que se escolhem: os de título que recolhe e os registros. O primeiro da página fica como está. */
const itens = (painel) => $$(':scope > section.cartao, :scope > .m-lista > section.cartao', painel)
  .filter((sec) => sec !== painel.firstElementChild && chaveDe(sec));

function abrir(sec, sim) {
  const d = registro(sec);
  if (d) {
    d.open = sim;
    if (sim) M.abertas.add(uidDe(d)); else M.abertas.delete(uidDe(d));
  } else {
    sec.classList.toggle('recolhido', !sim);
    $(':scope > h2 > .h2-titulo', sec)?.setAttribute('aria-expanded', String(sim));
  }
  sec.classList.toggle('m-aberto', sim);
}

/** O lugar do escolhido na pilha, para a lista não pular. */
function marcador(sec) {
  const m = document.createElement('div');
  m.className = 'cartao m-marcador';
  m.setAttribute('aria-current', 'true');
  const titulo = registro(sec) ? $(':scope > summary', registro(sec)) : $(':scope > h2', sec);
  m.innerHTML = `<div class="m-marcador-titulo">${titulo.innerHTML}</div>`;
  for (const el of $$('[role], [tabindex], [id]', m)) for (const a of ['role', 'tabindex', 'id', 'aria-expanded']) el.removeAttribute(a);
  for (const el of $$('button, a', m)) el.remove();
  return m;
}

export function dividirMestre(painel) {
  if (!painel) return;
  $$('.m-marcador', painel).forEach((m) => m.remove());
  painel.classList.remove('dividido');
  painel.style.gridTemplateRows = '';
  if (!M.larga || M.aba === 'combate') return;
  const lista = itens(painel);
  if (!lista.length) return;
  // Quem acabou de ser aberto (novo, busca, "ver personagem") ganha do que já estava ao lado.
  const novo = lista.find((s) => registro(s)?.open && chaveDe(s) !== escolhidos[M.aba]);
  const achado = novo || lista.find((s) => chaveDe(s) === escolhidos[M.aba]);
  const sec = achado || lista.find((s) => !registro(s)) || lista[0];
  if (achado || !escolhidos[M.aba]) escolhidos[M.aba] = chaveDe(sec);
  for (const s of lista) abrir(s, s === sec);
  sec.before(marcador(sec));
  painel.classList.add('dividido');
  const linhas = [...painel.children].reduce((n, el) => n + (el.matches('.m-lista') ? el.children.length : 1), 0) - 1;
  painel.style.gridTemplateRows = `repeat(${linhas}, max-content) 1fr`;
  sec.style.setProperty('--linhas', linhas + 1);
}

function escolher(sec) {
  const painel = sec.closest('#painel');
  const antes = $('.m-aberto', painel);
  if (antes) abrir(antes, false); // o desenho guarda o que estava aberto: fecha antes de refazer
  escolhidos[M.aba] = chaveDe(sec);
  abrir(sec, true);
  M.ctx.render();
  $('#painel .m-aberto :is(summary, .h2-titulo)')?.focus({ preventScroll: true });
}

/** Toque no título: na pilha escolhe o cartão; no que está ao lado não recolhe. */
function aoTocarTitulo(ev) {
  if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return;
  const cab = ev.target.closest?.('#painel.dividido section.cartao > h2, #painel.dividido section.cartao:is(.m-reg, .m-sessao) > details[data-chave] > summary');
  if (!cab || ev.target.closest('button, a, input, select, label')) return;
  const sec = cab.closest('section.cartao');
  if (!itens(sec.closest('#painel')).includes(sec)) return;
  ev.preventDefault();
  ev.stopPropagation();
  if (!sec.classList.contains('m-aberto')) escolher(sec);
}
document.addEventListener('click', aoTocarTitulo, true);
document.addEventListener('keydown', aoTocarTitulo, true);

// Abertos por código, sem redesenhar.
document.addEventListener('toggle', (ev) => {
  const sec = ev.target.parentElement;
  if (!ev.target.open || !ev.target.isConnected || !sec?.matches?.('#painel.dividido section.cartao:not(.m-aberto)') || registro(sec) !== ev.target) return;
  escolher(sec);
}, true);
