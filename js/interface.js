// Avisos (toasts), confirmações e pequenas animações da interface.
import { ic } from './icones.js';
import { anunciar } from './ui/anunciar.js';

const reduzirMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ICONES = { sucesso: '✓', aviso: '!', erro: '✕', info: 'i' };

// Com o Popover, a pilha de avisos fica na camada de cima do navegador, acima de qualquer janela.
const temPopover = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;

function pilha() {
  let el = document.getElementById('toasts');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toasts';
    el.className = 'toasts';
    if (temPopover) el.setAttribute('popover', 'manual');
  }
  // Com uma janela aberta, o resto da tela não recebe toques: a pilha entra nela
  // (para o botão do aviso, como "Desfazer", continuar tocável) e sobe para a camada de cima.
  const janelas = [...document.querySelectorAll('dialog[open]')];
  const destino = janelas.at(-1) || document.body;
  if (el.parentElement !== destino) destino.appendChild(el);
  if (temPopover) {
    try { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } catch { /* sem popover */ }
  }
  return el;
}

// Janela aberta depois de um aviso: o aviso sobe de novo para ficar por cima dela.
new MutationObserver((muds) => {
  const el = document.getElementById('toasts');
  if (!el?.children.length) return;
  if (muds.some((m) => m.target.tagName === 'DIALOG' && m.target.open)) pilha();
}).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });

// Ao fechar uma janela, os avisos que estavam nela voltam para a tela (ou para a janela de baixo).
document.addEventListener('close', (ev) => {
  const el = document.getElementById('toasts');
  if (ev.target.tagName !== 'DIALOG' || !el || !ev.target.contains(el)) return;
  if (el.children.length) pilha();
  else { try { el.hidePopover?.(); } catch { /* nada */ } document.body.appendChild(el); }
}, true);

export const deveMostrar = (tipo, botoes, essencial, semConfirmacoes) =>
  !semConfirmacoes || tipo === 'erro' || tipo === 'aviso' || botoes > 0 || Boolean(essencial);

/** Quanto tempo o aviso fica: o erro diz o que fazer, então dá tempo de ler (perto de 60 ms por letra). */
export function tempoDoAviso(texto, tipo, botoes = 0) {
  if (tipo !== 'erro') return botoes ? 5000 : 2600;
  return Math.min(12000, Math.max(botoes ? 8000 : 4500, 1500 + texto.length * 60));
}

/**
 * Mostra um aviso curto.
 * tipo: 'sucesso' | 'aviso' | 'erro' | 'info'
 * acao: { texto, aoClicar } para um botão como "Desfazer"; acoes: lista de vários botões.
 * essencial: a informação só aparece neste aviso, que por isso não se desliga nos Ajustes.
 */
export function toast(mensagem, tipo = 'sucesso', { acao, acoes, duracao, essencial } = {}) {
  const botoes = acoes || (acao ? [acao] : []);
  // Ajustes: sem confirmações, sobram erros, alertas, avisos com botão e os essenciais.
  if (!deveMostrar(tipo, botoes.length, essencial, globalThis.FichaTema?.ler().semConfirmacoes)) {
    anunciar(mensagem); // o leitor de tela continua sabendo o que aconteceu
    return () => {};
  }
  // O mesmo erro de novo (salvar sem espaço, a cada letra): o que já está na tela ganha mais tempo.
  const igual = tipo === 'erro' && document.querySelector('#toasts .toast-erro:not(.saindo):last-child');
  if (igual?.renovar && igual.querySelector('.toast-texto').dataset.texto === mensagem) return igual.renovar();
  const el = document.createElement('div');
  el.className = `toast toast-${tipo}`;
  el.innerHTML = `<span class="toast-icone" aria-hidden="true">${ICONES[tipo] || ''}</span><span class="toast-texto"></span>`;
  el.querySelector('.toast-texto').textContent = mensagem;
  el.querySelector('.toast-texto').dataset.texto = mensagem; // a tela em inglês troca o que está escrito
  for (const a of botoes) {
    const b = document.createElement('button');
    b.className = 'toast-acao';
    b.textContent = a.texto;
    b.addEventListener('click', () => {
      fechar();
      a.aoClicar();
    });
    el.appendChild(b);
  }
  // Ajustes › Acessibilidade: o aviso espera a pessoa fechar, com um botão para isso.
  const espera = Boolean(globalThis.FichaTema?.ler().avisos);
  if (espera) {
    const x = document.createElement('button');
    x.className = 'toast-acao toast-fechar';
    x.setAttribute('aria-label', 'Fechar aviso');
    x.innerHTML = ic('fechar');
    x.addEventListener('click', () => fechar());
    el.appendChild(x);
  }
  el.addEventListener('click', (ev) => {
    if (!ev.target.closest('.toast-acao')) fechar();
  });

  const caixa = pilha();
  caixa.appendChild(el);
  // No máximo 2 avisos ao mesmo tempo.
  while (caixa.children.length > 2) caixa.firstElementChild.remove();

  let fechado = false;
  function fechar() {
    if (fechado) return;
    fechado = true;
    clearTimeout(relogio);
    // Quem fechou pelo teclado volta para onde estava antes de entrar no aviso.
    if (el.contains(document.activeElement)) (voltarPara?.isConnected ? voltarPara : document.getElementById('painel'))?.focus({ preventScroll: true });
    el.classList.add('saindo');
    setTimeout(() => el.remove(), reduzirMovimento() ? 0 : 200);
  }
  const tempo = duracao ?? tempoDoAviso(mensagem, tipo, botoes.length);
  // O tempo para enquanto o mouse ou o foco do teclado está no aviso.
  let relogio = 0;
  let voltarPara = null;
  const contar = () => { clearTimeout(relogio); if (!espera) relogio = setTimeout(fechar, tempo); };
  const parar = () => clearTimeout(relogio);
  el.renovar = () => { contar(); return fechar; };
  // Só conta o mouse que se mexeu: um aviso que nasce embaixo do cursor parado fecha sozinho.
  el.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' && (ev.movementX || ev.movementY)) parar(); });
  el.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') contar(); });
  el.addEventListener('focusin', (ev) => { parar(); if (ev.relatedTarget && !el.contains(ev.relatedTarget)) voltarPara = ev.relatedTarget; });
  el.addEventListener('focusout', contar);
  el.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fechar(); } });
  contar();
  anunciar([mensagem, ...botoes.map((a) => `Botão ${a.texto} disponível.`)].join(' '));
  if (tipo === 'erro' || tipo === 'aviso') navigator.vibrate?.(tipo === 'erro' ? [30, 40, 30] : 20);
  return fechar;
}

/** Pergunta antes de uma ação. Devolve uma Promise com true (confirmou) ou false. */
export function confirmar({ titulo, texto = '', botao = 'Excluir', perigo = true }) {
  const dlg = document.getElementById('confirmar');
  dlg.querySelector('#cf-titulo').textContent = titulo;
  dlg.querySelector('#cf-texto').textContent = texto;
  dlg.querySelector('#cf-texto').hidden = !texto;
  const sim = dlg.querySelector('#cf-sim');
  sim.textContent = botao;
  sim.classList.toggle('perigo-cheio', perigo);
  sim.classList.toggle('destaque', !perigo);
  dlg.returnValue = '';
  dlg.showModal();
  setTimeout(() => dlg.querySelector('button[value="nao"]').focus(), 30);
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'sim'), { once: true });
  });
}

/** Anima um elemento saindo (some e encolhe) e depois chama "depois". */
export function animarSaida(el, depois) {
  if (!el || reduzirMovimento()) return depois();
  el.style.height = `${el.offsetHeight}px`;
  el.classList.add('anim-saindo');
  // força o navegador a aplicar a altura antes de animar
  void el.offsetHeight;
  el.style.height = '0px';
  setTimeout(depois, 220);
}

/** Destaca um elemento recém-criado. */
export function destacar(el, classe = 'anim-novo') {
  if (!el || reduzirMovimento()) return;
  el.classList.remove(classe);
  void el.offsetWidth;
  el.classList.add(classe);
  el.addEventListener('animationend', () => el.classList.remove(classe), { once: true });
}
