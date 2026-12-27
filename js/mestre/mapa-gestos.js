// O mouse (ou o dedo) no mapa: arrastar peças com a distância, medir, desenhar, revelar ou cobrir a névoa, marcar o círculo do
// dano em área e arrastar o fundo quando o mapa está aproximado. Com dois dedos, aproxima e anda pelo mapa.

import { colocar, distancia, metros, noCirculo, pintarNevoa } from '../mapa/regras.js';
import { $, M, combPorUid } from './estado.js';
import { mudou } from './dados.js';
import { marcarSo } from './area.js';
import { formaDoArraste, novoTraco, seguirTraco, htmlDesenho, medida, lados } from '../mapa/desenhos.js';
import { lapis, porDesenho, apagarDesenhos } from './mapa-desenho.js';
import { mapaAtual, ferramenta, ladoDe, darZoom, zoomAtual, entrarNoMapa } from './mapa.js';

const FOLGA = 4; // px antes de um clique virar arraste
let g = null; // gesto em andamento
let ignorarClique = false;

const noMapa = () => M.camp && M.aba === 'combate' && mapaAtual();
/** Ponto do ponteiro em quadrados (com fração). */
function ponto(ev) {
  const r = $('.mapa-quadro').getBoundingClientRect();
  const m = mapaAtual();
  return [((ev.clientX - r.left) / r.width) * m.col, ((ev.clientY - r.top) / r.height) * m.lin];
}
const casa = ([x, y]) => [Math.floor(x), Math.floor(y)];
function tracar(svg, texto, [x, y]) {
  $('.mapa-tracos').innerHTML = svg;
  const m = $('.mapa-medida');
  m.hidden = !texto;
  m.textContent = texto;
  m.style.setProperty('--x', x);
  m.style.setProperty('--y', y);
}
const linha = ([a, b], [c, d]) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`;

document.addEventListener('pointerdown', (ev) => {
  ignorarClique = false;
  if (ev.button || g || !noMapa()) return;
  const peca = ev.target.closest('.mapa-peca');
  const quadro = ev.target.closest('.mapa-quadro');
  const daBandeja = peca && !quadro;
  if (!peca && !quadro) return;
  const base = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, de: ponto(ev), moveu: false };
  if (peca && (daBandeja || (!M.area && ferramenta() === 'mover'))) {
    const uid = peca.dataset.uid;
    const p = mapaAtual().pecas[uid];
    const lado = ladoDe(combPorUid(uid));
    g = { ...base, tipo: 'peca', el: peca, uid, lado, p, desvio: p ? [base.de[0] - p[0], base.de[1] - p[1]] : [lado / 2, lado / 2] };
  } else if (quadro) {
    const desenhando = lapis.forma === 'borracha' ? 'borracha' : 'desenho';
    g = { ...base, tipo: M.area ? 'circulo' : { mover: 'fundo', medir: 'medir', desenhar: desenhando }[ferramenta()] || 'nevoa', el: quadro };
    if (g.tipo === 'fundo' && ev.pointerType === 'touch') { g = null; return; } // o dedo já rola o quadro e a página
    if (g.tipo === 'borracha') { g.apagar = new Set(); marcarApagado(ev); }
    if (g.tipo !== 'fundo' && !peca) ev.preventDefault(); // não seleciona texto nem arrasta a imagem
  }
});

document.addEventListener('pointermove', (ev) => {
  if (!g || ev.pointerId !== g.id) return;
  if (!g.moveu) {
    if (Math.hypot(ev.clientX - g.x, ev.clientY - g.y) < FOLGA) return;
    g.moveu = true;
    M.arraste = true;
    g.el.setPointerCapture?.(g.id);
    if (g.tipo === 'peca') {
      g.fantasma = g.el.cloneNode(true);
      g.fantasma.classList.add('fantasma');
      g.fantasma.style.setProperty('--l', g.lado);
      $('.mapa-quadro').append(g.fantasma);
      g.el.classList.add('arrastando');
    }
  }
  mover[g.tipo](ev, ponto(ev));
});

const mover = {
  peca(ev, [px, py]) {
    const m = mapaAtual();
    g.fora = px < -0.5 || py < -0.5 || px > m.col + 0.5 || py > m.lin + 0.5;
    g.fantasma.hidden = g.fora;
    if (g.fora) return tracar('', g.p ? 'Solte para tirar do mapa' : '', [Math.min(m.col, Math.max(0, px)), Math.min(m.lin, Math.max(0, py))]);
    const x = Math.min(m.col - g.lado, Math.max(0, Math.round(px - g.desvio[0])));
    const y = Math.min(m.lin - g.lado, Math.max(0, Math.round(py - g.desvio[1])));
    g.para = [x, y];
    g.fantasma.style.setProperty('--x', x);
    g.fantasma.style.setProperty('--y', y);
    const meio = g.lado / 2;
    if (g.p) tracar(linha([g.p[0] + meio, g.p[1] + meio], [x + meio, y + meio]), metros(distancia(g.p, g.para)), [x + meio, y]);
  },
  medir(ev, p) {
    const [a, b] = [casa(g.de), casa(p)];
    tracar(linha([a[0] + 0.5, a[1] + 0.5], [b[0] + 0.5, b[1] + 0.5]), metros(distancia(a, b)), [b[0] + 0.5, b[1]]);
  },
  nevoa(ev, p) {
    const [a, b] = [casa(g.de), casa(p)];
    g.para = b;
    const [x, y] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
    tracar(`<rect x="${x}" y="${y}" width="${Math.abs(a[0] - b[0]) + 1}" height="${Math.abs(a[1] - b[1]) + 1}"/>`, '', b);
  },
  circulo(ev, p) {
    // O centro fica no cruzamento de linhas mais perto, como nas regras de área.
    g.centro ||= g.de.map(Math.round);
    g.raio = Math.max(1, Math.round(Math.hypot(p[0] - g.centro[0], p[1] - g.centro[1])));
    tracar(`<circle cx="${g.centro[0]}" cy="${g.centro[1]}" r="${g.raio}"/>`, `Raio de ${metros(g.raio)}`, [g.centro[0], Math.max(0, g.centro[1] - g.raio)]);
  },
  desenho(ev, p) {
    if (lapis.forma === 'livre') {
      g.forma ||= novoTraco(lapis.cor, g.de);
      seguirTraco(g.forma, p);
      return tracar(htmlDesenho(g.forma), '', p);
    }
    g.forma = formaDoArraste(lapis.forma, lapis.cor, g.de, p);
    const nome = { circulo: 'Raio de', quadrado: 'Lado de', retangulo: 'Retângulo de', cone: 'Cone de' }[lapis.forma];
    tracar(htmlDesenho(g.forma), `${nome} ${lapis.forma === 'retangulo' ? lados(g.forma).map(metros).join(' × ') : metros(medida(g.forma))}`, p);
  },
  borracha: (ev) => marcarApagado(ev),
  fundo(ev) {
    const area = $('.mapa-area');
    area.scrollLeft -= ev.clientX - (g.ux ?? g.x);
    area.scrollTop -= ev.clientY - (g.uy ?? g.y);
    [g.ux, g.uy] = [ev.clientX, ev.clientY];
  },
};

/** O desenho debaixo do ponteiro some na hora; sai de verdade ao soltar. */
function marcarApagado(ev) {
  const d = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.mapa-desenhos [data-desenho]');
  if (!d) return;
  g.apagar.add(d.dataset.desenho);
  d.style.display = 'none';
}

function soltar(cancelar) {
  const f = g;
  g = null;
  if (!f) return;
  M.arraste = false;
  f.fantasma?.remove();
  f.el.classList.remove('arrastando');
  if (f.tipo === 'borracha') {
    if (cancelar) return M.ctx.render();
    apagarDesenhos(f.apagar);
    if (M.renderPendente) M.ctx.render();
    return;
  }
  if (!f.moveu) {
    // Clique simples: revela ou cobre um quadrado; peça da bandeja entra no mapa.
    if (cancelar) return;
    if (f.tipo === 'nevoa') { pintarNevoa(mapaAtual(), casa(f.de), casa(f.de), ferramenta() === 'revelar'); mudou(); }
    else if (f.tipo === 'peca' && !f.p) { ignorarClique = true; entrarNoMapa(f.uid); }
    return;
  }
  ignorarClique = true;
  setTimeout(() => { ignorarClique = false; }); // o clique que segue o arraste vem logo depois de soltar
  if (f.tipo === 'medir' && !cancelar) { if (M.renderPendente) M.ctx.render(); return; } // a medida fica até o próximo gesto
  tracar('', '', [0, 0]);
  if (!cancelar) {
    const m = mapaAtual();
    if (f.tipo === 'peca') {
      if (f.fora) delete m.pecas[f.uid];
      else if (f.para) colocar(m, f.uid, ...f.para, f.lado);
      return mudou();
    }
    if (f.tipo === 'nevoa' && f.para) { pintarNevoa(m, casa(f.de), f.para, ferramenta() === 'revelar'); return mudou(); }
    if (f.tipo === 'desenho' && f.forma) return porDesenho(f.forma);
    if (f.tipo === 'circulo') { marcarSo(noCirculo(m, f.centro, f.raio)); return M.ctx.render(); }
  }
  if (M.renderPendente) M.ctx.render();
}
document.addEventListener('pointerup', (ev) => { if (g?.id === ev.pointerId) soltar(false); });
document.addEventListener('pointercancel', (ev) => { if (g?.id === ev.pointerId) soltar(true); });
document.addEventListener('click', (ev) => {
  if (!ignorarClique) return;
  ignorarClique = false;
  ev.stopPropagation();
  ev.preventDefault();
}, true);

document.addEventListener('wheel', (ev) => {
  if (!(ev.ctrlKey || ev.metaKey) || !noMapa() || !ev.target.closest?.('.mapa-area')) return;
  ev.preventDefault();
  darZoom(zoomAtual() * Math.exp(-ev.deltaY / 300), ev.clientX, ev.clientY);
}, { passive: false });

// Dois dedos: a distância entre eles é o zoom e o meio deles leva o mapa. Vale com qualquer ferramenta.
let pinca = null;
const entreDedos = ([a, b]) => ({ d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
document.addEventListener('touchstart', (ev) => {
  if (ev.touches.length !== 2 || !noMapa() || ![...ev.touches].every((t) => t.target.closest?.('.mapa-area'))) return;
  ev.preventDefault();
  soltar(true); // o primeiro dedo podia estar levando uma peça ou desenhando
  tracar('', '', [0, 0]);
  pinca = { ...entreDedos(ev.touches), zoom: zoomAtual() };
  M.arraste = true;
}, { passive: false });
document.addEventListener('touchmove', (ev) => {
  if (!pinca || ev.touches.length !== 2) return;
  if (ev.cancelable) ev.preventDefault();
  const { d, x, y } = entreDedos(ev.touches);
  const area = $('.mapa-area');
  area.scrollLeft -= x - pinca.x;
  area.scrollTop -= y - pinca.y;
  Object.assign(pinca, { x, y });
  darZoom((pinca.zoom * d) / pinca.d, x, y);
}, { passive: false });
for (const fim of ['touchend', 'touchcancel']) {
  document.addEventListener(fim, () => {
    if (!pinca) return;
    pinca = null;
    M.arraste = false;
    M.ctx.render(); // os botões de zoom acompanham
  });
}

// Teclado: setas movem a peça em foco um quadrado; Delete tira do mapa; Esc larga o que está sendo arrastado.
const SETAS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && g) { ev.preventDefault(); ev.stopImmediatePropagation(); return soltar(true); }
  const peca = noMapa() && ev.target.closest?.('.mapa-quadro .mapa-peca');
  if (!peca || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const { uid } = peca.dataset;
  const p = mapaAtual().pecas[uid];
  if (SETAS[ev.key]) { ev.preventDefault(); colocar(mapaAtual(), uid, p[0] + SETAS[ev.key][0], p[1] + SETAS[ev.key][1]); mudou(); }
  if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); delete mapaAtual().pecas[uid]; mudou(); }
}, true);
