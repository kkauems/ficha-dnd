// Janela com a regra em duas linhas de um termo do jogo, com atalho para o tópico do Guia rápido.
import { registrar } from '../nucleo/acoes.js';
import { TERMOS } from '../nucleo/termo.js';
import { $ } from '../nucleo/utilidades.js';
import { destacar } from '../interface.js';
import { irPara } from './navegacao.js';
import { alternarCartao } from './cartoes.js';

let atual = null;

registrar('termo', (alvo) => {
  const t = TERMOS[alvo.dataset.termo];
  if (!t) return;
  atual = alvo.dataset.termo;
  $('#tm-titulo').textContent = t[0];
  $('#tm-texto').textContent = t[1];
  $('#termo').showModal();
});

function mostrarNoGuia() {
  irPara('guia');
  const el = $(`details[data-chave="guia-${TERMOS[atual][2]}"]`, $('#conteudo'));
  if (!el) return;
  const cartao = el.closest('section.recolhido');
  if (cartao) alternarCartao(cartao, true);
  el.open = true;
  // Depois de a folha fechar e a troca de aba voltar a página para o topo.
  setTimeout(() => {
    el.scrollIntoView({ block: 'center' });
    el.querySelector('summary')?.focus({ preventScroll: true });
    destacar(el, 'anim-busca');
  }, 80);
}

registrar('termo-guia', () => {
  const dlg = $('#termo');
  // Com a folha aberta a página não rola: espera fechar.
  dlg.addEventListener('close', mostrarNoGuia, { once: true });
  dlg.close();
});
