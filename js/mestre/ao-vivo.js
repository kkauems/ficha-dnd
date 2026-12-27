// Sessão ao vivo, lado do mestre: abre a sessão, publica o combate sem os segredos (js/sessao/publico.js)
// e recebe PV, CA e condições de quem entrou. O cartão da tela fica em js/mestre/cartao-sessao.js.
// O mestre só lê a ficha dos jogadores: aqui não existe caminho de volta para ela.
import { toast } from '../interface.js';
import { anunciar } from '../ui/anunciar.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { contaAtiva } from '../nuvem/conta.js';
import { resumoEmJogo, lerResumo, montarPublico } from '../sessao/publico.js';
import { comNevoa, mapaAparece } from '../sessao/mapa.js';
import { mapaVisto } from '../mapa/rascunho.js';
import { M, redesenhar } from './estado.js';
import { lerCamp, lerJSON, gravar, salvarCamp } from './dados.js';
import { ordenados } from './entradas.js';
import { notarQuedas } from './registro-texto.js';
import { abrirDiarioDeHoje, sessaoDeHoje } from './diario.js';
import { esquecerMapa, publicarMapa } from './ao-vivo-mapa.js';
import { abrirRolagens, esquecerRolagens, receberRolagens } from './ao-vivo-rolagens.js';
import { abrirPedidos, entraram, esquecerPedidos } from './ao-vivo-pedidos.js';
import { contaDe, ligarA, ligarPessoas } from './ligacoes.js';
import { anunciarSessao } from './convite.js';
import { vigiarRede } from '../sessao/conexao.js';
import { falha, motivo, ehSemInternet } from '../nucleo/erros.js';
import { avisarErro } from '../ui/erros.js';

const CHAVE = 'ficha-dnd:sessao-mestre';
const TR = () => import('../nuvem/tempo-real.js');

/**
 * fase: fechada | abrindo | aberta. sess (guardada no aparelho): { sala, codigo, expira, entrada, camp, nome,
 * opcoes, ligacoes: {conta: uid do cartão do Grupo}, vistos: [uids de inimigos que já passaram pelo combate] }
 */
export const AV = { fase: 'fechada', sess: null, participantes: [], msg: '', aberto: true, semRede: false };
let q = null;
let parar = null;
let ultimo = '';
let timer = null;
let rede = null;

export const sessaoDaqui = () => (AV.sess && AV.sess.camp === M.camp?.id ? AV.sess : null);
const guardar = () => (AV.sess ? gravar(CHAVE, AV.sess) : localStorage.removeItem(CHAVE));

// ---------------- o que o mestre vê ----------------

export const contaDoCartao = (ref) => contaDe(AV.sess?.ligacoes, ref);
/** Dados ao vivo do cartão do Grupo: { pv, pvMax, temp, ca, cond, conc, exaustao, morto, em } ou null se ele não está na sessão. */
export function aoVivo(ref) {
  if (!sessaoDaqui() || !ref) return null;
  const conta = contaDoCartao(ref);
  const p = conta && AV.participantes.find((x) => x.conta === conta);
  return p ? { ...resumoEmJogo(p.resumo), em: p.em } : null;
}

M.aoVivo = aoVivo; // os cartões da mesa do computador leem daqui

/** Liga quem entrou a um cartão do Grupo, ou cria um cartão novo (`pjUid` = 'novo'). */
export function ligar(conta, pjUid) {
  const p = AV.participantes.find((x) => x.conta === conta);
  if (!p || !sessaoDaqui()) return;
  ligarA(AV.sess.ligacoes, p, pjUid);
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
  if (!primeira && novos.length) toast(`${novos.map((p) => p.resumo.nome || 'Sem nome').join(', ')} ${novos.length === 1 ? 'entrou' : 'entraram'} na sessão`, 'info', { essencial: true });
  if (sessaoDaqui()) {
    const ligou = ligarPessoas(AV.sess.ligacoes, AV.participantes);
    if (notarQuedas() || ligou) salvarCamp();
    guardar();
  }
  if (novos.length) entraram(novos.map((p) => p.conta));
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
  const inimigos = novos.filter((x) => !x.aliado); // aliado aparece na hora
  if (!combate.vez || !inimigos.length) return;
  inimigos.forEach((x) => { x.oculto = true; });
  salvarCamp();
  redesenhar();
  toast(inimigos.length === 1 ? `${inimigos[0].nome} entrou escondido dos jogadores` : `${inimigos.length} inimigos entraram escondidos dos jogadores`, 'info', {
    duracao: 7000,
    acao: { texto: 'Mostrar', aoClicar: () => { inimigos.forEach((x) => { x.oculto = false; }); salvarCamp(); redesenhar(); } },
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

/** Avisa os jogadores da campanha, uma vez por sessão. Vale também para o convite criado com ela já aberta. */
let anunciada = '';
async function avisarCampanha(s) {
  const chave = M.camp?.mesa ? `${M.camp.mesa.sala}:${s.sala}` : '';
  if (!chave || chave === anunciada) return;
  anunciada = chave;
  if (!(await anunciarSessao(M.camp, s)) && anunciada === chave) anunciada = ''; // tenta de novo na próxima mudança
}
function agendar() {
  clearTimeout(timer);
  timer = setTimeout(publicar, 600);
}
async function publicar() {
  const s = sessaoDaqui();
  if (!s || AV.fase !== 'aberta') return;
  const { nome, combate, feito } = M.camp;
  const visto = mapaVisto(combate);
  const escondidos = (o) => (mapaAparece({ ...combate, mapa: visto }, s.opcoes.mapa) ? comNevoa(visto, o, combate.mapa) : o);
  const ordem = escondidos(ordenados());
  const seguinte = escondidos(ordenados(combate.rodada + 1));
  const dados = JSON.stringify(montarPublico({ nome, combate, feito, ordem, seguinte, participantes: AV.participantes, contaDoCartao, opcoes: s.opcoes }));
  const mudou = dados !== ultimo;
  ultimo = dados;
  avisarCampanha(s);
  try {
    const tr = await TR();
    const [mapa, expira] = await Promise.all([publicarMapa(tr, q, s, ordem, contaDoCartao), mudou ? tr.mestre.publicar(q, s, dados) : s.expira]);
    if (expira !== s.expira) { s.expira = expira; guardar(); anunciarSessao(M.camp, s); }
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

function falhou(e) {
  AV.msg = `Os jogadores podem não estar vendo as mudanças: ${motivo(e)}.`;
  redesenhar();
}
function esquecer(msg = '') {
  clearTimeout(timer);
  parar?.();
  parar = null;
  rede?.parar();
  rede = null;
  ultimo = '';
  anunciada = '';
  esquecerMapa();
  esquecerRolagens();
  esquecerPedidos();
  Object.assign(AV, { fase: 'fechada', sess: null, participantes: [], recebeu: false, msg });
  guardar();
}
async function ligarNaNuvem() {
  const tr = await TR();
  parar?.();
  const { sess } = AV;
  AV.recebeu = false;
  abrirRolagens({ sess: AV.sess, conta: q.uid, guardar, enviar: (textos) => tr.gravarRolagens(q, sess.sala, 'Mestre', textos) });
  abrirPedidos({
    sess, guardar, enviar: (conta, texto) => tr.mestre.avisar(q, sess, conta, texto),
    imagem: (id, dados) => tr.mestre.mostrarImagem(q, sess, id, dados), tirarImagem: (id) => tr.mestre.tirarImagem(q, sess, id),
  });
  rede?.parar();
  rede = vigiarRede((semRede) => {
    AV.semRede = semRede;
    anunciar(semRede ? 'Sem internet' : 'A internet voltou');
    redesenhar();
  });
  parar = tr.mestre.ouvir(q, AV.sess, {
    aoGrupo: receber,
    aoServidor: (ok) => rede?.servidor(ok),
    aoRolagens: receberRolagens,
    // Sala apagada: a sessão foi encerrada em outro aparelho.
    aoErro: (e) => { if (e.code === 'permission-denied') { esquecer('Esta sessão foi encerrada.'); redesenhar(); } else falhou(e); },
  });
  AV.fase = 'aberta';
  AV.msg = '';
  agendar();
}

export async function abrir() {
  if (!M.camp || AV.fase === 'abrindo') return;
  const antes = sessaoDaqui();
  if (AV.fase === 'aberta') { if (antes) return; esquecer(); }
  // A sessão de outra campanha é apagada ao abrir esta: os jogadores de lá precisam saber que acabou.
  if (AV.sess && AV.sess.camp !== M.camp.id) anunciarSessao(lerCamp(AV.sess.camp), null);
  Object.assign(AV, { fase: 'abrindo', msg: '', aberto: true });
  redesenhar();
  try {
    const tr = await TR();
    q = await tr.quem({ google: true });
    const s = await tr.mestre.abrir(q, { campanha: M.camp.id, nome: M.camp.nome.slice(0, 100) });
    AV.sess = {
      camp: M.camp.id, opcoes: { grupo: 'exato', inimigos: 'aprox', mapa: 'combate' }, ligacoes: { ...M.camp.mesa?.ligacoes },
      vistos: M.camp.combate.lista.filter((x) => x.tipo === 'mon').map((x) => x.uid),
      ...(antes?.sala === s.sala ? antes : {}), ...s,
    };
    guardar();
    await ligarNaNuvem();
  } catch (e) {
    esquecer(e.code === 'sem-conta' ? 'Entre com sua conta Google para abrir a sessão.' : falha('abrir a sessão', e));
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
    AV.msg = e.code === 'sem-conta' ? 'Entre com sua conta Google para voltar à sessão.' 
      : ehSemInternet(e) ? 'Sem conexão com a sessão. Toque em “Abrir sessão” para voltar a ela.' : falha('voltar à sessão', e);
  }
  redesenhar();
}
globalThis.window?.addEventListener('online', () => { if (AV.sess && AV.fase === 'fechada' && contaAtiva()) retomar(); });

export async function encerrar() {
  const s = AV.sess;
  esquecer();
  redesenhar();
  anunciarSessao(M.camp?.id === s.camp ? M.camp : lerCamp(s.camp), null);
  try {
    await (await TR()).mestre.encerrar(q, s);
    toast('Sessão encerrada', 'sucesso', sessaoDeHoje(false) ? { acao: { texto: 'Ver o Diário', aoClicar: abrirDiarioDeHoje } } : {});
  } catch (e) {
    if (ehSemInternet(e)) toast('Sem internet: a sessão vence sozinha, ou some quando você abrir outra.', 'aviso');
    else avisarErro('encerrar a sessão', e, { tentar: async () => { try { await (await TR()).mestre.encerrar(q, s); } catch (outro) { avisarErro('encerrar a sessão', outro); } } });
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
  // Entrando como convidada, a pessoa ganha outra identidade: fechar a entrada é o que impede de voltar.
  if (AV.sess.entrada) toast('Para a pessoa não voltar com outra conta, feche a entrada.', 'aviso', { duracao: 8000, acao: { texto: 'Fechar a entrada', aoClicar: () => AV.sess && mudarEntrada(false) } });
}
export function mudarOpcao(chave, valor) {
  AV.sess.opcoes[chave] = valor;
  guardar();
  agendar();
  redesenhar();
}
export const linkDaSessao = () => `${location.origin}${location.pathname}#sessao=${AV.sess.codigo}`;
