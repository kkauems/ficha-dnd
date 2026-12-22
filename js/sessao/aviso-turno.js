// Aviso de turno: quando chega a vez da pessoa, o celular vibra, toca um som e mostra uma faixa grande na tela.
// O iPhone não deixa sites vibrarem, e o som não sai com o telefone no silencioso: a faixa é o que sempre aparece.
// Tudo só funciona com o app aberto e a tela ligada (no combate o app segura a tela). A escolha fica no aparelho.
import { registrar } from '../nucleo/acoes.js';

const CHAVE = 'ficha-dnd:aviso-turno';
export const vibra = () => typeof navigator !== 'undefined' && Boolean(navigator.vibrate);

export const seguraTela = () => typeof navigator !== 'undefined' && Boolean(navigator.wakeLock);

/** { ligado, som, tela }. Sem escolha, o som nasce ligado só onde o aparelho não vibra. */
export function prefAviso() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(CHAVE)); } catch { /* padrão */ }
  return { ligado: true, som: !vibra(), tela: true, ...p };
}
export function salvarPrefAviso(mudanca) {
  try { localStorage.setItem(CHAVE, JSON.stringify({ ...prefAviso(), ...mudanca })); } catch { /* sem espaço: segue com o padrão */ }
}

let audio = null;
/** O navegador só deixa tocar som depois de um toque na tela: chame de dentro de um. */
export function destravarSom() {
  const Contexto = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Contexto || !prefAviso().som) return;
  try {
    audio ||= new Contexto();
    if (audio.state !== 'running') audio.resume();
  } catch { audio = null; }
}

function tocar() {
  // Parado, o navegador guardaria as notas para tocar no próximo toque, fora de hora.
  if (!prefAviso().som || audio?.state !== 'running') return;
  try {
    [880, 1175, 1568].forEach((hz, i) => {
      const osc = audio.createOscillator();
      const vol = audio.createGain();
      const t = audio.currentTime + i * 0.16;
      osc.frequency.value = hz;
      vol.gain.setValueAtTime(0.0001, t);
      vol.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      vol.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(vol).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  } catch { /* sem som neste aparelho */ }
}
function chamar() {
  if (vibra() && navigator.userActivation?.hasBeenActive !== false) {
    try { navigator.vibrate([200, 100, 200, 100, 400]); } catch { /* sem vibração */ }
  }
  tocar();
}

let naSessao = false;
let emCombate = false;
let trava = null;
let pedindo = false;
const querTela = () => emCombate && prefAviso().ligado && prefAviso().tela && document.visibilityState === 'visible';
/** Segura ou solta a tela conforme o combate e a escolha. O aparelho solta sozinho quando o app vai para o fundo. */
export async function ajustarTela() {
  if (!seguraTela() || pedindo) return;
  try {
    if (querTela() && (!trava || trava.released)) {
      pedindo = true;
      trava = await navigator.wakeLock.request('screen');
      pedindo = false;
      if (!querTela()) ajustarTela(); // mudou enquanto o aparelho respondia
    } else if (!querTela() && trava) {
      const t = trava;
      trava = null;
      await t.release();
    }
  } catch { pedindo = false; trava = null; } // economia de bateria, por exemplo
}
/** Chamado a cada estado da sessão que chega. */
export function seguirSessao(combate) {
  naSessao = true;
  emCombate = combate;
  ajustarTela();
}
export function sairDaSessao() {
  naSessao = false;
  emCombate = false;
  ajustarTela();
  tirarAviso();
}

let pendente = false; // chegou a vez com o app no fundo: chama de novo quando voltar
/** Mostra a faixa (por cima de janelas abertas também), vibra e toca. */
export function avisarTurno(rodada) {
  if (!prefAviso().ligado) return;
  let el = document.getElementById('sv-aviso');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sv-aviso';
    el.className = 'sv-aviso';
    el.setAttribute('role', 'alert');
    if ('showPopover' in el) el.setAttribute('popover', 'manual');
  }
  el.innerHTML = `<button type="button" data-acao="aviso-fechar"><b>É a sua vez!</b><small>${rodada ? `Rodada ${Number(rodada)}. ` : ''}Toque para fechar</small></button>`;
  // Dentro da janela aberta, senão o toque não chega: o resto da página fica inerte.
  ([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).append(el);
  try { if (el.showPopover && !el.matches(':popover-open')) el.showPopover(); } catch { /* sem popover */ }
  pendente = document.visibilityState === 'hidden';
  chamar();
}
export function tirarAviso() {
  pendente = false;
  globalThis.document?.getElementById?.('sv-aviso')?.remove();
}

registrar('aviso-fechar', tirarAviso);
globalThis.document?.addEventListener?.('visibilitychange', () => {
  ajustarTela();
  if (pendente && document.visibilityState === 'visible') { pendente = false; chamar(); }
});
// No iPhone só o fim do toque vale como gesto para liberar o som.
for (const tipo of ['pointerup', 'keydown']) {
  globalThis.document?.addEventListener?.(tipo, () => { if (naSessao) destravarSom(); }, { capture: true, passive: true });
}
