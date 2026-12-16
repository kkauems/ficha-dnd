// Atualização do app: o service worker busca os arquivos sempre na rede (sem o cache do navegador)
// quando há internet. Quando uma versão nova é instalada, aparece um aviso para recarregar.
import { ficha, salvarAgora } from '../nucleo/estado.js';
import { $ } from '../nucleo/utilidades.js';

function avisarNovaVersao() {
  if ($('#aviso-versao')) return;
  const aviso = document.createElement('button');
  aviso.id = 'aviso-versao';
  aviso.className = 'aviso-versao';
  aviso.textContent = 'Nova versão disponível. Toque para atualizar.';
  aviso.addEventListener('click', () => {
    salvarAgora(ficha);
    location.reload();
  });
  document.body.appendChild(aviso);
}

/** Registra o service worker e passa a procurar versões novas. */
export function iniciarAtualizacao() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const tinhaControlador = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      // Procura atualização ao voltar para o app (no celular ele fica aberto em segundo plano).
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    })
    .catch((e) => console.warn('SW falhou', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (tinhaControlador) avisarNovaVersao();
  });
}
