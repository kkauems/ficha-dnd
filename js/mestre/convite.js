// Fichas dos jogadores ligadas à campanha, lado do mestre: convidar, ler as fichas que chegaram e tirar alguém.
// A ligação fica em M.camp.mesa = {sala, codigo, vence, entrada, ligacoes}. O cartão fica em cartao-convite.js.
// O mestre só lê: aqui não existe caminho de volta para a ficha do jogador.
import { toast } from '../interface.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { contaAtiva } from '../nuvem/conta.js';
import { lerResumo } from '../sessao/publico.js';
import { M, redesenhar } from './estado.js';
import { salvarCamp, listarCampanhas } from './dados.js';
import { contaDe, ligarA, ligarPessoas } from './ligacoes.js';

const CN = () => import('../nuvem/campanha.js');
const ESPERA = 30000; // entre uma leitura e outra, com o modo mestre na tela

/** camp: de qual campanha é o que está aqui; pessoas: [{conta, resumo, em}]; lido: quando começou a última leitura; chegou: se alguma já terminou. */
export const CV = { camp: '', pessoas: [], ocupado: false, msg: '', lido: 0, chegou: false, lendo: false, perdida: false };
export const mesaDaqui = () => M.camp?.mesa || null;
let timer = null;

export function daCampanha() {
  if (CV.camp !== M.camp?.id) Object.assign(CV, { camp: M.camp?.id || '', pessoas: [], ocupado: false, msg: '', lido: 0, chegou: false, lendo: false, perdida: false });
  return CV;
}
/** A ficha ligada ao cartão do Grupo: {conta, resumo, em}, ou null. */
export function fichaDoCartao(pjUid) {
  const conta = mesaDaqui() && contaDe(mesaDaqui().ligacoes, pjUid);
  return (conta && daCampanha().pessoas.find((p) => p.conta === conta)) || null;
}

async function falha(id, e) {
  const { motivo } = await import('../nuvem/identidade.js');
  if (CV.camp !== id) return;
  CV.perdida = e.code === 'permission-denied' && Boolean(mesaDaqui());
  CV.msg = CV.perdida ? 'Não encontrei as fichas desta campanha nesta conta Google.' : `Não consegui: ${motivo(e)}.`;
}
async function naNuvem(fn) {
  const cn = await CN();
  await fn(cn.mestre, await cn.quem({ google: true }));
}
async function tentar(fn) {
  const { id } = M.camp;
  daCampanha();
  Object.assign(CV, { ocupado: true, msg: '' });
  redesenhar();
  let ok = true;
  try { await naNuvem(fn); } catch (e) { ok = false; await falha(id, e); }
  if (CV.camp === id) CV.ocupado = false;
  redesenhar();
  return ok;
}

/** Avisa das fichas que chegaram pela primeira vez. `mesa.chegaram` lembra de quem já foi avisado. */
function avisarNovas(mesa) {
  const vistas = new Set([...(mesa.chegaram || []), ...Object.keys(mesa.ligacoes)]);
  const novas = CV.pessoas.filter((p) => !vistas.has(p.conta));
  mesa.chegaram = [...new Set([...vistas, ...CV.pessoas.map((p) => p.conta)])];
  for (const p of novas) toast(`Chegou a ficha de ${p.resumo.nome || 'Sem nome'}`, 'sucesso', { duracao: 6000, essencial: true });
}

/** Lê as fichas; devolve true se algo mudou. Só grava a campanha quando muda, para não subir à conta à toa. */
async function ler(nuvem, q, camp) {
  const { mesa } = camp;
  const lista = await nuvem.listar(q, mesa.sala);
  if (M.camp !== camp || camp.mesa !== mesa) return false;
  const antes = JSON.stringify([CV.pessoas, mesa]);
  CV.pessoas = lista.map((p) => ({ ...p, resumo: lerResumo(p.resumo) })).sort((a, b) => a.resumo.nome.localeCompare(b.resumo.nome, 'pt-BR'));
  avisarNovas(mesa);
  // Quem está na sessão ao vivo já manda os números na hora: os daqui podem ser mais velhos.
  ligarPessoas(mesa.ligacoes, CV.pessoas.filter((p) => !M.aoVivo?.(mesa.ligacoes[p.conta])));
  const mudou = antes !== JSON.stringify([CV.pessoas, mesa]);
  if (mudou) salvarCamp();
  return mudou;
}

const naTela = () => document.visibilityState === 'visible' && document.body.classList.contains('modo-mestre');

/**
 * Lê o que os jogadores mandaram e se repete enquanto o modo mestre está na tela. Sem `agora`, só se já
 * faz tempo, e a tela só é redesenhada se algo mudou.
 */
export function atualizar(agora = false) {
  const mesa = mesaDaqui();
  if (!mesa || !contaAtiva() || !nuvemConfigurada()) return null;
  daCampanha();
  if (CV.ocupado || CV.lendo || CV.perdida || (!agora && Date.now() - CV.lido < ESPERA)) return null;
  const { camp } = M;
  CV.lido = Date.now();
  clearTimeout(timer);
  timer = setTimeout(() => { if (naTela()) atualizar(); }, ESPERA + 500);
  if (agora) return tentar(async (nuvem, q) => { await ler(nuvem, q, camp); CV.chegou = true; });
  CV.lendo = true;
  return (async () => {
    let mudou = false;
    try {
      await naNuvem(async (nuvem, q) => { mudou = await ler(nuvem, q, camp); });
      if (CV.camp === camp.id) { mudou ||= !CV.chegou || Boolean(CV.msg); Object.assign(CV, { chegou: true, msg: '' }); }
    } catch (e) {
      const antes = CV.msg;
      await falha(camp.id, e);
      mudou = antes !== CV.msg;
    }
    CV.lendo = false;
    if (mudou) redesenhar();
  })();
}
globalThis.document?.addEventListener?.('visibilitychange', () => { if (naTela()) atualizar(); });

export const convidar = () => tentar(async (nuvem, q) => {
  const { camp } = M;
  const nova = await nuvem.convidar(q, { campanha: camp.id, nome: camp.nome.slice(0, 100) });
  camp.mesa = { ...nova, entrada: true, ligacoes: {} };
  Object.assign(CV, { lido: 0, chegou: false });
  salvarCamp();
});
export const novoCodigo = () => tentar(async (nuvem, q) => {
  Object.assign(mesaDaqui(), await nuvem.novoCodigo(q, mesaDaqui(), M.camp.nome.slice(0, 100)));
  salvarCamp();
});
export const mudarEntrada = (aberta) => tentar(async (nuvem, q) => {
  await nuvem.entrada(q, mesaDaqui().sala, aberta);
  mesaDaqui().entrada = aberta;
  salvarCamp();
});
export const tirar = (conta) => tentar(async (nuvem, q) => {
  await nuvem.remover(q, mesaDaqui().sala, conta);
  delete mesaDaqui().ligacoes[conta];
  CV.pessoas = CV.pessoas.filter((p) => p.conta !== conta);
  salvarCamp();
});
export function ligar(conta, pjUid) {
  const p = CV.pessoas.find((x) => x.conta === conta);
  if (!p) return;
  ligarA(mesaDaqui().ligacoes, p, pjUid);
  salvarCamp();
  redesenhar();
}
/** Para de receber as fichas e apaga da nuvem o que chegou. Os cartões do Grupo ficam. */
export const desligar = () => tentar(async (nuvem, q) => {
  await nuvem.apagar(q, mesaDaqui().sala, mesaDaqui().codigo);
  M.camp.mesa = null;
  CV.pessoas = [];
  salvarCamp();
});
/** A sala é de outra conta ou já foi apagada: esquece, para poder convidar de novo. */
export function esquecer() {
  M.camp.mesa = null;
  Object.assign(CV, { pessoas: [], msg: '', perdida: false });
  salvarCamp();
  redesenhar();
}

/** Ao excluir a campanha: apaga a sala, se nenhuma outra campanha deste aparelho usa a mesma. */
export async function apagarSalaDe(camp) {
  if (!camp.mesa || !contaAtiva() || listarCampanhas().some((c) => c.id !== camp.id && c.mesa?.sala === camp.mesa.sala)) return;
  try {
    const cn = await CN();
    await cn.mestre.apagar(await cn.quem({ google: true }), camp.mesa.sala, camp.mesa.codigo);
  } catch { toast('Sem internet: as fichas que os jogadores mandaram continuam na nuvem.', 'aviso', { duracao: 6000 }); }
}

/** Mostra a ficha inteira, só para leitura, nas páginas do PDF. */
export async function verFicha(conta) {
  let r = null;
  const ok = await tentar(async (nuvem, q) => { r = await nuvem.ficha(q, mesaDaqui().sala, conta); });
  if (!ok) return;
  if (!r) return toast('Essa ficha ainda não chegou.', 'aviso');
  const { abrirVisor } = await import('../personagens/link-nuvem.js');
  await abrirVisor(JSON.parse(r.dados), { titulo: `Ficha de ${r.nome || 'Sem nome'}`, em: r.em, copia: false, baixar: true });
}

/** Chamado pela sessão ao vivo: os jogadores da campanha ficam sabendo que ela abriu ou acabou. */
export async function anunciarSessao(camp, sessao) {
  if (!camp?.mesa) return false;
  try {
    const cn = await CN();
    await cn.mestre.anunciar(await cn.quem({ google: true }), camp.mesa.sala, sessao);
    return true;
  } catch { return false; /* o código de 4 letras continua servindo */ }
}
export const linkDoConvite = () => `${location.origin}${location.pathname}#campanha=${mesaDaqui().sala}.${encodeURIComponent(M.camp.nome.slice(0, 60))}`;
