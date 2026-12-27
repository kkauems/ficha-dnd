// Erros conhecidos: transforma o erro que o navegador, a nuvem ou o leitor de PDF devolve numa frase em
// português que diz o que houve e o que fazer. Contas puras; os avisos na tela ficam em js/ui/erros.js.
// Causa nova: acrescente a linha em CONHECIDOS e a tradução em data/idioma/en-interface.json.

/** Erro lançado pelo próprio app: a mensagem já é o motivo, pronto para a tela (minúscula no começo). */
export class ErroApp extends Error {
  constructor(motivoPronto, extra = {}) {
    super(motivoPronto);
    Object.assign(this, extra);
  }
}

export const SEM_INTERNET = 'sem internet. Conecte o aparelho e tente de novo';
export const SEM_ESPACO = 'falta espaço neste aparelho. Baixe um backup e apague fichas ou imagens que não usa';
export const IMAGEM_RUIM = 'o aparelho não abre este tipo de imagem. Use uma foto em JPG ou PNG';
const SEM_ARMAZENAMENTO = 'o navegador bloqueia o armazenamento deste site. Permita os cookies ou saia da janela anônima';
const DEMOROU = 'a nuvem demorou a responder. Tente de novo daqui a pouco';
const VENCEU = 'a entrada na conta venceu. Nos Ajustes, saia e entre de novo';
const NAO_BAIXOU = 'uma parte do app não baixou. Confira a internet, recarregue o app e tente de novo';

const REDE = /failed to fetch|load failed|networkerror|network ?error|network request failed|network connection was lost|client is offline|importing a module script failed|dynamically imported module/i;

// [código ou nome do erro (o código do Firebase vem sem "auth/" e "firestore/"), motivo]
export const CONHECIDOS = [
  [/^(unavailable|network-request-failed)$/, SEM_INTERNET],
  [/^(QuotaExceededError|NS_ERROR_DOM_QUOTA_REACHED)$/, SEM_ESPACO],
  [/^(SecurityError|web-storage-unsupported)$/, SEM_ARMAZENAMENTO],
  [/^sem-conta$/, 'entre com sua conta Google nos Ajustes'],
  [/^sem-codigo$/, 'não achei um código livre. Tente de novo'],
  [/^permission-denied$/, 'a nuvem não aceitou o pedido. Atualize o app e tente de novo'],
  [/^(unauthenticated|user-token-expired|invalid-user-token|requires-recent-login|user-disabled)$/, VENCEU],
  [/^(resource-exhausted|quota-exceeded)$/, 'a nuvem chegou ao limite de uso do dia. O que você fez continua neste aparelho; tente mais tarde'],
  [/^too-many-requests$/, 'foram muitas tentativas seguidas. Espere alguns minutos e tente de novo'],
  [/^(deadline-exceeded|aborted|internal|cancelled|timeout|internal-error)$/, DEMOROU],
  [/^not-found$/, 'isso não existe mais na nuvem'],
  [/^popup-blocked$/, 'o navegador bloqueou a janela do Google. Permita janelas para este site e tente de novo'],
  [/^(popup-closed-by-user|cancelled-popup-request|user-cancelled)$/, 'a janela do Google foi fechada antes do fim'],
  [/^user-mismatch$/, 'a conta escolhida não é a que está aberta no app'],
  [/^(unauthorized-domain|operation-not-supported-in-this-environment)$/, 'não dá para entrar com o Google por aqui. Abra o app no Chrome ou no Safari, pelo endereço oficial'],
  [/^(admin-restricted-operation|operation-not-allowed)$/, 'não dá para entrar sem conta agora. Entre com sua conta Google nos Ajustes e tente de novo'],
  [/^PasswordException$/, 'este PDF tem senha. Salve uma cópia sem senha e tente de novo'],
  [/^(InvalidPDFException|MissingPDFException|FormatError)$/, 'este PDF está danificado ou não é um PDF'],
  [/^(NotReadableError|NotFoundError)$/, 'não deu para ler o arquivo. Se ele está no Drive ou no iCloud, baixe para o aparelho antes'],
  [/^NotAllowedError$/, 'o navegador não deu permissão'],
  [/^SyntaxError$/, 'o arquivo está danificado ou não foi feito por este app'],
];

const codigoDe = (e) => String(typeof e?.code === 'string' ? e.code : '').replace(/^\w+\//, '');
const semRede = () => globalThis.navigator?.onLine === false;

/** A pessoa desistiu (fechou a janela do Google ou a de compartilhar): não é erro para mostrar. */
export const ehDesistencia = (e) => e?.name === 'AbortError' || /^(popup-closed-by-user|cancelled-popup-request|user-cancelled)$/.test(codigoDe(e));

/** O erro é de falta de internet (e não um defeito que aconteceu com o aparelho fora do ar). */
export function ehSemInternet(e) {
  if (e instanceof ErroApp) return e.message === SEM_INTERNET;
  const c = codigoDe(e);
  if (/^(unavailable|network-request-failed)$/.test(c)) return true;
  if (REDE.test(String(e?.message))) return semRede() || !/module/i.test(e.message);
  return semRede() && /^(deadline-exceeded|internal|internal-error|timeout|cancelled|aborted)$/.test(c);
}

/** Algo não baixou, mesmo que o aparelho diga ter internet (Wi-Fi sem saída). Para o que o app tenta de novo sozinho. */
export const naoBaixou = (e) => ehSemInternet(e) || REDE.test(String(e?.message));

/** O motivo em português, sem ponto no fim, para vir depois de "Não consegui ...: ". */
export function motivo(e) {
  if (e instanceof ErroApp) return e.message.replace(/\.$/, '').replace(/^\p{Lu}(?=\p{Ll})/u, (l) => l.toLowerCase());
  if (ehSemInternet(e)) return SEM_INTERNET;
  if (REDE.test(String(e?.message))) return NAO_BAIXOU; // o aparelho diz ter internet: rede sem saída, ou o arquivo mudou de versão
  const nomes = [codigoDe(e), String(e?.name || '')].filter(Boolean);
  for (const n of nomes) {
    const achou = CONHECIDOS.find(([re]) => re.test(n));
    if (achou) return achou[1];
  }
  const detalhe = codigoDe(e) || e?.name;
  return `algo inesperado aconteceu. Tente de novo${detalhe ? ` (código: ${detalhe})` : ''}`;
}

/** "Não consegui importar: este PDF tem senha. Salve uma cópia sem senha e tente de novo." O erro inteiro vai para o console. */
export function falha(oQue, e) {
  if (!(e instanceof ErroApp)) console.warn(`Não consegui ${oQue}`, e);
  if (codigoDe(e) === 'permission-denied') console.warn('Se a conta está certa, confira se o firestore.rules atual foi publicado no Firebase.');
  return `Não consegui${oQue ? ` ${oQue}` : ''}: ${motivo(e)}.`;
}
