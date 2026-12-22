// Atualização do app: o service worker abre o app pelo que está guardado no aparelho e baixa a versão nova
// em segundo plano. Quando ela está pronta, aparece um aviso; até a pessoa tocar (ou fechar o app), nada muda.
import { ficha, salvarAgora } from '../nucleo/estado.js';
import { $ } from '../nucleo/utilidades.js';

let registro = null;
let recarregar = false; // a pessoa tocou no aviso: recarrega assim que a versão nova assumir

function avisarNovaVersao() {
  if ($('#aviso-versao')) return;
  const aviso = document.createElement('button');
  aviso.id = 'aviso-versao';
  aviso.className = 'aviso-versao';
  aviso.textContent = 'Nova versão disponível. Toque para atualizar.';
  aviso.addEventListener('click', () => {
    salvarAgora(ficha);
    if (!registro?.waiting) { location.reload(); return; }
    recarregar = true;
    registro.waiting.postMessage('ativar');
  });
  document.body.appendChild(aviso);
}

/** Avisa quando a versão que está sendo baixada termina de chegar. */
function acompanhar(novo) {
  novo?.addEventListener('statechange', () => {
    if (novo.state === 'installed' && registro.waiting && navigator.serviceWorker.controller) avisarNovaVersao();
  });
}

/** Registra o service worker e passa a procurar versões novas. */
export function iniciarAtualizacao() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const tinhaControlador = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      registro = reg;
      if (reg.waiting) avisarNovaVersao();
      acompanhar(reg.installing);
      reg.addEventListener('updatefound', () => acompanhar(reg.installing));
      // Procura atualização ao voltar para o app (no celular ele fica aberto em segundo plano).
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    })
    .catch((e) => console.warn('SW falhou', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recarregar) location.reload();
    else if (tinhaControlador) avisarNovaVersao();
  });
}
