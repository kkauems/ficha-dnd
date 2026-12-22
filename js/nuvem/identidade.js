// Quem está falando com a nuvem numa sala (sessão ou campanha): a conta Google ou um convidado anônimo.
import { CONFIG_FIREBASE } from './config.js';
import * as FB from './firebase.js';

let convidado = null; // segunda conexão, para o login anônimo não se misturar com a conta Google

/**
 * Com conta Google aberta, é ela. Sem conta, o jogador entra como convidado (login anônimo);
 * o mestre precisa da conta (`google: true` lança 'sem-conta'). `via` repete a escolha de antes.
 */
export async function identidade({ google = false, via = '' } = {}) {
  const sdk = await FB.iniciar();
  const { app, auth } = FB.conexao();
  await auth.authStateReady();
  if (auth.currentUser && via !== 'convidado') return { uid: auth.currentUser.uid, via: 'google', app };
  if (google || via === 'google') throw Object.assign(new Error('sem-conta'), { code: 'sem-conta' });
  if (!convidado) {
    const outro = sdk.initializeApp(CONFIG_FIREBASE, 'convidado');
    convidado = { app: outro, auth: sdk.getAuth(outro) };
  }
  await convidado.auth.authStateReady();
  if (!convidado.auth.currentUser) await sdk.signInAnonymously(convidado.auth);
  return { uid: convidado.auth.currentUser.uid, via: 'convidado', app: convidado.app };
}

/** O motivo do erro em português, para mostrar na tela. */
export function motivo(e) {
  const c = String(e?.code || '');
  if (c === 'sem-conta') return 'entre com sua conta Google nos Ajustes';
  if (c === 'permission-denied') return 'as regras novas do Firestore ainda não foram publicadas no Firebase';
  if (/admin-restricted-operation|operation-not-allowed/.test(c)) return 'o login anônimo ainda não está ligado no Firebase. Entre com sua conta Google nos Ajustes e tente de novo';
  if (c === 'unavailable' || /network/.test(c) || !navigator.onLine || /fetch|import/i.test(e?.message)) return 'sem internet';
  return e?.message || c;
}
