// Toque de app: puxar a janela para baixo fecha, e a barra de PV anda até o valor novo.
import { ficha } from '../nucleo/estado.js';
import { $, $$ } from '../nucleo/utilidades.js';

const CELULAR = matchMedia('(max-width: 1023px)');

// Puxar a janela de baixo pelo alto dela fecha, como o Esc (quem tem o que perder pergunta antes).
let puxo = null;
document.addEventListener('touchstart', (ev) => {
  const dlg = ev.target.closest?.('dialog.folha[open]');
  puxo = null;
  if (!dlg || !CELULAR.matches || ev.touches.length !== 1 || ev.target.closest('input, textarea, select, button, a')) return;
  const y = ev.touches[0].clientY;
  if (y - dlg.getBoundingClientRect().top > 64) return;
  puxo = { dlg, y, dy: 0 };
}, { passive: true });
document.addEventListener('touchmove', (ev) => {
  if (!puxo) return;
  puxo.dy = Math.max(0, ev.touches[0].clientY - puxo.y);
  puxo.dlg.style.translate = `0 ${puxo.dy}px`;
}, { passive: true });
function soltar() {
  if (!puxo) return;
  const { dlg, dy } = puxo;
  puxo = null;
  if (dy > 90 && dlg.dispatchEvent(new Event('cancel', { cancelable: true }))) dlg.close('');
  setTimeout(() => { dlg.style.translate = ''; }, dy > 90 ? 220 : 0);
}
document.addEventListener('touchend', soltar);
document.addEventListener('touchcancel', soltar);

// A barra de PV é redesenhada a cada mudança: começa no valor antigo e anda até o novo.
let antes = null;
function animarPV() {
  for (const barra of $$('.mesa-barra span')) {
    if (barra.dataset.animada) continue;
    barra.dataset.animada = '1';
    const novo = barra.style.width;
    if (antes && antes.id === ficha.id && antes.w !== novo) {
      barra.style.width = antes.w;
      barra.getBoundingClientRect();
      requestAnimationFrame(() => { barra.style.width = novo; });
    }
    antes = { id: ficha.id, w: novo };
  }
}
new MutationObserver(animarPV).observe($('#conteudo'), { childList: true, subtree: true });
