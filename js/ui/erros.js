// Avisos de erro na tela. `avisarErro('importar', e)` mostra o motivo e o que fazer (textos em js/nucleo/erros.js).
// O que escapa de todo mundo (defeito, arquivo que não baixou) também vira aviso, em vez de o toque não fazer nada.
import { toast } from '../interface.js';
import { ErroApp, falha, motivo, ehDesistencia, ehSemInternet, SEM_INTERNET } from '../nucleo/erros.js';

/** Aviso de erro: "Não consegui `oQue`: motivo". `tentar`: põe o botão "Tentar de novo". Desistência não avisa. */
export function avisarErro(oQue, e, { tentar } = {}) {
  if (ehDesistencia(e)) return;
  toast(falha(oQue, e), 'erro', tentar ? { acao: { texto: 'Tentar de novo', aoClicar: tentar } } : {});
}

const INTERVALO = 15000; // um defeito que se repete avisa uma vez a cada tanto
let ultimo = 0;

/** O aviso para um erro que ninguém tratou, ou '' se é melhor ficar quieto. `tocou`: a pessoa acabou de mexer no app. */
export function textoDoInesperado(e, tocou) {
  if (!e || ehDesistencia(e)) return '';
  // Nuvem e rede falhando por trás, sem a pessoa pedir nada: o app tenta de novo sozinho.
  const daNuvem = ehSemInternet(e) || typeof e.code === 'string';
  if (daNuvem && !tocou) return '';
  if (e instanceof ErroApp || daNuvem) return falha('', e);
  const texto = motivo(e);
  return texto.startsWith('algo inesperado')
    ? 'Algo deu errado e a última ação pode não ter funcionado. Se a tela ficar estranha, recarregue.'
    : `Não consegui: ${texto}.`;
}

function inesperado(e) {
  // Ainda abrindo: quem avisa é js/falha-abertura.js.
  if (!document.getElementById('conteudo')?.childElementCount) return;
  if (Date.now() - ultimo < INTERVALO) return;
  const texto = textoDoInesperado(e, navigator.userActivation?.isActive ?? true);
  if (!texto) return;
  ultimo = Date.now();
  const recarregar = { texto: 'Recarregar', aoClicar: () => location.reload() };
  toast(texto, 'erro', texto.includes(SEM_INTERNET) ? {} : { acao: recarregar });
}

globalThis.window?.addEventListener?.('unhandledrejection', (ev) => inesperado(ev.reason));
globalThis.window?.addEventListener?.('error', (ev) => {
  // Sem `error` é imagem que não abriu ou aviso do navegador; de outro endereço, é extensão.
  if (ev.error && (!ev.filename || ev.filename.startsWith(location.origin))) inesperado(ev.error);
});
