// Comportamentos gerais da página, ligados uma vez ao abrir o app: teclado, colar texto,
// altura das caixas de texto, salvar ao sair, topo, botões flutuantes e animação dos <details>.
// Os eventos de cada área ficam no módulo dela (busca, subir de nível, nota rápida...).
import { toast } from '../interface.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { $, $$ } from '../nucleo/utilidades.js';
import { ajustarAltura, ajustarAlturas } from '../nucleo/campos.js';
import { buscarEscolha } from '../nucleo/janela-escolha.js';
import { concluirDescansoCurto } from '../combate/descansos.js';
import { buscarNoSeletor } from '../magias/seletor.js';

window.addEventListener('ficha-erro', (ev) => toast(ev.detail, 'erro', { duracao: 6000 }));
document.addEventListener('keydown', (ev) => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches?.('[role="button"]:not(button, a, .h2-titulo)')) {
    ev.preventDefault();
    ev.target.click();
  }
});
$('#seletor').addEventListener('close', () => desenhar());
$('#descanso').addEventListener('submit', (ev) => {
  if (ev.submitter?.value === 'ok') concluirDescansoCurto();
});
document.addEventListener('input', (ev) => {
  if (ev.target.tagName === 'TEXTAREA') ajustarAltura(ev.target);
});
// Texto colado com espaço duro (comum ao copiar de sites e notas) vira espaço normal.
document.addEventListener('paste', (ev) => {
  const el = ev.target;
  if (!(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)) return;
  const t = ev.clipboardData?.getData('text/plain');
  if (!t || !/[   ]/.test(t)) return;
  ev.preventDefault();
  document.execCommand('insertText', false, t.replace(/[   ]/g, ' '));
});
// Ao abrir um <details>, as caixas de dentro ganham a altura certa.
document.addEventListener('toggle', (ev) => {
  if (ev.target.open) ajustarAlturas($$('textarea', ev.target));
}, true);
$('#es-busca').addEventListener('input', (ev) => buscarEscolha(ev.target.value));
$('#sel-busca').addEventListener('input', (ev) => buscarNoSeletor(ev.target.value));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') salvarAgora(ficha);
});

// iPhone: depois que o teclado fecha, o Safari às vezes deixa a tela deslocada e a barra inferior
// ganha um espaço extra embaixo. Rolar para a mesma posição força o Safari a recalcular a tela.
document.addEventListener('focusout', () => {
  setTimeout(() => {
    const el = document.activeElement;
    if (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
    window.scrollTo(window.scrollX, window.scrollY);
  }, 100);
});

// As sub-abas grudam logo abaixo do topo; a altura do topo muda com a área segura do aparelho.
const medirTopo = () => document.documentElement.style.setProperty('--topo-h', `${$('.topo').offsetHeight}px`);
window.addEventListener('resize', medirTopo);
medirTopo();

// No fim da página o botão de dados some, para não cobrir o último card.
// Os botões flutuantes saem do caminho: somem ao rolar para baixo e no fim da página,
// e voltam assim que a pessoa rola para cima.
let rolagemAnterior = window.scrollY;
// No celular, busca e nota ficam atrás do botão "mais", para tapar menos a tela.
const abrirMais = (sim) => {
  document.body.classList.toggle('fabs-abertos', sim);
  $('#chip-mais')?.setAttribute('aria-expanded', String(sim));
};
document.addEventListener('click', (ev) => {
  abrirMais(Boolean(ev.target.closest?.('#chip-mais')) && !document.body.classList.contains('fabs-abertos'));
});
let fabsEscondidos = false;
const fabNoFim = () => {
  const y = window.scrollY;
  const fim = window.innerHeight + y >= document.documentElement.scrollHeight - 48;
  const rola = document.documentElement.scrollHeight > window.innerHeight + 4;
  if (y > rolagemAnterior + 6 && y > 80) fabsEscondidos = true;
  else if (y < rolagemAnterior - 6 || y <= 80) fabsEscondidos = false;
  if (Math.abs(y - rolagemAnterior) > 6) rolagemAnterior = y;
  const esconder = (fim && rola) || fabsEscondidos;
  $('#chip-dados')?.classList.toggle('no-fim', esconder);
  $('#chip-mais')?.classList.toggle('no-fim', esconder);
  if (esconder) abrirMais(false);
  $('#chip-busca')?.classList.toggle('no-fim', esconder);
  $('#chip-nota')?.classList.toggle('no-fim', esconder);
};
window.addEventListener('scroll', fabNoFim, { passive: true });
window.addEventListener('resize', fabNoFim);
new MutationObserver(fabNoFim).observe($('main') || document.body, { childList: true, subtree: true });

// Anima o conteúdo de um <details> só quando a pessoa o abre.
document.addEventListener('click', (ev) => {
  const sum = ev.target.closest('summary');
  const d = sum?.parentElement;
  if (!d || d.tagName !== 'DETAILS' || d.open) return;
  d.classList.add('abrindo');
  setTimeout(() => d.classList.remove('abrindo'), 260);
}, true);
