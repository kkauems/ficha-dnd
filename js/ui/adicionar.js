// Janela do "+ Adicionar": as origens de um item novo, uma por linha. Escolher fecha a janela e faz a ação da opção.
import { registrar, executar } from '../nucleo/acoes.js';
import { origens } from '../nucleo/adicionar.js';
import { $, esc } from '../nucleo/utilidades.js';
import { aoFechar } from './folhas.js';

registrar('abrir-adicionar', (alvo) => {
  const [titulo, opcoes] = origens.get(alvo.dataset.origens)(alvo);
  $('#ad-titulo').textContent = titulo;
  $('#ad-lista').innerHTML = opcoes.map(([atributos, nome, texto]) => `
    <li><button type="button" class="opcao-linha" ${atributos}><b>${esc(nome)}</b>${texto ? `<small>${esc(texto)}</small>` : ''}</button></li>`).join('');
  $('#adicionar').showModal();
});

// Antes do clique geral (js/ui/navegacao.js): a ação só roda com a janela já fechada, senão a página
// voltaria para onde estava e o item novo sairia de vista.
$('#adicionar')?.addEventListener('click', (ev) => {
  const bt = ev.target.closest('.opcao-linha');
  if (!bt) return;
  ev.stopPropagation();
  aoFechar($('#adicionar'), () => executar(bt.dataset.acao, bt, ev));
});
