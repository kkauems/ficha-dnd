// Salas do Firestore: o que a sessão ao vivo (tempo-real.js) e a campanha (campanha.js) têm em comum.
// q = { uid, via, db, f }: quem está falando, o banco e o SDK (com ou sem tempo real). Regras em firestore.rules.
import { novoCodigo } from '../sessao/publico.js';

const COLECOES = ['jogadores', 'estado', 'fichas', 'rolagens', 'segredos', 'avisos', 'imagens', 'conteudo'];
const DA_PESSOA = ['jogadores', 'fichas', 'rolagens', 'segredos', 'avisos'];

export const sala = (q, id, ...resto) => q.f.doc(q.db, 'salas', id, ...resto);
export const porta = (q, codigo) => q.f.doc(q.db, 'codigos', codigo);
/** Grava tudo de uma vez: `fn(lote)` põe as gravações. */
export async function gravar(q, fn) {
  const lote = q.f.writeBatch(q.db);
  fn(lote);
  await lote.commit();
}

export async function apagarSala(q, id, codigo) {
  const listas = await Promise.all(COLECOES.map((c) => q.f.getDocs(q.f.collection(q.db, 'salas', id, c))));
  const refs = listas.flatMap((l) => l.docs.map((d) => d.ref));
  while (refs.length > 400) {
    const parte = refs.splice(0, 400);
    await gravar(q, (lote) => parte.forEach((r) => lote.delete(r)));
  }
  await gravar(q, (lote) => { refs.forEach((r) => lote.delete(r)); lote.delete(sala(q, id)); });
  await apagarCodigo(q, codigo);
}
/** O código pode já ser de outro mestre, se este venceu: aí ele fica como está. */
export const apagarCodigo = (q, codigo) => (codigo ? gravar(q, (lote) => lote.delete(porta(q, codigo))).catch(() => {}) : null);

/** Nome de sala com 24 letras aleatórias: quem não passou pelo código ou pelo link não chega nela. */
export const novaSala = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => 'abcdefghijklmnopqrstuvwxyz234567'[b & 31]).join('');
/** Sala de campanha tem este começo: o jogador que digita o código sabe em qual das duas entrou. */
export const DE_CAMPANHA = 'campanha-';

export async function codigoLivre(q) {
  for (let i = 0; i < 6; i++) {
    const c = novoCodigo();
    try {
      const d = await q.f.getDoc(porta(q, c));
      if (!d.exists() || d.data().expira <= Date.now()) return c;
    } catch (e) {
      // Código vencido de outro mestre: a leitura é negada, mas dá para usar.
      if (e.code !== 'permission-denied') throw e;
      if (i === 5) return c;
    }
  }
  throw Object.assign(new Error('não achei um código livre'), { code: 'sem-codigo' });
}

/** A sala do código, ou null se ele não existe ou venceu. */
export async function achar(q, codigo) {
  try {
    const d = await q.f.getDoc(porta(q, codigo));
    return d.exists() && d.data().expira > Date.now() ? { sala: String(d.data().sala), nome: String(d.data().nome || '') } : null;
  } catch (e) {
    if (e.code === 'permission-denied') return null;
    throw e;
  }
}

/** O mestre tira alguém: some o que é da pessoa. `removidos` da sala impede a volta. */
export const apagarDaPessoa = (q, lote, id, uid) => DA_PESSOA.forEach((c) => lote.delete(sala(q, id, c, uid)));
/** A própria pessoa sai (os avisos são do mestre, e só ele apaga). */
export const sairDaSala = (q, lote, id) => DA_PESSOA.filter((c) => c !== 'avisos').forEach((c) => lote.delete(sala(q, id, c, q.uid)));
