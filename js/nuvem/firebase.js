// Ponte com o Firebase: carrega o SDK (js/vendor/firebase.js) só quando a conta é usada,
// faz o login Google e guarda as fichas no Firestore em users/{uid}/fichas/{id}.
import { CONFIG_FIREBASE, CLIENTE_GOOGLE } from './config.js';
import { ErroRev } from './sincronia.js';

const LIMITE_BYTES = 950000; // o Firestore aceita ~1 MiB por documento

let sdk = null;
let app = null;
let auth = null;
let db = null;

export async function iniciar() {
  if (sdk) return sdk;
  sdk = await import('../vendor/firebase.js');
  app = sdk.initializeApp(CONFIG_FIREBASE);
  auth = sdk.getAuth(app);
  db = sdk.getFirestore(app);
  return sdk;
}

export const usuarioAtual = () => auth?.currentUser || null;

/** Chama `fn(usuario|null)` agora e a cada entrada ou saída. */
export function aoMudarUsuario(fn) {
  return sdk.onAuthStateChanged(auth, fn);
}

const emAppDaTela = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const FALLBACK_REDIRECT = ['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'];

/**
 * Login Google. Usa a janela (popup), que é o caminho que continua funcionando nos navegadores
 * que bloqueiam armazenamento de terceiros (Safari/iPhone). Se o ambiente não deixar abrir a
 * janela, tenta o redirecionamento; o resultado dele chega em `resultadoRedirecionamento()`.
 */
const K_ESTADO = 'ficha-dnd:nuvem:estado';
const comTempo = (promessa, ms) => Promise.race([
  promessa,
  new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('A janela de login não respondeu'), { code: 'tempo-esgotado' })), ms)),
]);

/**
 * No app da tela inicial do iPhone a janela do Firebase abre e nunca devolve o resultado.
 * Lá o login é feito na própria página: vai ao Google e volta para esta mesma página com o
 * token no endereço (#access_token=...), que `concluirRetorno()` troca pelo login do Firebase.
 */
function irAoGoogle() {
  const estado = Math.random().toString(36).slice(2) + Date.now().toString(36);
  localStorage.setItem(K_ESTADO, estado);
  const volta = location.origin + location.pathname;
  const q = new URLSearchParams({
    client_id: CLIENTE_GOOGLE, redirect_uri: volta, response_type: 'token',
    scope: 'openid email profile', state: estado, prompt: 'select_account',
  });
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
}

export async function concluirRetorno() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.has('access_token') && !h.has('error')) return null;
  const esperado = localStorage.getItem(K_ESTADO);
  localStorage.removeItem(K_ESTADO);
  history.replaceState(null, '', location.pathname + location.search);
  if (h.has('error')) throw Object.assign(new Error(h.get('error')), { code: `google/${h.get('error')}` });
  if (!esperado || h.get('state') !== esperado) throw Object.assign(new Error('Retorno do login inválido'), { code: 'estado-invalido' });
  await iniciar();
  const cred = sdk.GoogleAuthProvider.credential(null, h.get('access_token'));
  return (await sdk.signInWithCredential(auth, cred)).user;
}

/**
 * Login Google. Na tela inicial do iPhone vai pela página (acima, se CLIENTE_GOOGLE estiver
 * preenchido); nos demais usa a janela (popup) e, se ela for bloqueada, o redirecionamento.
 */
export async function entrarComGoogle() {
  if (CLIENTE_GOOGLE && emAppDaTela()) { irAoGoogle(); return null; }
  await iniciar();
  const provedor = new sdk.GoogleAuthProvider();
  provedor.setCustomParameters({ prompt: 'select_account' });
  try {
    return (await comTempo(sdk.signInWithPopup(auth, provedor), 90000)).user;
  } catch (e) {
    if (!FALLBACK_REDIRECT.includes(e.code)) throw e;
    await sdk.signInWithRedirect(auth, provedor);
    return null;
  }
}

export async function resultadoRedirecionamento() {
  await iniciar();
  try { return (await sdk.getRedirectResult(auth))?.user || null; } catch (e) { return Promise.reject(e); }
}

export async function reautenticar() {
  if (CLIENTE_GOOGLE && emAppDaTela()) return; // sem janela aqui: vale o login recente, senão pede para entrar de novo
  const provedor = new sdk.GoogleAuthProvider();
  await sdk.reauthenticateWithPopup(auth.currentUser, provedor);
}

export const sair = () => sdk.signOut(auth);

const pasta = () => ['users', auth.currentUser.uid, 'fichas'];
const refFicha = (id) => sdk.doc(db, ...pasta(), id);

/** Apaga todas as fichas da nuvem, o documento do usuário e a conta de login. */
export async function apagarContaEDados() {
  const { uid } = auth.currentUser;
  const todas = await sdk.getDocs(sdk.collection(db, ...pasta()));
  for (let i = 0; i < todas.docs.length; i += 400) {
    const lote = sdk.writeBatch(db);
    todas.docs.slice(i, i + 400).forEach((d) => lote.delete(d.ref));
    await lote.commit();
  }
  await sdk.deleteUser(auth.currentUser);
  return uid;
}

const doDoc = (d) => ({ id: d.id, rev: Number(d.data().rev) || 0, dados: d.data().dados ?? null, excluido: Boolean(d.data().excluido) });

/** Dados da ficha, reduzindo a foto se o texto passar do limite do documento. */
function caber(texto) {
  if (new TextEncoder().encode(texto).length < LIMITE_BYTES) return texto;
  try {
    const f = JSON.parse(texto);
    if (f.historia) f.historia.foto = '';
    const menor = JSON.stringify(f);
    if (new TextEncoder().encode(menor).length < LIMITE_BYTES) return menor;
  } catch { /* cai no erro abaixo */ }
  throw new Error('Ficha grande demais para a nuvem');
}

export const remoto = {
  async listar() {
    return (await sdk.getDocs(sdk.collection(db, ...pasta()))).docs.map(doDoc);
  },
  async obter(id) {
    const d = await sdk.getDoc(refFicha(id));
    return d.exists() ? doDoc(d) : null;
  },
  async enviar(id, texto, esperada) {
    const dados = caber(texto);
    let nome = '';
    try { nome = String(JSON.parse(texto).nome || '').slice(0, 100); } catch { /* sem nome */ }
    const ref = refFicha(id);
    return sdk.runTransaction(db, async (tx) => {
      const d = await tx.get(ref);
      const atual = d.exists() ? Number(d.data().rev) || 0 : 0;
      if (atual !== esperada) throw new ErroRev();
      tx.set(ref, { dados, rev: atual + 1, excluido: false, nome, em: Date.now() });
      return atual + 1;
    });
  },
  async excluir(id, esperada) {
    const ref = refFicha(id);
    return sdk.runTransaction(db, async (tx) => {
      const d = await tx.get(ref);
      const atual = d.exists() ? Number(d.data().rev) || 0 : 0;
      if (atual !== esperada) throw new ErroRev();
      tx.set(ref, { dados: null, rev: atual + 1, excluido: true, nome: '', em: Date.now() });
    });
  },
};
export { emAppDaTela };
