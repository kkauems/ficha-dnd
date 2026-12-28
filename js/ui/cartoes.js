// Cartões recolhíveis: toque no título mostra ou esconde o conteúdo. Também põe os cartões na ordem salva.
import { textoDoNo, textoOriginal } from '../idioma/original.js';
import { abaAtual, desenhar } from '../nucleo/estado.js';
import { $, $$ } from '../nucleo/utilidades.js';
import { ajustarAlturas } from '../nucleo/campos.js';
import { destacar } from '../interface.js';
import { ordemSalva, ordenarPor, subirDestaque } from './ordem.js';
import { organizacao, salvar } from './organizacao.js';
import { estaNaLista, escolher } from './ao-lado.js';

const estadoCartoes = organizacao.recolhidos;
const tituloCartao = (h2) => [...h2.childNodes].filter((n) => n.nodeType === 3).map(textoDoNo).join('').trim();

/** Cartões que começam fechados: informação de consulta, longa ou pouco usada. */
function comecaRecolhido(aba, titulo, sec) {
  if ('destaque' in sec.dataset) return false;
  if (aba === 'ficha') return Boolean(sec.querySelector('h2 small')) && /\d+\s*m$/.test(sec.querySelector('h2 small').textContent.trim()); // raça
  if (aba === 'mesa' && titulo === 'Condições') return !sec.querySelector('[aria-pressed="true"]');
  if (aba === 'diario' && (titulo === 'Sessões' || titulo === 'NPCs conhecidos')) return Number(sec.querySelector('h2 small')?.textContent) > 3;
  if (aba === 'magias' && titulo === 'Etiquetas') return true;
  if (aba === 'ajustes' && titulo === 'Instalar no celular') return true;
  return false;
}

/** Nome de cada cartão para a ordem: o título ou, sem título, os rótulos de dentro (ex.: "CA, Iniciativa"). */
function marcarCartoes(painel) {
  let semTitulo = 0;
  for (const sec of $$(':scope > section.cartao', painel)) {
    const titulo = sec.dataset.cartao ? textoOriginal($(':scope > h2 > .h2-titulo', sec) || sec.ownerDocument.createTextNode('')).trim() || sec.dataset.cartao.slice(abaAtual.length + 1) : '';
    sec.dataset.ordem = sec.dataset.cartao ? sec.dataset.cartao.slice(abaAtual.length + 1) : `sem-titulo-${semTitulo++}`;
    const rotulos = $$('small, .campo > span', sec).map((e) => e.firstChild?.textContent?.trim()).filter(Boolean).slice(0, 3);
    sec.dataset.nomeOrdem = titulo || (rotulos.length ? rotulos.join(', ') : 'Cartão sem título');
  }
}

// Cartões que não tinham título, na ordem em que apareciam: a ordem salva antes continua valendo.
const SEM_TITULO_ANTES = {
  ficha: ['Identidade'], pericias: ['Percepção e proficiência', 'Outras proficiências e idiomas'],
  historia: ['Foto', 'Aliados e tesouros'], combate: ['Vida, defesa e movimento'],
  mesa: ['Pontos de vida', 'Números da mesa', 'Descanso'], diario: ['Anotações gerais'], magias: ['Etiquetas'],
};

/** Os cartões com algo ativo (`data-destaque`) sobem; `data-repouso` guarda o lugar de sempre, para "Organizar esta página". */
function subirAtivos(secs, novas) {
  if (abaAtual !== 'mesa' || !novas.some((s) => 'destaque' in s.dataset)) return novas;
  novas.forEach((s, i) => { s.dataset.repouso = i; });
  const porId = new Map();
  for (const s of secs) porId.set(porId.has(s.dataset.ordem) ? `${s.dataset.ordem}#${porId.size}` : s.dataset.ordem, s); // título repetido
  const ids = new Map([...porId].map(([id, s]) => [s, id]));
  const ativos = novas.filter((s) => 'destaque' in s.dataset).map((s) => ids.get(s));
  return subirDestaque(novas.map((s) => ids.get(s)), ativos, [...porId.keys()]).map((id) => porId.get(id));
}

/** Reordena os cartões do painel pela ordem salva e sobe os que têm algo ativo. Outros elementos ficam onde estão. */
export function ordenarCartoes(painel) {
  marcarCartoes(painel);
  const secs = $$(':scope > section.cartao', painel);
  if (secs.length < 2) return;
  const salva = ordemSalva.cartoes[abaAtual]?.map((k) => SEM_TITULO_ANTES[abaAtual]?.[k.match(/^sem-titulo-(\d+)$/)?.[1]] || k);
  const novas = subirAtivos(secs, ordenarPor(secs, (s) => s.dataset.ordem, salva));
  if (novas.every((s, i) => s === secs[i])) return;
  const marcas = secs.map((s) => { const m = document.createComment(''); s.replaceWith(m); return m; });
  marcas.forEach((m, i) => m.replaceWith(novas[i]));
}

/** `aba` e `secs` servem ao modo mestre, que tem abas próprias e cartões dentro de colunas. */
export function prepararCartoes(painel, aba = abaAtual, secs = null) {
  if (!painel) return;
  for (const sec of secs || $$(':scope > section.cartao, :scope > .grade-cartoes > section.cartao', painel)) {
    const h2 = $(':scope > h2', sec);
    const titulo = h2 && tituloCartao(h2);
    if (!titulo) continue;
    // O título vira um elemento próprio, para os números e links ao lado quebrarem
    // para a linha de baixo inteiros, em vez de empilhar palavra por palavra.
    if (!$(':scope > .h2-titulo', h2)) {
      const span = document.createElement('span');
      span.className = 'h2-titulo';
      for (const n of [...h2.childNodes]) { if (n.nodeType === 3 || (n.nodeType === 1 && !n.matches('small, button, a') && !n.querySelector('button, a'))) span.appendChild(n); else break; }
      h2.prepend(span);
    }
    const chave = `${aba}:${titulo}`;
    // Com algo ativo, lembra à parte se foi recolhido: quem deixou o cartão fechado vazio vê o efeito chegar.
    const guardado = 'destaque' in sec.dataset ? `${chave}:ativo` : chave;
    const fechado = guardado in estadoCartoes ? estadoCartoes[guardado] : comecaRecolhido(aba, titulo, sec);
    sec.classList.add('recolhivel');
    sec.classList.toggle('recolhido', fechado);
    sec.dataset.cartao = chave;
    sec.dataset.recolher = guardado;
    // O botão é o texto do título: o h2 continua título, para o leitor de tela pular de cartão em cartão.
    const botao = $(':scope > .h2-titulo', h2);
    botao.setAttribute('role', 'button');
    botao.tabIndex = 0;
    botao.setAttribute('aria-expanded', String(!fechado));
  }
}

export function alternarCartao(sec, abrir = sec.classList.contains('recolhido')) {
  if (estaNaLista(sec)) { if (abrir) escolher(sec); return; } // ao lado há sempre um aberto
  sec.classList.toggle('recolhido', !abrir);
  $(':scope > h2 > .h2-titulo', sec)?.setAttribute('aria-expanded', String(abrir));
  if (abrir) destacar(sec, 'anim-cartao');
  estadoCartoes[sec.dataset.recolher] = !abrir;
  salvar('recolhidos');
  ajustarAlturas($$('textarea', sec));
}

/** Abre o cartão onde está um elemento, para um atalho ou uma busca poder mostrá-lo. */
export function abrirCartaoDe(el) {
  const sec = el?.closest('section.recolhido');
  if (sec) alternarCartao(sec, true);
}

document.addEventListener('click', (ev) => {
  const h2 = ev.target.closest('section.recolhivel > h2');
  if (!h2 || ev.target.closest('button, a, input, select, label, [data-calc]')) return;
  alternarCartao(h2.parentElement);
});
document.addEventListener('keydown', (ev) => {
  const h2 = ev.target.matches?.('.h2-titulo') && ev.target.closest('section.recolhivel > h2');
  if (h2 && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); alternarCartao(h2.parentElement); }
});

/** Redesenha e, se o cartão do botão tocado subiu por ter algo ativo, a página vai junto: ele não some de baixo do dedo. */
export function desenharSeguindo(alvo) {
  const sec = alvo.closest('#painel section.cartao');
  const topo = sec?.getBoundingClientRect().top;
  desenhar();
  const novo = sec && $$('#painel section.cartao').find((s) => s.dataset.ordem === sec.dataset.ordem);
  const subiu = novo ? topo - novo.getBoundingClientRect().top : 0;
  if (subiu > 1) window.scrollBy(0, -subiu);
}
