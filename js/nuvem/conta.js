// Conta Google opcional: entrar, sair, apagar tudo e manter as fichas sincronizadas.
// Sem entrar, nada aqui roda e o app funciona como sempre (inclusive sem internet).
import { nuvemConfigurada } from './config.js';
import * as FB from './firebase.js';
import { sincronizar } from './sincronia.js';
import {
  idsPersonagens, lerTextoPersonagem, gravarTextoPersonagem, apagarPersonagemLocal, adicionarPersonagem,
} from '../armazenamento.js';

const K_ATIVA = 'ficha-dnd:nuvem:ativa'; // "1" se o jogador entrou nesta conta neste aparelho
const K_UID = 'ficha-dnd:nuvem:uid'; // dono das fichas deste aparelho (para não misturar contas)
const K_ULTIMA = 'ficha-dnd:nuvem:ultima';
const P_META = 'ficha-dnd:sync:';

/** estado: saiu | entrando | ok | sincronizando | offline | erro */
export const conta = { estado: 'saiu', email: '', nome: '', ultima: Number(localStorage.getItem(K_ULTIMA)) || 0, msg: '' };
const ouvintes = [];
export const aoMudarConta = (fn) => ouvintes.push(fn);
const mudou = (parcial) => { Object.assign(conta, parcial); ouvintes.forEach((fn) => fn(conta)); };

export const contaDisponivel = nuvemConfigurada;
export const contaAtiva = () => localStorage.getItem(K_ATIVA) === '1';

// ---- adaptador do armazenamento deste aparelho ----
function lerMeta(id) {
  try { return JSON.parse(localStorage.getItem(P_META + id)) || null; } catch { return null; }
}
export const local = {
  ids: idsPersonagens,
  ler: lerTextoPersonagem,
  gravar: gravarTextoPersonagem,
  apagar: apagarPersonagemLocal,
  meta: lerMeta,
  definirMeta: (id, m) => (m ? localStorage.setItem(P_META + id, JSON.stringify(m)) : localStorage.removeItem(P_META + id)),
  metaIds: () => Object.keys(localStorage).filter((k) => k.startsWith(P_META)).map((k) => k.slice(P_META.length)),
  copiar(texto) {
    const f = JSON.parse(texto);
    f.nome = `${f.nome || 'Sem nome'} (cópia da nuvem)`;
    return adicionarPersonagem(f).id;
  },
};

function limparMeta() {
  local.metaIds().forEach((id) => local.definirMeta(id, null));
}

// ---- sincronização ----
let rodando = null;
let pendentes = new Set();
let timer = null;
const quandoBaixar = [];
/** A tela registra o que fazer quando fichas chegam da nuvem (ex.: reabrir a ficha aberta). */
export const aoReceber = (fn) => quandoBaixar.push(fn);

export async function sincronizarAgora({ somente = null } = {}) {
  if (!FB.usuarioAtual()) return null;
  if (rodando) { await rodando.catch(() => {}); }
  mudou({ estado: 'sincronizando', msg: '' });
  rodando = (async () => {
    try {
      const rel = await sincronizar({ local, remoto: FB.remoto, somente });
      if (rel.erros.length) throw rel.erros[0].erro;
      const ultima = Date.now();
      localStorage.setItem(K_ULTIMA, String(ultima));
      mudou({ estado: 'ok', ultima, msg: '' });
      const novas = [...rel.baixadas, ...rel.apagadas];
      if (novas.length || rel.conflitos.length) quandoBaixar.forEach((fn) => fn(rel));
      return rel;
    } catch (e) {
      const semRede = !navigator.onLine || /network|offline|unavailable|Failed to fetch/i.test(`${e.code} ${e.message}`);
      mudou(semRede ? { estado: 'offline', msg: 'Sem internet. Sincroniza quando voltar.' } : { estado: 'erro', msg: `${e.code || ''} ${e.message || e}`.trim() });
      return null;
    } finally {
      rodando = null;
    }
  })();
  return rodando;
}

function agendar(id) {
  if (!FB.usuarioAtual()) return;
  pendentes.add(id);
  clearTimeout(timer);
  timer = setTimeout(() => {
    const ids = [...pendentes];
    pendentes = new Set();
    sincronizarAgora({ somente: ids });
  }, 5000);
}

let ultimaCompleta = 0;
function sincronizarSeAntigo() {
  if (FB.usuarioAtual() && Date.now() - ultimaCompleta > 60000) { ultimaCompleta = Date.now(); sincronizarAgora(); }
}

// ---- entrar, sair, apagar ----
async function aceitarUsuario(u, confirmarTroca) {
  const dono = localStorage.getItem(K_UID);
  if (dono && dono !== u.uid) {
    if (!(await confirmarTroca())) { await FB.sair(); return false; }
    limparMeta(); // fichas deste aparelho passam a valer para a conta nova
  }
  localStorage.setItem(K_UID, u.uid);
  localStorage.setItem(K_ATIVA, '1');
  mudou({ estado: 'ok', email: u.email || '', nome: u.displayName || '' });
  ultimaCompleta = Date.now();
  await sincronizarAgora();
  return true;
}

export async function entrar(confirmarTroca) {
  mudou({ estado: 'entrando', msg: '' });
  localStorage.setItem(K_ATIVA, '1'); // se o login for por redirecionamento, o app volta sabendo que deve concluir
  try {
    const u = await FB.entrarComGoogle();
    if (u) await aceitarUsuario(u, confirmarTroca);
  } catch (e) {
    const cancelou = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code);
    localStorage.removeItem(K_ATIVA);
    mudou({ estado: 'saiu', msg: cancelou ? '' : `Não consegui entrar (${e.code || e.message}).` });
  }
}

export async function sair() {
  clearTimeout(timer);
  try { await FB.sair(); } catch { /* já saiu */ }
  localStorage.removeItem(K_ATIVA);
  mudou({ estado: 'saiu', email: '', nome: '', msg: '' });
}

/** Apaga as fichas da nuvem e a conta de login. As fichas deste aparelho ficam. */
export async function apagarTudo() {
  mudou({ estado: 'sincronizando', msg: '' });
  try {
    await FB.reautenticar();
    await FB.apagarContaEDados();
    limparMeta();
    localStorage.removeItem(K_UID);
    localStorage.removeItem(K_ATIVA);
    localStorage.removeItem(K_ULTIMA);
    mudou({ estado: 'saiu', email: '', nome: '', ultima: 0, msg: '' });
    return true;
  } catch (e) {
    const recente = e.code === 'auth/requires-recent-login';
    mudou({ estado: 'erro', msg: recente ? 'Por segurança, saia, entre de novo e apague logo em seguida.' : `Não consegui apagar (${e.code || e.message}).` });
    return false;
  }
}

/** Chamado na abertura do app: só carrega o SDK se a pessoa já tinha entrado antes. */
export async function iniciarConta(confirmarTroca) {
  window.addEventListener('ficha-gravada', (ev) => agendar(ev.detail));
  window.addEventListener('online', () => { ultimaCompleta = 0; sincronizarSeAntigo(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sincronizarSeAntigo(); });
  if (!nuvemConfigurada() || !contaAtiva()) return;
  try {
    await FB.iniciar();
    let voltou = null;
    try {
      voltou = await FB.concluirRetorno() || await FB.resultadoRedirecionamento();
    } catch (e) {
      localStorage.removeItem(K_ATIVA);
      mudou({ estado: 'saiu', msg: `Não consegui entrar (${e.code || e.message}).` });
      return;
    }
    FB.aoMudarUsuario((u) => {
      if (!u) { if (conta.estado !== 'saiu') mudou({ estado: 'saiu', email: '', nome: '' }); return; }
      if (conta.estado === 'saiu' || voltou) aceitarUsuario(u, confirmarTroca).catch(() => {});
    });
  } catch (e) {
    mudou({ estado: 'offline', msg: 'Sem internet. Sincroniza quando voltar.' });
  }
}
