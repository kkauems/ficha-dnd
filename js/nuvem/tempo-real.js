// Salas em tempo real no Firestore: a sessão do mestre e quem entrou nela. Só conversa com a nuvem;
// o que vai em cada documento é decidido em js/sessao/publico.js, e quem pode o quê, em firestore.rules.
// O SDK com tempo real (js/vendor/firebase-vivo.js) só é baixado quando alguém abre ou entra numa sessão.
import { identidade } from './identidade.js';
import { achar, apagarDaPessoa, apagarSala, codigoLivre, novaSala, porta, sairDaSala, sala } from './salas.js';

export { motivo } from './identidade.js';

const HORA = 3600000;
const VALE = 12 * HORA; // sem uso, a sessão vence sozinha; cada mudança renova
let V = null; // SDK com tempo real

/** Ver identidade(): com conta Google é ela; sem conta, convidado; o mestre passa `google: true`. */
export async function quem(op) {
  const [eu, vivo] = await Promise.all([identidade(op), V || import('../vendor/firebase-vivo.js')]);
  V = vivo;
  return { ...eu, f: V, db: V.getFirestore(eu.app) };
}

/** Apaga todas as salas desta conta (ao apagar a conta). */
export async function apagarMinhasSalas() {
  const q = await quem({ google: true });
  const r = await V.getDocs(V.query(V.collection(q.db, 'salas'), V.where('dono', '==', q.uid)));
  for (const d of r.docs) await apagarSala(q, d.id, d.data().codigo);
}

const rolou = (d) => ({ conta: d.id, nome: String(d.data().nome || ''), dados: String(d.data().dados || '') });
/** Ouve uma coleção de rolagens da sala: aoMudar([{conta, nome, dados (texto)}]). */
const ouvirRolagens = (q, id, colecao, aoMudar, aoErro) => V.onSnapshot(V.collection(q.db, 'salas', id, colecao), (r) => aoMudar(r.docs.map(rolou)), aoErro);
/** As últimas rolagens de quem fala. mesa: todos leem; segredos: só o mestre (e só jogador tem). Vem só o que mudou. */
export async function gravarRolagens(q, id, nome, { mesa, segredos }) {
  const lote = V.writeBatch(q.db);
  const doc = (dados) => ({ nome: nome.slice(0, 100), dados, em: Date.now() });
  if (mesa !== undefined) lote.set(sala(q, id, 'rolagens', q.uid), doc(mesa));
  if (segredos !== undefined) lote.set(sala(q, id, 'segredos', q.uid), doc(segredos));
  await lote.commit();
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
  /** Os pedidos a um jogador (texto de textoDosPedidos): só ele e o mestre leem. */
  avisar: (q, s, uid, dados) => V.setDoc(sala(q, s.sala, 'avisos', uid), { dados, em: Date.now() }),
  /** A imagem de uma carta ou pista (texto JPEG), só para as contas em `para`. */
  mostrarImagem: (q, s, id, { nome, dados, para }) => V.setDoc(sala(q, s.sala, 'imagens', id), { nome: nome.slice(0, 100), dados, para, em: Date.now() }),
  tirarImagem: (q, s, id) => V.deleteDoc(sala(q, s.sala, 'imagens', id)),
  entrada: (q, s, aberta) => V.updateDoc(sala(q, s.sala), { entrada: aberta }),
  /** Tira o jogador, e ele não consegue voltar. */
  async remover(q, s, uid) {
    const lote = V.writeBatch(q.db);
    apagarDaPessoa(q, lote, s.sala, uid);
    lote.update(sala(q, s.sala), { removidos: V.arrayUnion(uid) });
    await lote.commit();
  },
  encerrar: (q, s) => apagarSala(q, s.sala, s.codigo),
  /** aoGrupo([{conta, resumo (texto), em}]) e aoRolagens(lista, secretas) a cada mudança. Devolve a função que para de ouvir. */
  ouvir(q, s, { aoGrupo, aoRolagens, aoServidor, aoErro }) {
    const parar = [
      V.onSnapshot(sala(q, s.sala), { includeMetadataChanges: true }, (d) => aoServidor(!d.metadata.fromCache), aoErro),
      V.onSnapshot(V.collection(q.db, 'salas', s.sala, 'jogadores'), (r) => {
        if (r.empty && r.metadata.fromCache) return; // sem resposta do servidor não quer dizer que todos saíram
        aoGrupo(r.docs.map((d) => ({ conta: d.id, resumo: String(d.data().resumo || ''), em: Number(d.data().em) || 0 })));
      }, aoErro),
      ouvirRolagens(q, s.sala, 'rolagens', (l) => aoRolagens(l, false), aoErro),
      ouvirRolagens(q, s.sala, 'segredos', (l) => aoRolagens(l, true), aoErro),
    ];
    return () => parar.forEach((f) => f());
  },
};

export const jogador = {
  achar,
  gravar: (q, id, { nome, resumo }) => V.setDoc(sala(q, id, 'jogadores', q.uid), { nome: nome.slice(0, 100), resumo, em: Date.now() }),
  async sair(q, id) {
    const lote = V.writeBatch(q.db);
    sairDaSala(q, lote, id);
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
  /** aoEstado(texto, em) a cada mudança da mesa; aoMapa(texto) a cada mudança do mapa;
   *  aoRolagens(lista) a cada rolagem à vista da mesa; aoPedidos(texto) a cada pedido do mestre; aoSair() quando o mestre encerra ou tira a pessoa. */
  ouvir(q, id, { aoEstado, aoMapa, aoRolagens, aoPedidos, aoSair, aoServidor, aoErro }) {
    let saiu = false;
    const sair = () => { if (!saiu) { saiu = true; parar.forEach((f) => f()); aoSair(); } };
    // Resposta só do cache não prova que o documento sumiu: espera a do servidor.
    const falhou = (e) => (e.code === 'permission-denied' ? sair() : aoErro(e));
    const parar = [
      V.onSnapshot(sala(q, id, 'jogadores', q.uid), { includeMetadataChanges: true }, (d) => { aoServidor(!d.metadata.fromCache); if (!d.exists() && !d.metadata.fromCache) sair(); }, falhou),
      V.onSnapshot(sala(q, id, 'estado', 'mesa'), (d) => { if (d.exists()) aoEstado(String(d.data().dados || ''), Number(d.data().em) || 0); }, falhou),
      V.onSnapshot(sala(q, id, 'estado', 'mapa'), (d) => { if (d.exists()) aoMapa(String(d.data().dados || '')); }, falhou),
      ouvirRolagens(q, id, 'rolagens', aoRolagens, falhou),
      V.onSnapshot(sala(q, id, 'avisos', q.uid), (d) => aoPedidos(d.exists() ? String(d.data().dados || '') : ''), falhou),
    ];
    return () => parar.forEach((f) => f());
  },
};
