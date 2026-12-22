// Teclas da mesa do mestre no computador: N próximo turno (ou começar), P voltar, A dano em área,
// M cartões ou mapa, D valor do dano, Esc sai do dano em área. No celular, nada disto se aplica.

import { abrirCartaoDe } from '../ui/cartoes.js';
import { $, M, acoes } from './estado.js';
import { anotar } from './diario.js';
import { mudarVisao } from './mapa.js';
import { horaAgora } from '../nucleo/utilidades.js';

const emCampo = (t) => /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
const livre = () => M.camp && M.larga && !document.querySelector('dialog[open]');

/** A tecla que a pessoa apertou vira uma destas ações, ou null. */
export function acaoDaTecla(tecla) {
  const cb = M.camp.combate;
  switch (tecla.toLowerCase()) {
    case 'n': return !cb.lista.length ? null : cb.vez ? 'proximo' : 'comecar';
    case 'p': return cb.vez ? 'voltar-turno' : null;
    case 'a': return M.aba === 'combate' && cb.lista.some((x) => x.tipo === 'mon') ? 'area-alternar' : null;
    case 'm': return M.aba === 'combate' ? 'mesa-visao' : null;
    default: return null;
  }
}

document.addEventListener('keydown', (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing || !livre()) return;
  if (ev.key === 'Escape' && M.area) { ev.preventDefault(); return acoes['area-alternar'](); }
  if (emCampo(ev.target)) return;
  if (ev.key.toLowerCase() === 'd' && M.aba === 'combate') {
    const campo = $('#m-area-qtd') || $('#mf-qtd');
    if (campo) { ev.preventDefault(); abrirCartaoDe(campo); campo.focus(); campo.select(); }
    return;
  }
  const nome = acaoDaTecla(ev.key);
  if (nome === 'mesa-visao') { ev.preventDefault(); return mudarVisao(M.visao === 'mapa' ? 'cartoes' : 'mapa'); }
  if (nome) { ev.preventDefault(); acoes[nome](); }
});

document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.isComposing || !M.camp) return;
  if (ev.target.id === 'm-area-qtd') { ev.preventDefault(); $('[data-m="area-aplicar"][data-t="dano"]')?.click(); }
  if (ev.target.id === 'm-nota') {
    ev.preventDefault();
    const texto = ev.target.value.trim();
    if (!texto) return;
    ev.target.value = '';
    anotar(`[${horaAgora()}] ${texto}`);
  }
});

// Iniciativas em sequência: Enter ou Tab grava e vai para o próximo campo. A lista se reordena a cada
// número, então o próximo é escolhido antes de gravar. Na captura, antes do Enter geral de eventos.js.
document.addEventListener('keydown', (ev) => {
  if (!M.camp || !M.larga || !ev.target.dataset?.mIni || (ev.key !== 'Enter' && ev.key !== 'Tab') || ev.shiftKey) return;
  const campos = [...document.querySelectorAll('.mm-ordem [data-m-ini]')];
  const proximo = campos[campos.indexOf(ev.target) + 1]?.dataset.mIni;
  if (!proximo && ev.key === 'Tab') return;
  ev.preventDefault();
  ev.target.blur();
  if (proximo) { const el = $(`.mm-ordem [data-m-ini="${proximo}"]`); el?.focus(); el?.select(); }
}, true);
