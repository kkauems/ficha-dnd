// Sessão ao vivo, lado do mestre: abre a sessão, publica o combate sem os segredos (js/sessao/publico.js)
// e recebe PV, CA e condições de quem entrou. O cartão da tela fica em js/mestre/cartao-sessao.js.
// O mestre só lê a ficha dos jogadores: aqui não existe caminho de volta para ela.
import { toast } from '../interface.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { contaAtiva } from '../nuvem/conta.js';
import { lerResumo, montarPublico } from '../sessao/publico.js';
import { comNevoa, mapaAparece } from '../sessao/mapa.js';
import { M } from './estado.js';
import { lerJSON, gravar, pjNovo, salvarCamp } from './dados.js';
import { ordenados } from './entradas.js';
import { notarQuedas } from './registro-texto.js';
import { abrirDiarioDeHoje, sessaoDeHoje } from './diario.js';
import { esquecerMapa, publicarMapa } from './ao-vivo-mapa.js';

const CHAVE = 'ficha-dnd:sessao-mestre';
const TR = () => import('../nuvem/tempo-real.js');

/**
 * fase: fechada | abrindo | aberta. sess (guardada no aparelho): { sala, codigo, expira, entrada, camp, nome,
 * opcoes, ligacoes: {conta: uid do cartão do Grupo}, vistos: [uids de inimigos que já passaram pelo combate] }
 */
export const AV = { fase: 'fechada', sess: null, participantes: [], msg: '', aberto: true };
let q = null;
let parar = null;
let ultimo = '';
let timer = null;

export const sessaoDaqui = () => (AV.sess && AV.sess.camp === M.camp?.id ? AV.sess : null);
const guardar = () => (AV.sess ? gravar(CHAVE, AV.sess) : localStorage.removeItem(CHAVE));

/** Redesenha o modo mestre sem tirar o foco de quem está digitando: nesse caso, espera sair do campo. */
let pendente = false;
export function redesenhar() {
  if (!M.camp || !M.ctx) return;
  const foco = document.activeElement;
  if (foco?.matches?.('#conteudo input, #conteudo textarea, #conteudo select')) { pendente = true; return; }
  pendente = false;
  M.ctx.render();
}
document.addEventListener('focusout', () => { if (pendente) setTimeout(redesenhar, 0); });

// ---------------- o que o mestre vê ----------------

export const contaDoCartao = (ref) => Object.entries(AV.sess?.ligacoes || {}).find(([, pj]) => pj === ref)?.[0] || '';
/** Dados ao vivo do cartão do Grupo: { pv, pvMax, temp, ca, cond, conc, exaustao, morto, em } ou null se ele não está na sessão. */
export function aoVivo(ref) {
  if (!sessaoDaqui() || !ref) return null;
  const conta = contaDoCartao(ref);
  const p = conta && AV.participantes.find((x) => x.conta === conta);
  return p ? { ...p.resumo, em: p.em } : null;
}

M.aoVivo = aoVivo; // os cartões da mesa do computador leem daqui

const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const DO_CARTAO = ['classe', 'ca', 'perc', 'intu', 'inv', 'cd'];

/** Liga quem entrou ao cartão de mesmo nome e mantém os números do cartão em dia. Devolve true se a campanha mudou. */
function ligarAoGrupo() {
  const { ligacoes } = AV.sess;
  let mudou = false;
  for (const p of AV.participantes) {
    if (!M.camp.pjs.some((x) => x.uid === ligacoes[p.conta])) {
      delete ligacoes[p.conta];
      const livre = M.camp.pjs.find((x) => p.resumo.nome.trim() && igual(x.nome, p.resumo.nome) && !contaDoCartao(x.uid));
      if (livre) ligacoes[p.conta] = livre.uid;
    }
    mudou = atualizarCartao(p) || mudou;
  }
  return mudou;
}
function atualizarCartao({ conta, resumo }) {
  const pj = M.camp.pjs.find((x) => x.uid === AV.sess.ligacoes[conta]);
  if (!pj) return false;
  const novo = { ...Object.fromEntries(DO_CARTAO.map((k) => [k, resumo[k]])), pvMax: String(resumo.pvMax) };
  if (Object.entries(novo).every(([k, v]) => pj[k] === v)) return false;
  Object.assign(pj, novo, { atualizado: new Date().toLocaleDateString('pt-BR') });
  return true;
}
/** Liga quem entrou a um cartão do Grupo, ou cria um cartão novo (`pjUid` = 'novo'). */
export function ligar(conta, pjUid) {
  const p = AV.participantes.find((x) => x.conta === conta);
  if (!p || !sessaoDaqui()) return;
  let uid = pjUid;
  if (uid === 'novo') {
    const pj = pjNovo({ nome: p.resumo.nome });
    M.camp.pjs.push(pj);
    uid = pj.uid;
  }
  for (const [c, pj] of Object.entries(AV.sess.ligacoes)) if (pj === uid) delete AV.sess.ligacoes[c];
  if (uid) AV.sess.ligacoes[conta] = uid; else delete AV.sess.ligacoes[conta];
  atualizarCartao(p);
  guardar();
  salvarCamp();
  redesenhar();
}

function receber(lista) {
  const antes = new Set(AV.participantes.map((p) => p.conta));
  const primeira = !AV.recebeu;
  AV.recebeu = true;
  AV.participantes = lista.map((p) => ({ conta: p.conta, em: p.em, resumo: lerResumo(p.resumo) }))
    .sort((a, b) => a.resumo.nome.localeCompare(b.resumo.nome, 'pt-BR'));
  const novos = AV.participantes.filter((p) => !antes.has(p.conta));
  if (!primeira && novos.length) toast(`${novos.map((p) => p.resumo.nome || 'Sem nome').join(', ')} ${novos.length === 1 ? 'entrou' : 'entraram'} na sessão`, 'info');
  if (sessaoDaqui()) {
    const ligou = ligarAoGrupo();
    if (notarQuedas() || ligou) salvarCamp();
    guardar();
  }
  agendar();
  redesenhar();
}

// ---------------- o que os jogadores recebem ----------------

/** Inimigo que entra no meio do combate começa escondido: dá tempo de o mestre decidir quando mostrar. */
function esconderRecemChegados() {
  const { combate } = M.camp;
  const novos = combate.lista.filter((x) => x.tipo === 'mon' && !AV.sess.vistos.includes(x.uid));
  AV.sess.vistos = combate.lista.filter((x) => x.tipo === 'mon').map((x) => x.uid);
  if (!novos.length) return;
  guardar();
  if (!combate.vez) return;
  novos.forEach((x) => { x.oculto = true; });
  salvarCamp();
  redesenhar();
  toast(novos.length === 1 ? `${novos[0].nome} entrou escondido dos jogadores` : `${novos.length} inimigos entraram escondidos dos jogadores`, 'info', {
    duracao: 7000,
    acao: { texto: 'Mostrar', aoClicar: () => { novos.forEach((x) => { x.oculto = false; }); salvarCamp(); redesenhar(); } },
  });
}

/** Ao desenhar o cartão da sessão: se a campanha acabou de ser aberta, liga os cartões e publica o estado dela. */
let conferida = '';
export function conferir() {
  const s = sessaoDaqui();
  const chave = s && AV.fase === 'aberta' ? s.sala : '';
  if (chave && chave !== conferida) agendar();
  conferida = chave;
}

function agendar() {
  clearTimeout(timer);
  timer = setTimeout(publicar, 600);
}
async function publicar() {
  const s = sessaoDaqui();
  if (!s || AV.fase !== 'aberta') return;
  const { nome, combate } = M.camp;
  const ordem = mapaAparece(combate, s.opcoes.mapa) ? comNevoa(combate.mapa, ordenados()) : ordenados();
  const dados = JSON.stringify(montarPublico({ nome, combate, ordem, participantes: AV.participantes, contaDoCartao, opcoes: s.opcoes }));
  const mudou = dados !== ultimo;
  ultimo = dados;
  try {
    const tr = await TR();
    const [mapa, expira] = await Promise.all([publicarMapa(tr, q, s, ordem, contaDoCartao), mudou ? tr.mestre.publicar(q, s, dados) : s.expira]);
    if (expira !== s.expira) { s.expira = expira; guardar(); }
    if ((mapa || mudou) && AV.msg) { AV.msg = ''; redesenhar(); }
  } catch (e) {
    if (AV.sess !== s) return; // encerrada enquanto publicava
    ultimo = '';
    falhou(e);
  }
}
globalThis.window?.addEventListener('campanha-gravada', () => {
  if (!sessaoDaqui() || AV.fase !== 'aberta') return;
  esconderRecemChegados();
  agendar();
});

// ---------------- abrir, retomar, encerrar ----------------

async function falhou(e) {
  const { motivo } = await TR().catch(() => ({ motivo: () => 'sem internet' }));
  AV.msg = `Os jogadores podem não estar vendo as mudanças: ${motivo(e)}.`;
  redesenhar();
}
function esquecer(msg = '') {
  clearTimeout(timer);
  parar?.();
  parar = null;
  ultimo = '';
  esquecerMapa();
  Object.assign(AV, { fase: 'fechada', sess: null, participantes: [], recebeu: false, msg });
  guardar();
}
async function ligarNaNuvem() {
  const tr = await TR();
  parar?.();
  AV.recebeu = false;
  parar = tr.mestre.ouvir(q, AV.sess, receber, (e) => {
    // Sala apagada: a sessão foi encerrada em outro aparelho.
    if (e.code === 'permission-denied') { esquecer('Esta sessão foi encerrada.'); redesenhar(); } else falhou(e);
  });
  AV.fase = 'aberta';
  AV.msg = '';
  agendar();
}

export async function abrir() {
  if (!M.camp || AV.fase === 'abrindo') return;
  const antes = sessaoDaqui();
  if (AV.fase === 'aberta') { if (antes) return; esquecer(); }
  Object.assign(AV, { fase: 'abrindo', msg: '', aberto: true });
  redesenhar();
  try {
    const tr = await TR();
    q = await tr.quem({ google: true });
    const s = await tr.mestre.abrir(q, { campanha: M.camp.id, nome: M.camp.nome.slice(0, 100) });
    AV.sess = {
      camp: M.camp.id, opcoes: { grupo: 'exato', inimigos: 'aprox', mapa: 'combate' }, ligacoes: {},
      vistos: M.camp.combate.lista.filter((x) => x.tipo === 'mon').map((x) => x.uid),
      ...(antes?.sala === s.sala ? antes : {}), ...s,
    };
    guardar();
    await ligarNaNuvem();
  } catch (e) {
    const { motivo } = await TR().catch(() => ({ motivo: () => 'sem internet' }));
    esquecer(e.code === 'sem-conta' ? 'Entre com sua conta Google para abrir a sessão.' : `Não consegui abrir a sessão: ${motivo(e)}.`);
  }
  redesenhar();
}

/** Ao reabrir o app, volta para a sessão que estava aberta. */
export async function retomar() {
  const s = lerJSON(CHAVE);
  if (!s?.sala || !nuvemConfigurada()) return;
  if (s.expira <= Date.now()) return localStorage.removeItem(CHAVE);
  AV.sess = s;
  AV.fase = 'abrindo';
  AV.aberto = false;
  try {
    q = await (await TR()).quem({ google: true });
    await ligarNaNuvem();
  } catch (e) {
    AV.fase = 'fechada'; // mantém sess: "Abrir sessão" volta para a mesma sala
    AV.msg = e.code === 'sem-conta' ? 'Entre com sua conta Google para voltar à sessão.' : 'Sem conexão com a sessão. Toque em “Abrir sessão” para voltar a ela.';
  }
  redesenhar();
}
globalThis.window?.addEventListener('online', () => { if (AV.sess && AV.fase === 'fechada' && contaAtiva()) retomar(); });

export async function encerrar() {
  const s = AV.sess;
  esquecer();
  redesenhar();
  try {
    await (await TR()).mestre.encerrar(q, s);
    toast('Sessão encerrada', 'sucesso', sessaoDeHoje(false) ? { acao: { texto: 'Ver o Diário', aoClicar: abrirDiarioDeHoje } } : {});
  } catch {
    toast('Sem internet: a sessão vence sozinha, ou some quando você abrir outra.', 'aviso', { duracao: 6000 });
  }
}
export async function mudarEntrada(aberta) {
  AV.sess.entrada = aberta;
  guardar();
  try { await (await TR()).mestre.entrada(q, AV.sess, aberta); } catch (e) { AV.sess.entrada = !aberta; guardar(); falhou(e); }
  redesenhar();
}
export async function remover(conta) {
  delete AV.sess.ligacoes[conta];
  guardar();
  try { await (await TR()).mestre.remover(q, AV.sess, conta); } catch (e) { falhou(e); }
}
export function mudarOpcao(chave, valor) {
  AV.sess.opcoes[chave] = valor;
  guardar();
  agendar();
  redesenhar();
}
export const linkDaSessao = () => `${location.origin}${location.pathname}#sessao=${AV.sess.codigo}`;
