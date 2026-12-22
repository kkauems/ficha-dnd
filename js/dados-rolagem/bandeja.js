// Bandeja de dados livre (botão de dados do topo): junta dados e modificador e rola a expressão.
import { toast } from '../interface.js';
import { registrar } from '../nucleo/acoes.js';
import { $ } from '../nucleo/utilidades.js';
import { abrirRolagem } from './rolagem.js';
import { desenharQuemVe } from './mesa.js';

const FACES = [4, 6, 8, 10, 12, 20, 100];
let bandeja = { dados: {}, mod: 0 };

function textoBandeja() {
  const partes = FACES.filter((f) => bandeja.dados[f]).map((f) => `${bandeja.dados[f]}d${f}`);
  if (bandeja.mod) partes.push(String(Math.abs(bandeja.mod)));
  let t = partes.join('+');
  if (bandeja.mod < 0) t = t.replace(/\+(\d+)$/, '-$1');
  return t;
}

function desenharBandeja() {
  $('#dd-dados').innerHTML = FACES.map((f) => `
    <button type="button" class="dd-dado ${f === 20 ? 'd20' : ''}" data-acao="dd-add" data-f="${f}">
      <b>d${f}</b>${bandeja.dados[f] ? `<span class="dd-qtd"><span class="so-leitor">, quantidade </span>${bandeja.dados[f]}</span>` : ''}
    </button>`).join('');
  $('#dd-expr').value = textoBandeja();
}

export function abrirDados() {
  desenharBandeja();
  desenharQuemVe();
  $('#dados').showModal();
}

function rolarBandeja() {
  const expr = $('#dd-expr').value.trim() || 'd20';
  if (!/\d*d\d+/i.test(expr) && !/^\s*[+-]?\d+/.test(expr)) {
    toast('Escreva algo como 2d6+3.', 'aviso');
    return;
  }
  $('#dados').close();
  abrirRolagem({ tipo: 'livre', titulo: `Rolagem: ${expr}`, expr, modo: 'normal' });
}

registrar('dd-add', (alvo) => {
  bandeja.dados[alvo.dataset.f] = (bandeja.dados[alvo.dataset.f] || 0) + 1;
  return desenharBandeja();
});
registrar('dd-mod', (alvo) => {
  bandeja.mod += Number(alvo.dataset.d);
  return desenharBandeja();
});
registrar('dd-limpar', () => {
  bandeja = { dados: {}, mod: 0 };
  return desenharBandeja();
});
registrar('dd-rolar', () => rolarBandeja());
