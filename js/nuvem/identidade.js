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
