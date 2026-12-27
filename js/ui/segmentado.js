// O fundo da opção escolhida desliza de onde estava até a nova, em todo trilho segmentado (css/pecas.css).
// A tela quase sempre é refeita a cada escolha: o lugar antigo é lido antes do clique e o novo, no quadro seguinte.
import { $ } from '../nucleo/utilidades.js';
import { seletoresDe } from './foco.js';

const escolhida = (trilho) => trilho && $('[aria-selected="true"], [aria-pressed="true"]', trilho);
export function lugarDaEscolhida(trilho) {
  const b = escolhida(trilho);
  return b ? { x: b.offsetLeft, l: b.offsetWidth } : null;
}

export function deslizar(trilho, antes) {
  const b = escolhida(trilho);
  if (!b?.offsetWidth || !antes?.l || !b.animate || b.offsetLeft === antes.x) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (b.getAnimations({ subtree: true }).some((a) => a.effect.pseudoElement)) return; // já está a caminho
  b.animate(
    [{ left: `${antes.x - b.offsetLeft}px`, width: `${antes.l}px` }, { left: '0px', width: `${b.offsetWidth}px` }],
    { duration: 300, easing: 'cubic-bezier(0.3, 0.8, 0.2, 1)', pseudoElement: '::before' },
  );
}

/** Em tela estreita o trilho rola de lado: mantém a escolhida à vista. */
export function mostrarEscolhida(trilho, animar) {
  const b = escolhida(trilho);
  if (!b || trilho.scrollWidth <= trilho.clientWidth) return;
  trilho.scrollTo({ left: Math.max(0, b.offsetLeft - (trilho.clientWidth - b.offsetWidth) / 2), behavior: animar ? 'smooth' : 'auto' });
}

document.addEventListener('click', (ev) => {
  const bt = ev.target.closest?.('.segmentado button');
  if (!bt) return;
  const antes = lugarDaEscolhida(bt.closest('.segmentado'));
  const janela = bt.closest('dialog');
  const [seletor] = seletoresDe(bt);
  requestAnimationFrame(() => {
    const agora = bt.isConnected ? bt : $(seletor, janela || document);
    deslizar(agora?.closest('.segmentado'), antes);
  });
}, true);
