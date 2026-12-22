// Conta Google opcional: entrar, sair, apagar tudo e manter fichas e campanhas sincronizadas.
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
export const conta = { estado: 'saiu', email: '', nome: '', ultima: Number(localStorage.getItem(K_ULTIMA)) || 0, msg: '', erros: {} };
const ouvintes = [];
export const aoMudarConta = (fn) => ouvintes.push(fn);
const mudou = (parcial) => { Object.assign(conta, parcial); ouvintes.forEach((fn) => fn(conta)); };

export const contaDisponivel = nuvemConfigurada;
export const contaAtiva = () => localStorage.getItem(K_ATIVA) === '1';

// ---- o que se sincroniza ----
/** Onde fica guardado, neste aparelho, em que versão da nuvem cada item está: {meta, definirMeta, metaIds}. */
export function metaCom(prefixo) {
  return {
    meta(id) { try { return JSON.parse(localStorage.getItem(prefixo + id)) || null; } catch { return null; } },
    definirMeta: (id, m) => (m ? localStorage.setItem(prefixo + id, JSON.stringify(m)) : localStorage.removeItem(prefixo + id)),
    metaIds: () => Object.keys(localStorage).filter((k) => k.startsWith(prefixo)).map((k) => k.slice(prefixo.length)),
  };
}
export const local = {
  ids: idsPersonagens,
  ler: lerTextoPersonagem,
  gravar: gravarTextoPersonagem,
  apagar: apagarPersonagemLocal,
  ...metaCom(P_META),
  copiar(texto) {
    const f = JSON.parse(texto);
    f.nome = `${f.nome || 'Sem nome'} (cópia da nuvem)`;
    return adicionarPersonagem(f).id;
  },
};

const quandoBaixar = [];
/** A tela registra o que fazer quando fichas chegam da nuvem (ex.: reabrir a ficha aberta). */
export const aoReceber = (fn) => quandoBaixar.push(fn);

/**
 * Pastas da conta que andam juntas: {tipo, local, remoto(FB), espera, depois(rel, FB)}. As fichas mandam no estado
 * da conta; o erro das outras fica em `conta.erros[tipo]`, para um problema nelas não parar as fichas.
 */
const pastas = [{
  tipo: 'fichas', local, remoto: (fb) => fb.remoto, espera: 5000,
  depois(rel) { if (rel.baixadas.length || rel.apagadas.length || rel.conflitos.length) quandoBaixar.forEach((fn) => fn(rel)); },
}];
export const registrarPasta = (p) => { pastas.push(p); };

const limparMeta = () => pastas.forEach((p) => p.local.metaIds().forEach((id) => p.local.definirMeta(id, null)));

// ---- sincronização ----
let rodando = null;
const pendentes = new Map(); // tipo → {ids, timer}

const semRede = (e) => !navigator.onLine || /network|offline|unavailable|Failed to fetch/i.test(`${e.code} ${e.message}`);
async function sincronizarPasta(p, somente) {
  const rel = await sincronizar({ local: p.local, remoto: p.remoto(FB), somente });
  if (rel.erros.length) throw rel.erros[0].erro;
  await p.depois?.(rel, FB);
  return rel;
}

/** Sincroniza tudo, ou só `somente` = {tipo, ids}. Devolve o resultado das fichas, ou null se não deu. */
export async function sincronizarAgora({ somente = null } = {}) {
  if (!FB.usuarioAtual()) return null;
  if (rodando) { await rodando.catch(() => {}); }
  mudou({ estado: 'sincronizando', msg: '' });
  rodando = (async () => {
    try {
      let fichas = null;
      for (const p of pastas) {
        if (somente && somente.tipo !== p.tipo) continue;
        try {
          const rel = await sincronizarPasta(p, somente?.ids || null);
          if (p.tipo === 'fichas') fichas = rel;
          delete conta.erros[p.tipo];
        } catch (e) {
          if (p.tipo === 'fichas' || semRede(e)) throw e;
          conta.erros[p.tipo] = e;
        }
      }
      const ultima = Date.now();
      localStorage.setItem(K_ULTIMA, String(ultima));
      mudou({ estado: 'ok', ultima, msg: '' });
      return fichas;
    } catch (e) {
      mudou(semRede(e) ? { estado: 'offline', msg: 'Sem internet. Sincroniza quando voltar.' } : { estado: 'erro', msg: `${e.code || ''} ${e.message || e}`.trim() });
      return null;
    } finally {
      rodando = null;
    }
  })();
  return rodando;
}

function enviarPendentes(tipo) {
  const x = pendentes.get(tipo);
  if (!x) return;
  clearTimeout(x.timer);
  pendentes.delete(tipo);
  sincronizarAgora({ somente: { tipo, ids: [...x.ids] } });
}
/** Um item mudou neste aparelho: vai para a nuvem quando a pessoa parar de mexer, ou em até um minuto. */
export function agendar(tipo, id) {
  if (!FB.usuarioAtual()) return;
  const p = pastas.find((x) => x.tipo === tipo);
  const x = pendentes.get(tipo) || { ids: new Set(), desde: Date.now() };
  x.ids.add(id);
  clearTimeout(x.timer);
  x.timer = setTimeout(() => enviarPendentes(tipo), Math.min(p.espera, Math.max(0, x.desde + 60000 - Date.now())));
  pendentes.set(tipo, x);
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
  pendentes.forEach((x) => clearTimeout(x.timer));
  pendentes.clear();
  try { await FB.sair(); } catch { /* já saiu */ }
  localStorage.removeItem(K_ATIVA);
  mudou({ estado: 'saiu', email: '', nome: '', msg: '' });
}

/** Apaga tudo da nuvem e a conta de login. O que está neste aparelho fica. */
export async function apagarTudo() {
  mudou({ estado: 'sincronizando', msg: '' });
  try {
    await FB.reautenticar();
    await FB.apagarContaEDados();
    limparMeta();
    localStorage.removeItem(K_UID);
    localStorage.removeItem(K_ATIVA);
    localStorage.removeItem(K_ULTIMA);
    window.dispatchEvent(new CustomEvent('conta-apagada'));
    mudou({ estado: 'saiu', email: '', nome: '', ultima: 0, msg: '' });
    return true;
  } catch (e) {
    mudou({ estado: 'erro', msg: `Não consegui apagar (${e.code || e.message}).` });
    return false;
  }
}

/** Chamado na abertura do app: só carrega o SDK se a pessoa já tinha entrado antes. */
export async function iniciarConta(confirmarTroca) {
  window.addEventListener('ficha-gravada', (ev) => agendar('fichas', ev.detail));
  window.addEventListener('online', () => { ultimaCompleta = 0; sincronizarSeAntigo(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sincronizarSeAntigo(); else [...pendentes.keys()].forEach(enviarPendentes);
  });
  if (!nuvemConfigurada() || !contaAtiva()) return;
  try {
    await FB.iniciar();
    let voltou = null;
    try { voltou = await FB.resultadoRedirecionamento(); } catch (e) { mudou({ msg: `Não consegui entrar (${e.code || e.message}).` }); }
    FB.aoMudarUsuario((u) => {
      if (!u) { if (conta.estado !== 'saiu') mudou({ estado: 'saiu', email: '', nome: '' }); return; }
      if (conta.estado === 'saiu' || voltou) aceitarUsuario(u, confirmarTroca).catch(() => {});
    });
  } catch (e) {
    mudou({ estado: 'offline', msg: 'Sem internet. Sincroniza quando voltar.' });
  }
}
