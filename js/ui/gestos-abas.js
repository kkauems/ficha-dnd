// Gestos de toque: deslizar de lado troca de aba; segurar um ataque escolhe vantagem ou desvantagem.
import * as Mestre from '../mestre.js';
import { passarAba as passarAbaMestre } from '../mestre/desenho.js';
import { abaAtual } from '../nucleo/estado.js';
import { comModo } from '../dados-rolagem/rolagem.js';
import { vibrar } from '../dados-rolagem/preferencias.js';
import { GRUPOS, subsDe } from './ordem.js';
import { irPara } from './navegacao.js';
import { vizinha, direcaoDoArraste, dentroDaBorda } from './gestos-abas-contas.js';

// Quem já usa o arrasto de lado (ou o dedo parado) não troca de aba.
const SEM_DESLIZE = 'input, textarea, select, [contenteditable="true"], dialog, table, .tags, .segmentado, .mesa-atalhos, .mm-quadro, .mapa-quadro, .sv-mapa, [data-sem-gesto]';
const ATAQUE = '[data-acao="rolar-ataque"], [data-acao="at-rolar"], [data-acao="comp-acerto"], [data-acao="forma-acerto"], [data-m="atacar-abrir"][data-acerto], [data-m="atacar-rolar"][data-v="ma-acerto"]';
const ESPERA = 450; // ms com o dedo parado
const FOLGA = 10; // px de tremida aceitos

/** O alvo está numa faixa que rola de lado (tabela, etiquetas)? */
function rolaDeLado(el) {
  for (; el && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}

let toque = null; // { x, y, t } do dedo que pode virar deslize

function passar(dir) {
  if (Mestre.ativo()) return passarAbaMestre(dir);
  const abas = Object.keys(GRUPOS).flatMap((g) => subsDe(g).map(([id]) => id));
  const nova = vizinha(abas, abaAtual, dir);
  if (nova) irPara(nova);
}

document.addEventListener('touchstart', (ev) => {
  toque = null;
  const alvo = ev.target;
  if (ev.touches.length !== 1 || !alvo.closest?.('#conteudo') || alvo.closest(SEM_DESLIZE) || document.querySelector('dialog[open]')) return;
  const { clientX: x, clientY: y } = ev.touches[0];
  // Perto das bordas é o gesto de voltar do próprio aparelho.
  if (dentroDaBorda(x, window.innerWidth) || rolaDeLado(alvo)) return;
  toque = { x, y, t: ev.timeStamp };
}, { passive: true });
document.addEventListener('touchmove', (ev) => { if (ev.touches.length !== 1) toque = null; }, { passive: true });
document.addEventListener('touchcancel', () => { toque = null; }, { passive: true });
document.addEventListener('touchend', (ev) => {
  if (!toque) return;
  const { clientX, clientY } = ev.changedTouches[0];
  const dir = direcaoDoArraste(clientX - toque.x, clientY - toque.y, ev.timeStamp - toque.t);
  toque = null;
  if (dir && !String(window.getSelection?.() || '')) passar(dir);
}, { passive: true });

// ---------- segurar um ataque ----------

/** O botão de ataque sob o dedo; na Mesa, segurar o nome do ataque também vale. */
function ataqueDe(el) {
  const botao = el.closest?.(ATAQUE);
  if (botao) return botao;
  return el.closest?.('.mesa-ataque-nome')?.parentElement.querySelector('[data-acao="rolar-ataque"]') || null;
}

let espera = null; // { timer, x, y }
let engolirClique = false;
const largar = () => { clearTimeout(espera?.timer); espera = null; };

function rolarCom(botao, modo) {
  if (botao.dataset.m === 'atacar-abrir') {
    botao.click(); // abre a janela da criatura e já rola o ataque dela
    const rolar = document.querySelector('[data-m="atacar-rolar"][data-v="ma-acerto"]');
    if (rolar) { rolar.dataset.vantagem = modo; rolar.click(); }
    return;
  }
  if (botao.dataset.m) { botao.dataset.vantagem = modo; return botao.click(); }
  comModo(modo, () => botao.click());
}

let janela = null;
let escolhido = null; // o botão de ataque que a janela vai rolar
function escolher(botao) {
  if (!janela) {
    janela = document.createElement('dialog');
    janela.id = 'escolher-modo';
    janela.className = 'folha';
    janela.setAttribute('aria-labelledby', 'em-titulo');
    janela.innerHTML = `
      <form method="dialog">
        <div class="sel-cabecalho">
          <h2 id="em-titulo">Rolar o ataque</h2>
          <button class="fechar-x" value="fechar" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
        </div>
        <div class="botoes">
          <button type="button" class="botao" data-modo-ataque="des">Desvantagem</button>
          <button type="button" class="botao destaque" data-modo-ataque="van">Vantagem</button>
        </div>
      </form>`;
    janela.addEventListener('click', (ev) => {
      const modo = ev.target.closest('[data-modo-ataque]')?.dataset.modoAtaque;
      if (!modo) return;
      janela.close();
      if (escolhido?.isConnected) rolarCom(escolhido, modo);
    });
    document.body.append(janela);
  }
  if (janela.open) return;
  escolhido = botao;
  janela.showModal();
}

document.addEventListener('pointerdown', (ev) => {
  largar();
  engolirClique = false;
  if (ev.button !== 0) return;
  const botao = ataqueDe(ev.target);
  if (!botao) return;
  espera = {
    x: ev.clientX,
    y: ev.clientY,
    timer: setTimeout(() => {
      espera = null;
      engolirClique = true; // o clique que vem ao soltar não rola o ataque normal
      vibrar(15);
      escolher(botao);
    }, ESPERA),
  };
});
document.addEventListener('pointermove', (ev) => {
  if (espera && Math.hypot(ev.clientX - espera.x, ev.clientY - espera.y) > FOLGA) largar();
});
document.addEventListener('pointerup', largar);
document.addEventListener('pointercancel', largar);
window.addEventListener('scroll', largar, { passive: true, capture: true });
document.addEventListener('click', (ev) => {
  if (!engolirClique || !ev.isTrusted) return;
  engolirClique = false;
  if (ev.target.closest('#escolher-modo')) return;
  ev.preventDefault();
  ev.stopPropagation();
}, true);
// Botão direito, tecla de menu do teclado e o toque longo do Android: mesma escolha.
document.addEventListener('contextmenu', (ev) => {
  const botao = ataqueDe(ev.target);
  if (!botao) return;
  ev.preventDefault();
  if (espera) engolirClique = true;
  largar();
  escolher(botao);
});
