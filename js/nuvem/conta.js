// Conta Google opcional: entrar, sair, apagar tudo e manter fichas e campanhas sincronizadas.
// Sem entrar, nada aqui roda e o app funciona como sempre (inclusive sem internet).
import { nuvemConfigurada } from './config.js';
import * as FB from './firebase.js';
import { sincronizar } from './sincronia.js';
import {
  idsPersonagens, lerTextoPersonagem, gravarTextoPersonagem, apagarPersonagemLocal, adicionarPersonagem, gravarPendente,
} from '../armazenamento.js';
import { ID_ACERVO, textoAcervo, receberAcervo, mesclarAcervo } from '../proprio/acervo.js';
import { ErroApp, falha, ehDesistencia, naoBaixou } from '../nucleo/erros.js';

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
// O conteúdo próprio (js/proprio/acervo.js) sincroniza junto das fichas, com o id reservado ID_ACERVO.
const doAcervo = (id) => id === ID_ACERVO;
const metaFichas = metaCom(P_META);
export const local = {
  ids: () => [...idsPersonagens(), ...(textoAcervo() ? [ID_ACERVO] : [])],
  ler(id) {
    if (doAcervo(id)) return textoAcervo();
    gravarPendente(); // uma edição esperando o atraso também conta
    return lerTextoPersonagem(id);
  },
  gravar(id, texto) {
    if (!doAcervo(id)) return gravarTextoPersonagem(id, texto);
    const erro = receberAcervo(texto);
    if (erro) throw new ErroApp(erro);
  },
  apagar: (id) => { if (!doAcervo(id)) apagarPersonagemLocal(id); }, // excluir um conteúdo vai dentro do acervo; ele inteiro nunca some
  /** Os dois lados mudaram: o acervo junta tudo em vez de virar cópia. As fichas devolvem null. */
  mesclar: (id, texto) => (doAcervo(id) ? mesclarAcervo(texto) : null),
  ...metaFichas,
  // Acervo vazio aqui é aparelho novo (ou dados limpos), nunca um pedido para excluir o da nuvem.
  meta: (id) => (doAcervo(id) && !textoAcervo() ? null : metaFichas.meta(id)),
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
const OFFLINE = { estado: 'offline', msg: 'Sem internet. Sincroniza quando voltar.' };
const pendentes = new Map(); // tipo → {ids, timer}

/** Nome da ficha que falhou, para a mensagem dizer qual é. */
function nomeDaFicha(id) {
  if (doAcervo(id)) return '';
  try { return String(JSON.parse(lerTextoPersonagem(id)).nome || ''); } catch { return ''; }
}
const textoDaFalha = (e) => falha(`sincronizar${e.ficha ? ` “${e.ficha}”` : ''}`, e);
async function sincronizarPasta(p, somente) {
  const rel = await sincronizar({ local: p.local, remoto: p.remoto(FB), somente });
  try {
    await p.depois?.(rel, FB); // o que chegou vale mesmo que outro item tenha falhado
  } finally {
    if (rel.erros.length) {
      const [{ id, erro }] = rel.erros;
      if (p.tipo === 'fichas' && erro instanceof ErroApp) erro.ficha = nomeDaFicha(id);
      throw erro;
    }
  }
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
      let falhaDasFichas = null;
      for (const p of pastas) {
        if (somente && somente.tipo !== p.tipo) continue;
        try {
          const rel = await sincronizarPasta(p, somente?.ids || null);
          if (p.tipo === 'fichas') fichas = rel;
          delete conta.erros[p.tipo];
        } catch (e) {
          if (naoBaixou(e)) throw e;
          if (p.tipo === 'fichas') falhaDasFichas = e;
          else conta.erros[p.tipo] = e;
        }
      }
      if (falhaDasFichas) throw falhaDasFichas;
      const ultima = Date.now();
      localStorage.setItem(K_ULTIMA, String(ultima));
      mudou({ estado: 'ok', ultima, msg: '' });
      return fichas;
    } catch (e) {
      mudou(naoBaixou(e) ? OFFLINE : { estado: 'erro', msg: textoDaFalha(e) });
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
export function agendar(tipo, id, espera) {
  if (!FB.usuarioAtual()) return;
  const p = pastas.find((x) => x.tipo === tipo);
  const x = pendentes.get(tipo) || { ids: new Set(), desde: Date.now() };
  x.ids.add(id);
  clearTimeout(x.timer);
  x.timer = setTimeout(() => enviarPendentes(tipo), Math.min(espera ?? p.espera, Math.max(0, x.desde + 60000 - Date.now())));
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
    window.dispatchEvent(new CustomEvent('conta-trocada'));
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
    localStorage.removeItem(K_ATIVA);
    mudou({ estado: 'saiu', msg: ehDesistencia(e) ? '' : falha('entrar', e) });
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
    mudou(ehDesistencia(e) ? { estado: 'ok' } : { estado: 'erro', msg: falha('apagar', e) });
    return false;
  }
}

/** Chamado na abertura do app: só carrega o SDK se a pessoa já tinha entrado antes. */
export async function iniciarConta(confirmarTroca) {
  if (lerTextoPersonagem(ID_ACERVO) !== null) apagarPersonagemLocal(ID_ACERVO); // uma versão antiga do app o baixou como se fosse ficha
  window.addEventListener('ficha-gravada', (ev) => agendar('fichas', ev.detail));
  // Sem internet na abertura, o SDK não carregou: tenta de novo quando ela voltar.
  const retomar = () => { if (!FB.usuarioAtual() && conta.estado === 'offline') ligar(confirmarTroca); else sincronizarSeAntigo(); };
  window.addEventListener('online', () => { ultimaCompleta = 0; retomar(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') retomar(); else [...pendentes.keys()].forEach(enviarPendentes);
  });
  await ligar(confirmarTroca);
}

let ligando = false;
/** Carrega o SDK e acompanha o login. */
async function ligar(confirmarTroca) {
  if (ligando || !nuvemConfigurada() || !contaAtiva()) return;
  ligando = true;
  try {
    await FB.iniciar();
    if (conta.estado === 'offline') mudou({ estado: 'saiu', msg: '' }); // o login guardado volta logo abaixo
    let voltou = null;
    try { voltou = await FB.resultadoRedirecionamento(); } catch (e) { mudou({ msg: falha('entrar', e) }); }
    FB.aoMudarUsuario((u) => {
      if (!u) { if (conta.estado !== 'saiu') mudou({ estado: 'saiu', email: '', nome: '' }); return; }
      if (conta.estado === 'saiu' || voltou) aceitarUsuario(u, confirmarTroca).catch(() => {});
    });
  } catch (e) {
    mudou(naoBaixou(e) ? OFFLINE : { estado: 'erro', msg: textoDaFalha(e) });
  } finally { ligando = false; }
}
