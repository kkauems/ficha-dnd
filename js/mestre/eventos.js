// Eventos do modo mestre: o clique procura a ação registrada (data-m), a edição passa pelos editores de cada área.

import { $, M, acoes, editores } from './estado.js';
import { CH_ATUAL, CH_MODO, lerCamp } from './dados.js';

function aoClicar(ev) {
  const alvo = ev.target.closest('[data-m]');
  if (!alvo) return;
  const fn = acoes[alvo.dataset.m];
  if (fn) fn(alvo, alvo.dataset.uid);
}

function aoEditar(ev) {
  if (!M.camp) return;
  for (const fn of editores) if (fn(ev.target, ev)) return;
}

export function iniciar(funcoes) {
  M.ctx = funcoes;
  if (localStorage.getItem(CH_MODO) === 'mestre') {
    M.camp = lerCamp(localStorage.getItem(CH_ATUAL));
    if (!M.camp) localStorage.removeItem(CH_MODO);
  }
  document.addEventListener('click', aoClicar);
  document.addEventListener('input', aoEditar);
  document.addEventListener('change', aoEditar);
}

document.addEventListener('toggle', (ev) => {
  const d = ev.target;
  if (!M.camp || d.tagName !== 'DETAILS' || !d.dataset.chave || !/^(ses|mun|dia|pj):/.test(d.dataset.chave)) return;
  const uid = d.dataset.chave.slice(d.dataset.chave.indexOf(':') + 1);
  if (d.open) M.abertas.add(uid); else M.abertas.delete(uid);
}, true);

// Enter no campo de quantidade aplica dano, como no Combate da ficha.
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter') return;
  if (ev.target.id === 'mf-qtd') { ev.preventDefault(); $('[data-m="pv-aplicar"][data-t="dano"]')?.click(); }
  if (ev.target.dataset?.mIni) { ev.preventDefault(); ev.target.blur(); }
});
