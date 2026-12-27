// A ficha do jogador em PDF dentro do cartão dele no Grupo: as mesmas páginas do arquivo, uma por vez, passando
// para o lado. Mostra a última versão que chegou (js/mestre/fichas-grupo.js) e busca a nova quando ela muda.
import { contaAtiva } from '../nuvem/conta.js';
import { falha } from '../nucleo/erros.js';
import { $, $$ } from '../nucleo/utilidades.js';
import { ic } from '../icones.js';
import { esc, M, acao, pjPorUid } from './estado.js';
import { fichaDoCartao } from './convite.js';
import { buscarFicha, contaDoCartao, guardarCopia, lerCopia, temFicha } from './fichas-grupo.js';

const ESPERA = 60000; // entre uma busca e outra da mesma ficha
const LARGURA = 780; // da página em css/pdf.css
const prontas = new Map(); // uid do cartão → { em, paginas: [elementos], pagina }
const buscas = new Map(); // uid do cartão → { quando, msg }
const fazendo = new Set();

/** Lugar da prévia e os botões que abrem a ficha. As páginas entram depois, só com o cartão aberto. */
export function htmlPrevia(p) {
  if (!temFicha(p)) return '';
  return `
      <div class="botoes">
        <button type="button" class="botao destaque" data-m="ficha-abrir" data-uid="${p.uid}" data-vista="app">Ver no app</button>
        <button type="button" class="botao" data-m="ficha-abrir" data-uid="${p.uid}">Ampliar PDF</button>
      </div>
      <div class="previa" data-previa="${p.uid}" data-sem-gesto></div>`;
}

const lugares = (uid) => $$('.previa', $('#painel') || document).filter((el) => el.dataset.previa === uid);

function marcarPagina(el, x) {
  const n = x.paginas.length;
  $('.previa-conta', el).textContent = `Página ${x.pagina + 1} de ${n}`;
  const [antes, depois] = $$('.previa-barra .icone', el);
  antes.disabled = x.pagina === 0;
  depois.disabled = x.pagina === n - 1;
}

function irPara(el, x, pagina, comportamento = 'auto') {
  const trilho = $('.previa-paginas', el);
  trilho.scrollTo({ left: pagina * trilho.clientWidth, behavior: comportamento });
}

/** A página tem a largura do papel; aqui ela encolhe até a do cartão. */
const ajuste = globalThis.ResizeObserver && new ResizeObserver((lista) => {
  for (const { target: el } of lista) {
    const x = prontas.get(el.dataset.previa);
    const trilho = $('.previa-paginas', el);
    if (!x || !trilho?.clientWidth) continue;
    trilho.style.setProperty('--reduz', trilho.clientWidth / LARGURA);
    irPara(el, x, x.pagina);
  }
});

function por(el, uid, x) {
  el.innerHTML = `
    <div class="impressao previa-paginas" data-m="ficha-abrir" data-uid="${esc(uid)}" role="group" aria-label="Ficha em PDF" tabindex="0"></div>
    ${x.paginas.length > 1 ? `<div class="previa-barra">
      <button type="button" class="icone" data-m="previa-pagina" data-uid="${esc(uid)}" data-d="-1" aria-label="Página anterior">${ic('seta-cima')}</button>
      <span class="previa-conta" role="status"></span>
      <button type="button" class="icone" data-m="previa-pagina" data-uid="${esc(uid)}" data-d="1" aria-label="Próxima página">${ic('seta-baixo')}</button>
    </div>` : ''}`;
  const trilho = $('.previa-paginas', el);
  trilho.append(...x.paginas);
  if (x.paginas.length > 1) {
    marcarPagina(el, x);
    trilho.addEventListener('scroll', () => {
      if (!trilho.clientWidth) return;
      const agora = Math.min(x.paginas.length - 1, Math.max(0, Math.round(trilho.scrollLeft / trilho.clientWidth)));
      if (agora !== x.pagina) { x.pagina = agora; marcarPagina(el, x); }
    }, { passive: true });
  }
  ajuste?.observe(el);
}

function dizer(uid, texto) {
  for (const el of lugares(uid)) if (!$('.previa-paginas', el)) el.innerHTML = `<p class="dica" role="status">${esc(texto)}</p>`;
}

/** Desenha a cópia guardada, se ela ainda não está na tela. As páginas prontas são reaproveitadas a cada redesenho. */
async function mostrar(uid) {
  const copia = lerCopia(uid);
  if (!copia) return dizer(uid, buscas.get(uid)?.msg || 'A ficha deste jogador ainda não chegou.');
  let x = prontas.get(uid);
  if (x?.em !== copia.em) {
    if (fazendo.has(uid)) return undefined;
    fazendo.add(uid);
    if (!x) dizer(uid, 'Abrindo a ficha…');
    try {
      const { paginasDe } = await import('../pdf/preparar.js');
      const paginas = await paginasDe(JSON.parse(copia.dados));
      x = { em: copia.em, paginas, pagina: Math.min(x?.pagina || 0, paginas.length - 1) };
      prontas.set(uid, x);
    } catch (e) {
      return dizer(uid, falha('abrir a ficha', e));
    } finally { fazendo.delete(uid); }
    for (const el of lugares(uid)) por(el, uid, x);
    return undefined;
  }
  for (const el of lugares(uid)) if (!el.contains(x.paginas[0])) por(el, uid, x);
  return undefined;
}

/** Ficha da campanha: busca a versão nova quando o resumo diz que ela mudou, ou quando ainda não há cópia. */
async function atualizar(p) {
  const { uid } = p;
  if (!contaDoCartao(p) || Date.now() - buscas.get(uid)?.quando < ESPERA) return;
  const copia = lerCopia(uid);
  const chegou = fichaDoCartao(uid)?.em;
  if (copia && (!chegou || chegou === copia.em)) return;
  if (!contaAtiva()) { dizer(uid, 'Entre com a sua conta Google para buscar a ficha deste jogador.'); return; }
  const busca = { quando: Date.now(), msg: 'Buscando a ficha…' };
  buscas.set(uid, busca);
  if (!copia) dizer(uid, busca.msg);
  const { camp } = M;
  try {
    const r = await buscarFicha(p);
    busca.msg = '';
    if (r && M.camp === camp && camp.pjs.includes(p)) guardarCopia(uid, r);
  } catch (e) { busca.msg = falha('buscar a ficha', e); }
  if (M.camp === camp) mostrar(uid);
}

function preparar(el) {
  if (!el.closest('details')?.open) return;
  const p = pjPorUid(el.dataset.previa);
  if (!p) return;
  mostrar(p.uid);
  atualizar(p);
}

/** Depois de desenhar a aba Grupo: preenche os cartões abertos e esquece as fichas de quem saiu. */
export function prepararPrevias() {
  for (const uid of prontas.keys()) if (!M.camp?.pjs.some((p) => p.uid === uid && temFicha(p))) { prontas.delete(uid); buscas.delete(uid); }
  for (const el of $$('#painel .previa')) preparar(el);
}

acao('previa-pagina', (alvo, uid) => {
  const x = prontas.get(uid);
  const el = alvo.closest('.previa');
  if (!x || !el) return;
  const suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  irPara(el, x, Math.min(x.paginas.length - 1, Math.max(0, x.pagina + Number(alvo.dataset.d))), suave ? 'smooth' : 'auto');
});

globalThis.document?.addEventListener?.('toggle', (ev) => {
  if (ev.target.open) for (const el of $$('.previa', ev.target)) preparar(el);
}, true);
