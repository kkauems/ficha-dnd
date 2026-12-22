// Campanha ligada às fichas dos jogadores: uma sala permanente no Firestore. Cada jogador grava a própria
// ficha e o mestre lê. Sem tempo real: quem liga é quem abre a tela, e o SDK é o leve, da conta Google.
import * as FB from './firebase.js';
import { identidade } from './identidade.js';
import { DE_CAMPANHA, apagarCodigo, apagarDaPessoa, apagarSala, codigoLivre, gravar, novaSala, porta, sairDaSala, sala } from './salas.js';

const SEMPRE = 4102444800000; // a sala da campanha não vence (ano 2100)
const VALE = 23 * 3600000; // o código de 4 letras, sim: as regras aceitam no máximo 24 horas

export async function quem(op) {
  const [eu, f] = [await identidade(op), await FB.iniciar()];
  return { ...eu, f, db: f.getFirestore(eu.app) };
}

export const mestre = {
  async convidar(q, { campanha, nome }) {
    const id = DE_CAMPANHA + novaSala();
    const codigo = await codigoLivre(q);
    const em = Date.now();
    await gravar(q, (lote) => {
      lote.set(sala(q, id), { dono: q.uid, tipo: 'campanha', nome, codigo, campanha, entrada: true, removidos: [], expira: SEMPRE, em });
      lote.set(porta(q, codigo), { sala: id, dono: q.uid, nome, expira: em + VALE });
    });
    return { sala: id, codigo, vence: em + VALE };
  },
  async novoCodigo(q, { sala: id, codigo: velho }, nome) {
    const codigo = await codigoLivre(q);
    const vence = Date.now() + VALE;
    await gravar(q, (lote) => {
      lote.update(sala(q, id), { codigo, nome });
      lote.set(porta(q, codigo), { sala: id, dono: q.uid, nome, expira: vence });
    });
    await apagarCodigo(q, velho);
    return { codigo, vence };
  },
  /** Quem mandou a ficha: [{conta, resumo (texto), em}]. */
  async listar(q, id) {
    const r = await q.f.getDocs(q.f.collection(q.db, 'salas', id, 'jogadores'));
    return r.docs.map((d) => ({ conta: d.id, resumo: String(d.data().resumo || ''), em: Number(d.data().em) || 0 }));
  },
  /** A ficha inteira (texto) de uma pessoa, ou null. */
  async ficha(q, id, uid) {
    const d = await q.f.getDoc(sala(q, id, 'fichas', uid));
    return d.exists() ? { dados: String(d.data().dados || ''), nome: String(d.data().nome || ''), em: Number(d.data().em) || 0 } : null;
  },
  entrada: (q, id, aberta) => gravar(q, (lote) => lote.update(sala(q, id), { entrada: aberta })),
  async remover(q, id, uid) {
    const d = await q.f.getDoc(sala(q, id));
    const removidos = [...new Set([...(d.data()?.removidos || []), uid])].slice(-200);
    await gravar(q, (lote) => { apagarDaPessoa(q, lote, id, uid); lote.update(sala(q, id), { removidos }); });
  },
  apagar: (q, id, codigo) => apagarSala(q, id, codigo),
  /** Avisa os jogadores da campanha que há uma sessão aberta ({codigo, expira}), ou que acabou (null). */
  anunciar: (q, id, sessao) => gravar(q, (lote) => lote.set(sala(q, id, 'estado', 'mesa'), { dono: q.uid, dados: JSON.stringify({ sessao }), em: Date.now() })),
};

const indice = (q, id) => q.f.doc(q.db, 'users', q.uid, 'mesas', id);

export const jogador = {
  /** Grava o resumo e a ficha. Com conta Google, também o índice, para os outros aparelhos da pessoa. */
  enviar: (q, id, { campanha, ficha, nome, resumo, dados }) => gravar(q, (lote) => {
    const em = Date.now();
    const curto = nome.slice(0, 100);
    lote.set(sala(q, id, 'jogadores', q.uid), { nome: curto, resumo, em });
    lote.set(sala(q, id, 'fichas', q.uid), { nome: curto, dados: FB.caber(dados), em });
    if (q.via === 'google') lote.set(indice(q, id), { ficha, nome: campanha.slice(0, 100), em });
  }),
  sair: (q, id) => gravar(q, (lote) => { sairDaSala(q, lote, id); if (q.via === 'google') lote.delete(indice(q, id)); }),
  /** A sessão aberta da campanha: {codigo, expira} ou null. */
  async sessao(q, id) {
    const d = await q.f.getDoc(sala(q, id, 'estado', 'mesa'));
    try {
      const { sessao } = JSON.parse(d.data()?.dados || '{}');
      return sessao?.expira > Date.now() ? { codigo: String(sessao.codigo), expira: sessao.expira } : null;
    } catch { return null; }
  },
  /** As campanhas em que esta conta Google entrou: [{sala, ficha, nome}]. */
  async minhas(q) {
    const r = await q.f.getDocs(q.f.collection(q.db, 'users', q.uid, 'mesas'));
    return r.docs.map((d) => ({ sala: d.id, ficha: String(d.data().ficha || ''), nome: String(d.data().nome || '') }));
  },
};

/** Ao apagar a conta: tira as fichas desta pessoa de todas as campanhas. */
export async function sairDeTodas() {
  const q = await quem({ google: true });
  for (const m of await jogador.minhas(q)) {
    // Campanha que o mestre já apagou: sobra só o índice.
    await jogador.sair(q, m.sala).catch(() => gravar(q, (lote) => lote.delete(indice(q, m.sala))));
  }
}
