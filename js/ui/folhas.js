// Janelas (folhas): descem animadas ao fechar e, ao fechar a última, a página volta para onde estava.
import { lembrarFoco, prepararAbas } from './foco.js';

let rolagemAntesDaJanela = null;
/** A pessoa mudou de lugar (outra aba, outra tela): não volta para a rolagem de antes da janela. */
export function esquecerRolagemDaJanela() { rolagemAntesDaJanela = null; }

const fecharNativo = HTMLDialogElement.prototype.close;
const abrirNativo = HTMLDialogElement.prototype.showModal;
const DURACAO_FECHAR = 200;
HTMLDialogElement.prototype.close = function fecharAnimado(valor) {
  if (!this.open) return;
  const semAnimacao = !this.classList.contains('folha') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (semAnimacao) return fecharNativo.call(this, valor);
  if (this._fechando) return;
  this.classList.add('fechando');
  this._fechando = setTimeout(() => {
    this._fechando = null;
    this.classList.remove('fechando');
    fecharNativo.call(this, valor);
  }, DURACAO_FECHAR);
};
HTMLDialogElement.prototype.showModal = function abrirAnimado() {
  if (this._fechando) {
    // Reaberta enquanto descia: cancela o fechamento e sobe de novo.
    clearTimeout(this._fechando);
    this._fechando = null;
    this.classList.remove('fechando');
    return;
  }
  // Guarda onde a página estava: no iPhone o teclado de um campo da janela rola a página por baixo.
  if (!document.querySelector('dialog[open]')) rolagemAntesDaJanela = window.scrollY;
  this._devolverFoco = lembrarFoco();
  prepararAbas(this);
  abrirNativo.call(this);
  abertas.splice(0, abertas.length, ...abertas.filter((d) => d !== this && d.open), this);
  empilhar();
};
// Botão voltar do sistema: com janela aberta, fecha a janela em vez de sair do app. Uma entrada no
// histórico enquanto houver janela; ao fechar a última pela tela, a entrada é desfeita.
const abertas = [];
let empilhada = false;
let voltando = false;
function empilhar() {
  if (empilhada || voltando) return;
  history.pushState({ folha: true }, '');
  empilhada = true;
}
window.addEventListener('popstate', () => {
  if (voltando) {
    voltando = false;
    if (document.querySelector('dialog[open]')) empilhar(); // outra janela abriu nesse meio-tempo
    return;
  }
  if (!empilhada) return;
  empilhada = false;
  const topo = abertas.filter((d) => d.open).at(-1);
  if (!topo) return;
  // Como o Esc: quem tem escolhas a perder (o guia) pergunta antes de fechar.
  if (topo.dispatchEvent(new Event('cancel', { cancelable: true }))) topo.close('');
  if (abertas.some((d) => d.open && (d !== topo || d.id === 'guia-criacao'))) empilhar();
});
document.addEventListener('close', () => setTimeout(() => {
  if (!empilhada || document.querySelector('dialog[open]')) return;
  empilhada = false;
  voltando = true;
  history.back();
}, 0), true);

/** Fecha a janela e só então chama fn, já com a rolagem da página e o histórico de volta ao lugar. */
export function aoFechar(dlg, fn) {
  dlg.addEventListener('close', () => {
    let foi = false;
    const ir = () => {
      if (foi) return;
      foi = true;
      window.removeEventListener('popstate', ir);
      fn();
    };
    window.addEventListener('popstate', ir);
    setTimeout(ir, 200); // com outra janela por baixo não há volta no histórico para esperar
  }, { once: true });
  dlg.close();
}

// Ao fechar a última janela, a página volta para onde estava antes de abrir.
document.addEventListener('close', (ev) => {
  if (!(ev.target instanceof HTMLDialogElement) || rolagemAntesDaJanela === null) return;
  if (document.querySelector('dialog[open]')) return;
  const y = rolagemAntesDaJanela;
  rolagemAntesDaJanela = null;
  if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
}, true);
// O botão que abriu a janela pode ter sido redesenhado: o foco volta para o novo.
document.addEventListener('close', (ev) => {
  const dlg = ev.target;
  if (dlg instanceof HTMLDialogElement) setTimeout(() => { dlg._devolverFoco?.(); dlg._devolverFoco = null; }, 0);
}, true);
// O X que não é botão de formulário (não pode ser o que o Enter aciona): fecha como o Esc.
document.addEventListener('click', (ev) => {
  const dlg = ev.target.closest?.('[data-fechar]')?.closest('dialog');
  if (dlg?.dispatchEvent(new Event('cancel', { cancelable: true }))) dlg.close('');
});
// Botões de formulário method="dialog" e a tecla Esc também passam pela animação.
document.addEventListener('submit', (ev) => {
  const form = ev.target;
  const dlg = form.closest?.('dialog.folha');
  if (ev.defaultPrevented || !dlg || form.getAttribute('method') !== 'dialog') return;
  ev.preventDefault();
  dlg.close(ev.submitter?.value ?? '');
});
document.addEventListener('cancel', (ev) => {
  const dlg = ev.target;
  if (ev.defaultPrevented || !dlg.matches?.('dialog.folha')) return;
  ev.preventDefault();
  dlg.close('');
}, true);
