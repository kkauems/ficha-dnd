// Salas em tempo real no Firestore: a sessão do mestre e quem entrou nela. Só conversa com a nuvem;
// o que vai em cada documento é decidido em js/sessao/publico.js, e quem pode o quê, em firestore.rules.
// O SDK com tempo real (js/vendor/firebase-vivo.js) só é baixado quando alguém abre ou entra numa sessão.
import { CONFIG_FIREBASE } from './config.js';
import * as FB from './firebase.js';
import { novoCodigo } from '../sessao/publico.js';

const HORA = 3600000;
const VALE = 12 * HORA; // sem uso, a sessão vence sozinha; cada mudança renova
let V = null; // SDK com tempo real
let convidado = null; // segunda conexão, para o login anônimo não se misturar com a conta Google

const erro = (codigo) => Object.assign(new Error(codigo), { code: codigo });

/**
 * Quem está falando com a nuvem. Com conta Google aberta, é ela. Sem conta, o jogador entra como
 * convidado (login anônimo); o mestre precisa da conta (`google: true` lança 'sem-conta').
 */
export async function quem({ google = false, via = '' } = {}) {
  const [sdk, vivo] = await Promise.all([FB.iniciar(), V || import('../vendor/firebase-vivo.js')]);
  V = vivo;
  const { app, auth } = FB.conexao();
  await auth.authStateReady();
  if (auth.currentUser && via !== 'convidado') return { uid: auth.currentUser.uid, via: 'google', db: V.getFirestore(app) };
  if (google || via === 'google') throw erro('sem-conta');
  if (!convidado) {
    const outro = sdk.initializeApp(CONFIG_FIREBASE, 'convidado');
    convidado = { app: outro, auth: sdk.getAuth(outro) };
  }
  await convidado.auth.authStateReady();
  if (!convidado.auth.currentUser) await sdk.signInAnonymously(convidado.auth);
  return { uid: convidado.auth.currentUser.uid, via: 'convidado', db: V.getFirestore(convidado.app) };
}

/** O motivo do erro em português, para mostrar na tela. */
export function motivo(e) {
  const c = String(e?.code || '');
  if (c === 'permission-denied') return 'as regras novas do Firestore ainda não foram publicadas no Firebase';
  if (/admin-restricted-operation|operation-not-allowed/.test(c)) return 'o login anônimo ainda não está ligado no Firebase. Entre com sua conta Google nos Ajustes e tente de novo';
  if (c === 'unavailable' || /network/.test(c) || !navigator.onLine || /fetch|import/i.test(e?.message)) return 'sem internet';
  return e?.message || c;
}

const sala = (q, id, ...resto) => V.doc(q.db, 'salas', id, ...resto);
const porta = (q, codigo) => V.doc(q.db, 'codigos', codigo);
const COLECOES = ['jogadores', 'estado', 'fichas', 'rolagens', 'segredos', 'avisos', 'imagens', 'conteudo'];
const DA_PESSOA = ['jogadores', 'fichas', 'rolagens', 'segredos', 'avisos'];

async function apagarSala(q, id, codigo) {
  const listas = await Promise.all(COLECOES.map((c) => V.getDocs(V.collection(q.db, 'salas', id, c))));
  const refs = listas.flatMap((l) => l.docs.map((d) => d.ref));
  while (refs.length > 400) {
    const parte = V.writeBatch(q.db);
    refs.splice(0, 400).forEach((r) => parte.delete(r));
    await parte.commit();
  }
  const lote = V.writeBatch(q.db);
  refs.forEach((r) => lote.delete(r));
  lote.delete(sala(q, id));
  await lote.commit();
  // O código pode já ser de outro mestre, se esta sessão venceu: aí ele fica como está.
  if (codigo) await V.deleteDoc(porta(q, codigo)).catch(() => {});
}

/** Sala com 24 caracteres aleatórios: quem não passou pelo código não chega nela. */
const novaSala = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join('');

async function codigoLivre(q) {
  for (let i = 0; i < 6; i++) {
    const c = novoCodigo();
    try {
      const d = await V.getDoc(porta(q, c));
      if (!d.exists() || d.data().expira <= Date.now()) return c;
    } catch (e) {
      // Código vencido de outro mestre: a leitura é negada, mas dá para usar.
      if (e.code !== 'permission-denied') throw e;
      if (i === 5) return c;
    }
  }
  throw erro('sem-codigo');
}

/** Apaga todas as salas desta conta (ao apagar a conta). */
export async function apagarMinhasSalas() {
  const q = await quem({ google: true });
  const r = await V.getDocs(V.query(V.collection(q.db, 'salas'), V.where('dono', '==', q.uid)));
  for (const d of r.docs) await apagarSala(q, d.id, d.data().codigo);
}

export const mestre = {
  /** Abre a sessão da campanha (ou volta à que já está aberta) e apaga as antigas. */
  async abrir(q, { campanha, nome }) {
    const r = await V.getDocs(V.query(V.collection(q.db, 'salas'), V.where('dono', '==', q.uid)));
    let atual = null;
    for (const d of r.docs) {
      const s = d.data();
      if (s.tipo !== 'sessao') continue;
      if (!atual && s.campanha === campanha && s.expira > Date.now()) atual = { sala: d.id, codigo: s.codigo, expira: s.expira, entrada: s.entrada };
      else await apagarSala(q, d.id, s.codigo);
    }
    if (atual) return atual;
    const id = novaSala();
    const codigo = await codigoLivre(q);
    const em = Date.now();
    const expira = em + VALE;
    const lote = V.writeBatch(q.db);
    lote.set(sala(q, id), { dono: q.uid, tipo: 'sessao', nome, codigo, campanha, entrada: true, removidos: [], expira, em });
    lote.set(porta(q, codigo), { sala: id, dono: q.uid, nome, expira });
    await lote.commit();
    return { sala: id, codigo, expira, entrada: true };
  },
  /** Publica o que os jogadores veem. Devolve a validade nova quando renova a sessão. */
  async publicar(q, s, dados) {
    const em = Date.now();
    const lote = V.writeBatch(q.db);
    lote.set(sala(q, s.sala, 'estado', 'mesa'), { dono: q.uid, dados, em });
    let { expira } = s;
    if (expira - em < VALE - HORA) {
      expira = em + VALE;
      lote.update(sala(q, s.sala), { expira });
      lote.update(porta(q, s.codigo), { expira });
    }
    await lote.commit();
    return expira;
  },
  /** O mapa (texto, vazio = sem mapa) e, junto, a imagem: um texto troca, '' apaga e undefined deixa a que está. */
  async publicarMapa(q, s, dados, imagem) {
    const em = Date.now();
    const lote = V.writeBatch(q.db);
    lote.set(sala(q, s.sala, 'estado', 'mapa'), { dono: q.uid, dados, em });
    if (imagem) lote.set(sala(q, s.sala, 'imagens', 'mapa'), { nome: 'mapa', dados: imagem, para: ['todos'], em });
    else if (imagem === '') lote.delete(sala(q, s.sala, 'imagens', 'mapa'));
    await lote.commit();
  },
  entrada: (q, s, aberta) => V.updateDoc(sala(q, s.sala), { entrada: aberta }),
  /** Tira o jogador, e ele não consegue voltar. */
  async remover(q, s, uid) {
    const lote = V.writeBatch(q.db);
    DA_PESSOA.forEach((c) => lote.delete(sala(q, s.sala, c, uid)));
    lote.update(sala(q, s.sala), { removidos: V.arrayUnion(uid) });
    await lote.commit();
  },
  encerrar: (q, s) => apagarSala(q, s.sala, s.codigo),
  /** aoMudar([{conta, resumo (texto), em}]) a cada mudança. Devolve a função que para de ouvir. */
  ouvir(q, s, aoMudar, aoErro) {
    return V.onSnapshot(V.collection(q.db, 'salas', s.sala, 'jogadores'), (r) => {
      aoMudar(r.docs.map((d) => ({ conta: d.id, resumo: String(d.data().resumo || ''), em: Number(d.data().em) || 0 })));
    }, aoErro);
  },
};

export const jogador = {
  /** A sala do código, ou null se ele não existe ou venceu. */
  async achar(q, codigo) {
    try {
      const d = await V.getDoc(porta(q, codigo));
      return d.exists() && d.data().expira > Date.now() ? { sala: String(d.data().sala), nome: String(d.data().nome || '') } : null;
    } catch (e) {
      if (e.code === 'permission-denied') return null;
      throw e;
    }
  },
  gravar: (q, id, { nome, resumo }) => V.setDoc(sala(q, id, 'jogadores', q.uid), { nome: nome.slice(0, 100), resumo, em: Date.now() }),
  async sair(q, id) {
    const lote = V.writeBatch(q.db);
    DA_PESSOA.filter((c) => c !== 'avisos').forEach((c) => lote.delete(sala(q, id, c, q.uid)));
    await lote.commit();
  },
  /** Texto da imagem que o mestre mostra, ou '' se ela já saiu. */
  async imagem(q, id, nome) {
    try {
      const d = await V.getDoc(sala(q, id, 'imagens', nome));
      return d.exists() ? String(d.data().dados || '') : '';
    } catch (e) {
      if (e.code === 'permission-denied') return '';
      throw e;
    }
  },
  /** aoEstado(texto, em) a cada mudança da mesa; aoMapa(texto) a cada mudança do mapa; aoSair() quando o mestre encerra ou tira a pessoa. */
  ouvir(q, id, { aoEstado, aoMapa, aoSair, aoErro }) {
    let saiu = false;
    const sair = () => { if (!saiu) { saiu = true; parar.forEach((f) => f()); aoSair(); } };
    // Resposta só do cache não prova que o documento sumiu: espera a do servidor.
    const falhou = (e) => (e.code === 'permission-denied' ? sair() : aoErro(e));
    const parar = [
      V.onSnapshot(sala(q, id, 'jogadores', q.uid), { includeMetadataChanges: true }, (d) => { if (!d.exists() && !d.metadata.fromCache) sair(); }, falhou),
      V.onSnapshot(sala(q, id, 'estado', 'mesa'), (d) => { if (d.exists()) aoEstado(String(d.data().dados || ''), Number(d.data().em) || 0); }, falhou),
      V.onSnapshot(sala(q, id, 'estado', 'mapa'), (d) => { if (d.exists()) aoMapa(String(d.data().dados || '')); }, falhou),
    ];
    return () => parar.forEach((f) => f());
  },
};
