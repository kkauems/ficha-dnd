// A ficha recebida aberta no próprio app, em modo de visualização (js/leitura/vista.js), dentro do visor do mestre.
// O app roda num quadro à parte, com armazenamento só na memória (js/leitura/): nada muda neste aparelho.
import { $ } from '../nucleo/utilidades.js';

/** Abre a ficha (já normalizada) no visor. */
export function abrirFichaNoApp(ficha) {
  const area = $('#visor-app');
  const quadro = document.createElement('iframe');
  quadro.title = `Ficha de ${ficha.nome || 'Sem nome'}`;
  quadro.fichaParaLer = JSON.stringify({ ...ficha, id: 'leitura' });
  quadro.src = location.pathname;
  quadro.addEventListener('leitura-pronta', () => area.classList.add('pronto'));
  quadro.addEventListener('leitura-fechar', () => $('#visor').close());
  const espera = document.createElement('p');
  espera.className = 'dica';
  espera.setAttribute('role', 'status');
  espera.textContent = 'Abrindo a ficha…';
  area.classList.remove('pronto');
  area.replaceChildren(espera, quadro);
}

/** Fechado, o quadro não fica ocupando memória. */
export const fecharFichaNoApp = () => $('#visor-app').replaceChildren();
$('#visor')?.addEventListener('close', fecharFichaNoApp);
