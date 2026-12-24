// Janela do recado secreto: o jogador escreve ao mestre sem os outros verem, e acompanha se ele já leu.
import { toast } from '../interface.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { S } from '../sessao/jogador.js';
import { mandarRecado, recadosEnviados } from '../sessao/recados-jogador.js';

const SITUACAO = { enviando: 'Enviando…', enviado: 'Enviado', lido: 'O mestre leu' };
const hora = (ms) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
let relogio = null;
let desenhado = '';

export const botaoRecado = () => '<button type="button" class="botao largo" data-acao="recado-abrir">Recado secreto ao mestre</button>';

function lista() {
  const html = recadosEnviados().map((r) => `<li><p data-sem-traducao>${esc(r.t)}</p><small>${hora(r.em)} · <span>${SITUACAO[r.situacao]}</span></small></li>`).join('');
  if (html === desenhado) return;
  desenhado = html;
  $('#recado-lista').innerHTML = html;
}
/** A situação muda sozinha (chegou, o mestre leu): confere enquanto a janela está aberta. */
function acompanhar() {
  if (!$('#recado').open) { clearInterval(relogio); relogio = null; return; }
  if (S.fase !== 'dentro') return $('#recado').close();
  lista();
}

registrar('recado-abrir', () => {
  desenhado = null;
  lista();
  $('#recado').showModal();
  clearInterval(relogio);
  relogio = setInterval(acompanhar, 700);
});
registrar('recado-mandar', () => {
  const campo = $('#recado-texto');
  if (S.fase !== 'dentro') return;
  if (!mandarRecado(campo.value)) return campo.focus();
  campo.value = '';
  lista();
  toast('Recado mandado ao mestre', 'sucesso');
});
