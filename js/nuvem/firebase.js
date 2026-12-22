// Ponte com o Firebase: carrega o SDK (js/vendor/firebase.js) só quando a conta é usada,
// faz o login Google e guarda as fichas no Firestore em users/{uid}/fichas/{id}.
import { CONFIG_FIREBASE } from './config.js';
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
/** Para js/nuvem/identidade.js usar o mesmo login. Só depois de iniciar(). */
export const conexao = () => ({ app, auth });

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
export async function entrarComGoogle() {
  await iniciar();
  const provedor = new sdk.GoogleAuthProvider();
  provedor.setCustomParameters({ prompt: 'select_account' });
  try {
    return (await sdk.signInWithPopup(auth, provedor)).user;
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
  const provedor = new sdk.GoogleAuthProvider();
  await sdk.reauthenticateWithPopup(auth.currentUser, provedor);
}

export const sair = () => sdk.signOut(auth);

const pasta = () => ['users', auth.currentUser.uid, 'fichas'];
const refFicha = (id) => sdk.doc(db, ...pasta(), id);

/** Apaga todas as fichas da nuvem, o documento do usuário e a conta de login. */
export async function apagarContaEDados() {
  const { uid } = auth.currentUser;
  // Os links de leitura somem com a conta. Sem as regras novas publicadas não existe link nenhum.
  const meusLinks = await links.listar().catch((e) => { if (e.code === 'permission-denied') return []; throw e; });
  for (const l of meusLinks) await links.desligar(l.token);
  const { apagarMinhasSalas } = await import('./tempo-real.js');
  await apagarMinhasSalas().catch((e) => { if (e.code !== 'permission-denied') throw e; });
  const { sairDeTodas } = await import('./campanha.js');
  await sairDeTodas().catch((e) => { if (e.code !== 'permission-denied') throw e; });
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
export function caber(texto) {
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

// ---- links de leitura: compartilhadas/{token} (qualquer um com o token lê, ninguém lista) ----
// users/{uid}/links/{token} é o índice do dono: serve para listar, desligar e apagar com a conta.
const novoToken = () => {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const refIndice = (t) => sdk.doc(db, 'users', auth.currentUser.uid, 'links', t);
const refPublica = (t) => sdk.doc(db, 'compartilhadas', t);

export const links = {
  async listar() {
    const r = await sdk.getDocs(sdk.collection(db, 'users', auth.currentUser.uid, 'links'));
    return r.docs.map((d) => ({ token: d.id, ficha: String(d.data().ficha || ''), nome: String(d.data().nome || ''), em: Number(d.data().em) || 0 }));
  },
  /** Cria (sem `token`) ou atualiza o link da ficha. Devolve {token, em}. Não religa um link já desligado. */
  async gravar(fichaId, texto, existente) {
    const token = existente || novoToken();
    const dados = caber(texto);
    let nome = '';
    try { nome = String(JSON.parse(texto).nome || '').slice(0, 100); } catch { /* sem nome */ }
    const em = Date.now();
    await sdk.runTransaction(db, async (tx) => {
      if (existente && !(await tx.get(refIndice(token))).exists()) throw Object.assign(new Error('o link foi desligado em outro aparelho'), { desligado: true });
      tx.set(refPublica(token), { dono: auth.currentUser.uid, dados, nome, em });
      tx.set(refIndice(token), { ficha: fichaId, nome, em });
    });
    return { token, em };
  },
  async desligar(token) {
    const lote = sdk.writeBatch(db);
    lote.delete(refPublica(token));
    lote.delete(refIndice(token));
    await lote.commit();
  },
  /** Leitura sem login: {dados, nome, em} ou null se o link foi desligado. */
  async ler(token) {
    await iniciar();
    const d = await sdk.getDoc(sdk.doc(db, 'compartilhadas', token));
    return d.exists() ? { dados: String(d.data().dados || ''), nome: d.data().nome || '', em: Number(d.data().em) || 0 } : null;
  },
};
export { emAppDaTela };
