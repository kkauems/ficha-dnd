// Sessão ao vivo, lado do jogador: entrar com o código, mandar o resumo da ficha (PV, CA, condições)
// e receber o combate do mestre. A tela fica em js/abas/sessao.js.
// Nada aqui muda a ficha: o caminho é só da ficha para o mestre.
import { toast } from '../interface.js';
import { anunciar } from '../ui/anunciar.js';
import * as Mestre from '../mestre.js';
import { lerPersonagem, idsPersonagens } from '../armazenamento.js';
import { ficha, abaAtual, desenhar, irPara, salvarAgora } from '../nucleo/estado.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { DE_CAMPANHA } from '../nuvem/salas.js';
import { resumoParaMestre } from '../personagens/lista.js';
import { vigiarRede } from './conexao.js';
import { lerCodigo, lerPublico, minhaVez, resumoDoJogador } from './publico.js';
import { esquecerMapa, receberMapa } from './mapa-jogador.js';
import { abrirRolagens, aoMudarRolagens, esquecerRolagens, receberRolagens } from './rolagens-jogador.js';
import { abrirPedidos, aoMudarPedidos, esquecerPedidos, receberPedidos, rolarPedido, descansarPedido, aplicarDoMestre } from './pedidos-jogador.js';
import { esperaPessoa, fraseDoPedido } from './pedidos.js';
import { esquecerAcoesEnviadas } from './acoes-jogador.js';
import { vibrar } from '../dados-rolagem/preferencias.js';
import { avisarTurno, tirarAviso, seguirSessao, sairDaSessao } from './aviso-turno.js';
import { falha, ehSemInternet } from '../nucleo/erros.js';

const CHAVE = 'ficha-dnd:sessao'; // {codigo, sala, via, ficha, nome}
const HASH = '#sessao=';
const TR = () => import('../nuvem/tempo-real.js');

/** fase: fora | entrando | dentro | caiu (sem conexão ao reabrir) */
export const S = { fase: 'fora', dados: null, conta: '', mesa: null, em: 0, msg: '', codigo: '', semRede: false };

let q = null; // conexão com a nuvem
let parar = null;
let ultimo = ''; // último resumo enviado, para não gravar igual
let timer = null;
let rede = null;
const ESPERA_ENTRAR = 15000; // sem internet o Firestore não desiste sozinho

const guardar = (d) => (d ? localStorage.setItem(CHAVE, JSON.stringify(d)) : localStorage.removeItem(CHAVE));
const guardado = () => { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } };

const naAba = () => (abaAtual === 'mesa' || abaAtual === 'sessao') && !Mestre.ativo();
const ouvintes = [];
export const aoMudarSessao = (fn) => ouvintes.push(fn);
function mudou(parcial) {
  Object.assign(S, parcial);
  ouvintes.forEach((fn) => fn(S));
  if (naAba()) desenhar();
}

function resumoDe(id) {
  const f = id === ficha.id ? ficha : lerPersonagem(id);
  if (!f) return null;
  return { nome: f.nome || 'Sem nome', resumo: JSON.stringify(resumoDoJogador(f, resumoParaMestre(f))) };
}

async function enviarResumo() {
  if (S.fase !== 'dentro') return;
  const r = resumoDe(S.dados.ficha);
  if (!r || r.resumo === ultimo) return;
  ultimo = r.resumo;
  try {
    await (await TR()).jogador.gravar(q, S.dados.sala, r);
  } catch (e) {
    ultimo = '';
    if (e.code === 'permission-denied') terminou();
  }
}
function agendarResumo() {
  clearTimeout(timer);
  timer = setTimeout(enviarResumo, 1200);
}

function limpar() {
  clearTimeout(timer);
  rede?.parar();
  rede = null;
  parar?.();
  parar = null;
  ultimo = '';
  esquecerMapa();
  esquecerRolagens();
  esquecerPedidos();
  esquecerAcoesEnviadas();
  sairDaSessao();
  guardar(null);
}
function terminou() {
  if (S.fase === 'fora') return;
  limpar();
  mudou({ fase: 'fora', dados: null, mesa: null, msg: '' });
  toast('A sessão terminou ou o mestre tirou você dela.', 'info', { duracao: 6000, essencial: true });
}

/** A nuvem parou de responder a esta sessão: a tela diz o motivo e oferece voltar, em vez de ficar parada. */
function caiu(e) {
  parar?.();
  parar = null;
  rede?.parar();
  rede = null;
  mudou({ fase: 'caiu', semRede: false, msg: falha('continuar na sessão', e) });
}

function receber(texto, em) {
  const antes = minhaVez(S.mesa, S.conta);
  const mesa = lerPublico(texto);
  const trocou = mesa.vez && mesa.vez !== S.mesa?.vez;
  mudou({ mesa, em });
  seguirSessao(Boolean(mesa.emCombate));
  const minha = minhaVez(mesa, S.conta) === 'agora';
  if (!minha) tirarAviso();
  else if (antes !== 'agora' && !Mestre.ativo()) avisarTurno(mesa.rodada); // a faixa já é lida pelo leitor de tela
  if (naAba() && trocou && !minha) anunciar(`Vez de ${mesa.lista.find((x) => x.id === mesa.vez)?.nome || 'outra pessoa'}`);
}

aoMudarRolagens((novas) => {
  if (!naAba()) return;
  desenhar();
  if (novas.length) anunciar(novas.join('. '));
});

const frasesDe = (rotulo, lista) => (lista.length ? [`${rotulo}: ${lista.join('. ')}`] : []);
aoMudarPedidos((novos, pistas, respondidas) => {
  mudou({});
  if (respondidas.length) {
    if (naAba()) anunciar(respondidas.join('. '));
    else toast(respondidas.join('. '), 'info', { duracao: 5000, essencial: true });
  }
  if (!novos.length && !pistas.length) return;
  vibrar([60, 60, 60]);
  // Dano, cura e entregas já entraram na ficha e avisaram; aqui, o que pede a atenção da pessoa.
  const testes = novos.filter(esperaPessoa);
  const frase = [...frasesDe('O mestre pede', testes.map(fraseDoPedido)), ...frasesDe('O mestre mostra', pistas.map((p) => p.t))].join('. ');
  if (!frase) return;
  if (naAba()) return anunciar(frase);
  const [p] = testes;
  const direto = testes.length === 1 && !['acerto', 'dano'].includes(p.q) && !pistas.length && !Mestre.ativo() && ficha.id === S.dados?.ficha;
  const fazer = p?.tipo === 'desc' ? { texto: 'Descansar', aoClicar: () => descansarPedido(p.id) } : { texto: 'Rolar', aoClicar: () => rolarPedido(p?.id) };
  toast(frase, 'aviso', { duracao: 9000, acao: direto ? fazer : { texto: 'Ver', aoClicar: () => abrirAba() } });
});
function abrirAba(aba = 'mesa') {
  if (Mestre.ativo()) Mestre.sair();
  irPara(aba);
}

/** `novo`: entrada com código, que espera o servidor aceitar. Ao voltar, a gravação vai sozinha quando der. */
async function conectar(dados, { novo = false } = {}) {
  const tr = await TR();
  q = await tr.quem({ via: dados.via });
  const r = resumoDe(dados.ficha);
  const gravado = tr.jogador.gravar(q, dados.sala, r);
  if (novo) await gravado;
  else gravado.catch((e) => { ultimo = ''; if (e.code === 'permission-denied') terminou(); });
  ultimo = r.resumo;
  const completo = { ...dados, via: q.via };
  guardar(completo);
  parar?.();
  rede?.parar();
  rede = vigiarRede((semRede) => {
    mudou({ semRede });
    if (naAba()) anunciar(semRede ? 'Sem internet' : 'A internet voltou');
  });
  abrirRolagens({ sala: dados.sala, conta: q.uid, ficha: () => S.dados?.ficha, enviar: (nome, textos) => tr.gravarRolagens(q, dados.sala, nome, textos) });
  abrirPedidos((id) => tr.jogador.imagem(q, dados.sala, `pista-${id}`), () => S.dados?.ficha || dados.ficha);
  parar = tr.jogador.ouvir(q, dados.sala, {
    aoEstado: receber, aoMapa: (texto) => receberMapa(texto, () => tr.jogador.imagem(q, dados.sala, 'mapa')),
    aoRolagens: receberRolagens, aoPedidos: receberPedidos, aoSair: terminou, aoErro: caiu,
    aoServidor: (ok) => rede?.servidor(ok),
  });
  mudou({ fase: 'dentro', dados: completo, conta: q.uid, msg: '' });
}

/** Entra com o código, mandando a ficha aberta ou a do id dado. Código de campanha abre o convite dela. */
export async function entrar(texto, { ficha: qual = ficha.id } = {}) {
  const codigo = lerCodigo(texto);
  if (!codigo) return mudou({ msg: 'O código tem 4 letras.', codigo: String(texto || '') });
  if (globalThis.navigator?.onLine === false) return mudou({ msg: 'Sem internet. Conecte o aparelho e toque em Entrar de novo.', codigo });
  salvarAgora(ficha);
  mudou({ fase: 'entrando', msg: '', codigo });
  const desistir = (promessa) => Promise.race([promessa, new Promise((_, falhar) => setTimeout(falhar, ESPERA_ENTRAR, Object.assign(new Error('sem resposta'), { code: 'unavailable' })))]);
  try {
    const tr = await TR();
    const eu = await desistir(tr.quem());
    const achou = await desistir(tr.jogador.achar(eu, codigo));
    if (!achou) return mudou({ fase: 'fora', msg: 'Não encontrei essa sessão. Confira o código com o mestre: o da sessão vale enquanto ela está aberta, e o da campanha, por um dia.' });
    if (achou.sala.startsWith(DE_CAMPANHA)) {
      mudou({ fase: 'fora', codigo: '' });
      return (await import('./campanhas.js')).convidar(achou);
    }
    try {
      await conectar({ codigo, sala: achou.sala, nome: achou.nome, via: eu.via, ficha: qual }, { novo: true });
    } catch (e) {
      if (e.code !== 'permission-denied') throw e;
      return mudou({ fase: 'fora', msg: 'O mestre fechou a entrada desta sessão. Peça para ele abrir.' });
    }
    mudou({ codigo: '' });
    toast('Você entrou na sessão', 'sucesso');
  } catch (e) {
    mudou({ fase: 'fora', msg: falha('entrar', e) });
  }
}

export async function sair() {
  const { dados } = S;
  limpar();
  mudou({ fase: 'fora', dados: null, mesa: null, msg: '' });
  toast('Você saiu da sessão', 'info'); // sem internet, a gravação abaixo só termina quando ela voltar
  try { await (await TR()).jogador.sair(q, dados.sala); } catch { /* sem internet: some quando o mestre encerrar */ }
}

/** Passa a mandar a ficha aberta no lugar da que entrou. */
export function usarFichaAberta() {
  const dados = { ...S.dados, ficha: ficha.id };
  guardar(dados);
  mudou({ dados });
  if (aplicarDoMestre()) mudou({});
  return enviarResumo();
}

/** Ao reabrir o app no meio da sessão, volta para ela. */
export async function voltar() {
  const dados = guardado();
  if (!dados?.sala) return;
  if (!idsPersonagens().includes(dados.ficha)) dados.ficha = ficha.id;
  mudou({ fase: 'entrando', dados });
  try {
    await conectar(dados);
  } catch (e) {
    if (e.code === 'permission-denied') return terminou();
    mudou({ fase: 'caiu', msg: e.code === 'sem-conta' ? 'Você entrou com a conta Google. Entre de novo nos Ajustes para voltar à sessão.' 
      : ehSemInternet(e) ? 'Sem conexão com a sessão.' : falha('voltar à sessão', e) });
  }
}

/** Link da sessão (#sessao=código): abre a aba com o código preenchido; quem entra é a pessoa. */
function receberLink() {
  if (!location.hash.startsWith(HASH)) return;
  const codigo = lerCodigo(location.hash.slice(HASH.length));
  history.replaceState(null, '', location.pathname + location.search);
  if (!codigo) return toast('O link da sessão está cortado. Peça o código de 4 letras ao mestre.', 'erro');
  if (S.fase === 'fora') S.codigo = codigo;
  abrirAba('sessao');
}

export function iniciarSessao() {
  if (!nuvemConfigurada()) return;
  window.addEventListener('ficha-gravada', (ev) => { if (S.fase === 'dentro' && ev.detail === S.dados.ficha) agendarResumo(); });
  window.addEventListener('online', () => { if (S.fase === 'caiu') voltar(); });
  window.addEventListener('hashchange', receberLink);
  receberLink();
  voltar();
}
