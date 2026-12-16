// Editor de valores personalizados: um toque num número calculado (data-calc) abre a janela
// para trocar o valor automático por um escrito à mão, ou voltar ao automático.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { $, $$ } from '../nucleo/utilidades.js';
import { AUTO, personalizado, formatar, TEXTO, KG, rotulo } from '../nucleo/calculos.js';
import { toast, destacar } from '../interface.js';

export function abrirEditor(chave) {
  const [tipo, arg] = chave.split(':');
  const dlg = $('#editor');
  const input = $('#ed-valor');
  dlg.dataset.chave = chave;
  $('#ed-titulo').textContent = rotulo(tipo, arg);
  $('#ed-auto').textContent = formatar(tipo, AUTO[tipo](arg));
  input.type = TEXTO.has(tipo) ? 'text' : 'number';
  input.step = KG.has(tipo) ? '0.1' : '1';
  input.value = personalizado(tipo, arg) ? ficha.sobrescritas[chave] : '';
  input.placeholder = String(AUTO[tipo](arg));
  $('#ed-limpar').hidden = !personalizado(tipo, arg);
  dlg.showModal();
  setTimeout(() => input.focus({ preventScroll: true }), 50);
}

function fecharEditor(acao) {
  const dlg = $('#editor');
  const chave = dlg.dataset.chave;
  const [tipo] = chave.split(':');
  const bruto = $('#ed-valor').value.trim();
  if (acao === 'auto' || (acao === 'salvar' && bruto === '')) {
    Reflect.deleteProperty(ficha.sobrescritas, chave);
  } else if (acao === 'salvar') {
    if (TEXTO.has(tipo)) ficha.sobrescritas[chave] = bruto;
    else {
      const n = Number(bruto.replace(',', '.').replace('−', '-'));
      if (!Number.isFinite(n)) {
        toast('Digite um número.', 'erro');
        return;
      }
      ficha.sobrescritas[chave] = n;
    }
  }
  dlg.close();
  if (acao !== 'cancelar') {
    salvarAgora(ficha);
    desenhar();
    const voltou = acao === 'auto' || bruto === '';
    toast(voltou ? 'Voltou ao valor automático' : 'Valor personalizado salvo', voltou ? 'info' : 'sucesso');
    for (const el of $$(`[data-calc="${chave}"]`)) destacar(el, 'anim-pop');
  }
}

$('#editor').addEventListener('submit', (ev) => {
  ev.preventDefault();
  fecharEditor(ev.submitter?.value || 'salvar');
});
$('#editor').addEventListener('cancel', () => fecharEditor('cancelar'));
$('#ed-valor').addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') {
    ev.preventDefault();
    fecharEditor('salvar');
  }
});
