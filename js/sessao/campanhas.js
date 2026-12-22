// Campanhas em que as fichas deste aparelho entraram: a ficha vai para o mestre sempre que é salva, e o jogador
// fica sabendo quando o mestre abre uma sessão. A tela fica em js/abas/sessao-campanhas.js.
// Nada aqui muda a ficha: o caminho é só da ficha para o mestre.
import { toast } from '../interface.js';
import * as Mestre from '../mestre.js';
import { lerPersonagem, idsPersonagens } from '../armazenamento.js';
import { ficha, abaAtual, desenhar, irPara, salvarAgora } from '../nucleo/estado.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { conta, aoMudarConta, aoReceber } from '../nuvem/conta.js';
import { fichaPublica, resumo } from '../nuvem/sincronia.js';
import { anunciar } from '../ui/anunciar.js';
import { resumoParaMestre } from '../personagens/lista.js';
import { S, entrar, aoMudarSessao } from './jogador.js';
import { resumoDoJogador } from './publico.js';

const CHAVE = 'ficha-dnd:mesas';
const HASH = '#campanha=';
const RONDA = 10000; // com o app à vista, de quanto em quanto tempo ver se já é hora de perguntar pela sessão
const PERTO = 20000; // na Mesa e na aba Sessão, onde a pessoa espera por ela
const LONGE = 60000; // nas outras abas
const ESPERA = 60000; // depois da última mudança na ficha; durante a sessão ao vivo, os PV já vão na hora
const CN = () => import('../nuvem/campanha.js');

/** lista: [{sala, nome, ficha, via, h (o que foi enviado), em}]; convite: {sala, nome} esperando o sim da pessoa. */
export const C = { lista: ler(), convite: null, ocupado: false, msg: '', erros: {}, abertas: {} };

function ler() {
  try { const l = JSON.parse(localStorage.getItem(CHAVE)); return Array.isArray(l) ? l.filter((m) => m?.sala) : []; } catch { return []; }
}
function guardar() {
  if (C.lista.length) localStorage.setItem(CHAVE, JSON.stringify(C.lista)); else localStorage.removeItem(CHAVE);
}
const naSessao = () => (abaAtual === 'sessao' || abaAtual === 'mesa') && !Mestre.ativo();
const mostrar = () => { if (naSessao()) desenhar(); };
export const daSala = (sala) => C.lista.find((m) => m.sala === sala);

// ---------------- mandar a ficha ----------------

// Mandar e sair andam em fila: um envio a caminho não pode chegar depois da saída e pôr a ficha de volta.
let fila = Promise.resolve();
function naFila(fn) {
  const feito = fila.then(fn);
  fila = feito.catch(() => {});
  return feito;
}

async function enviar(m, { agora = false } = {}) {
  const f = m.ficha === ficha.id ? ficha : lerPersonagem(m.ficha);
  if (!f) return;
  const dados = fichaPublica(f);
  const h = resumo(dados);
  if (!agora && h === m.h) return;
  const cn = await CN();
  const q = await cn.quem({ via: m.via });
  const foi = await naFila(async () => {
    if (!agora && !C.lista.includes(m)) return false; // saiu enquanto esperava
    await cn.jogador.enviar(q, m.sala, { campanha: m.nome, ficha: m.ficha, nome: f.nome || 'Sem nome', resumo: JSON.stringify(resumoDoJogador(f, resumoParaMestre(f))), dados });
    return true;
  });
  if (!foi) return;
  Object.assign(m, { h, via: q.via, em: Date.now() });
  delete C.erros[m.sala];
}
/** Manda as fichas que mudaram desde a última vez. */
async function enviarTudo(so) {
  let mudou = false;
  for (const m of [...C.lista]) {
    if (so && m.ficha !== so) continue;
    const antes = m.em;
    try { await enviar(m); } catch (e) { await falhou(m, e); }
    mudou ||= antes !== m.em || Boolean(C.erros[m.sala]);
  }
  if (mudou) { guardar(); mostrar(); }
}
async function falhou(m, e) {
  if (e.code === 'permission-denied') {
    C.lista = C.lista.filter((x) => x !== m);
    guardar();
    toast(`A campanha ${m.nome} não recebe mais a sua ficha: o mestre encerrou o convite ou tirou você.`, 'info', { duracao: 7000, essencial: true });
    return;
  }
  const { motivo } = await import('../nuvem/identidade.js');
  C.erros[m.sala] = motivo(e);
}

const timers = new Map();
/** A ficha mudou e o envio ainda está esperando. */
export const esperandoEnvio = (id) => timers.has(id);
function agendar(id) {
  if (!C.lista.some((m) => m.ficha === id)) return;
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(() => { timers.delete(id); enviarTudo(id); }, ESPERA));
}
/** Antes de o app ir para o fundo: o que estava esperando vai agora. */
function adiantar() {
  for (const [id, t] of timers) { clearTimeout(t); enviarTudo(id); }
  timers.clear();
}

// ---------------- entrar, trocar de ficha, sair ----------------

/** Mostra o convite na aba Sessão. Quem decide é a pessoa, em `aceitar`. */
export function convidar(convite) {
  Object.assign(C, { convite, msg: '' });
  if (Mestre.ativo()) Mestre.sair();
  irPara('sessao');
  mostrar();
}
export function recusar() { C.convite = null; mostrar(); }

async function comAviso(fn) {
  Object.assign(C, { ocupado: true, msg: '' });
  mostrar();
  try { await fn(); } catch (e) {
    const { motivo } = await import('../nuvem/identidade.js');
    C.msg = e.code === 'permission-denied' ? 'O mestre não está aceitando novas fichas nesta campanha.' : `Não consegui: ${motivo(e)}.`;
  }
  C.ocupado = false;
  mostrar();
}
export const aceitar = () => comAviso(async () => {
  const { sala, nome } = C.convite;
  salvarAgora(ficha);
  const m = { sala, nome, via: daSala(sala)?.via || '', ficha: ficha.id, h: '', em: 0 };
  await enviar(m, { agora: true });
  C.lista = [...C.lista.filter((x) => x.sala !== sala), m];
  C.convite = null;
  guardar();
  toast(`O mestre de ${nome} já pode ver a ficha de ${ficha.nome || 'seu personagem'}`, 'sucesso', { duracao: 5000 });
  conferirSessoes(true);
});
/** Passa a mandar a ficha aberta no lugar da que estava ligada. */
export const trocarFicha = (sala) => comAviso(async () => {
  const m = daSala(sala);
  salvarAgora(ficha);
  await enviar(Object.assign(m, { ficha: ficha.id }), { agora: true });
  guardar();
});
export async function sairDaCampanha(sala) {
  const m = daSala(sala);
  C.lista = C.lista.filter((x) => x !== m);
  guardar();
  mostrar();
  try {
    const cn = await CN();
    const q = await cn.quem({ via: m.via });
    await naFila(() => cn.jogador.sair(q, sala));
    toast('O mestre não recebe mais a sua ficha', 'info');
  } catch {
    C.lista.push(m);
    guardar();
    mostrar();
    toast('Sem internet: não consegui sair da campanha. Tente de novo.', 'aviso', { duracao: 6000 });
  }
}

// ---------------- sessão aberta pelo mestre ----------------

let conferido = 0;
const avisadas = new Set();
/** Pergunta à nuvem se o mestre abriu a sessão de alguma campanha. Sem `agora`, só se já faz um tempo. */
export async function conferirSessoes(agora = false) {
  if (!C.lista.length || (!agora && Date.now() - conferido < (naSessao() ? PERTO : LONGE))) return;
  conferido = Date.now();
  let mudou = false;
  for (const m of [...C.lista]) {
    try {
      const cn = await CN();
      const s = await cn.jogador.sessao(await cn.quem({ via: m.via }), m.sala);
      const abriu = Boolean(s) && !C.abertas[m.sala];
      mudou ||= (C.abertas[m.sala] || '') !== (s?.codigo || '');
      C.abertas[m.sala] = s?.codigo || '';
      if (!s || S.fase !== 'fora' || Mestre.ativo()) continue;
      if (abriu && naSessao()) anunciar(`A sessão de ${m.nome} está aberta`);
      else if (!naSessao() && !avisadas.has(s.codigo)) {
        toast(`A sessão de ${m.nome} está aberta`, 'info', { duracao: 9000, acao: { texto: 'Entrar', aoClicar: () => entrarNaSessao(m.sala) } });
      }
      avisadas.add(s.codigo);
    } catch (e) { if (e.code === 'permission-denied') { await falhou(m, e); mudou = true; } }
  }
  if (mudou) mostrar();
}
/** Enquanto o app está à vista e fora de uma sessão: o aviso aparece e some sem reabrir nada. */
function ronda() {
  if (document.visibilityState === 'visible' && S.fase === 'fora' && globalThis.navigator?.onLine !== false) conferirSessoes();
}
/** Saiu de uma sessão: pergunta de novo, para não oferecer a que o mestre acabou de encerrar. */
let fase = S.fase;
function aoSairDaSessao() {
  const saiu = S.fase === 'fora' && (fase === 'dentro' || fase === 'caiu');
  fase = S.fase;
  if (!saiu) return;
  C.abertas = {};
  mostrar();
  setTimeout(conferirSessoes, 3000, true); // o mestre avisa o fim e só depois apaga a sala
}
/** Entra na sessão ao vivo com a ficha ligada à campanha. */
export function entrarNaSessao(sala) {
  irPara('sessao');
  return entrar(C.abertas[sala], { ficha: daSala(sala)?.ficha }).then(() => { if (S.fase === 'dentro' && abaAtual === 'sessao') irPara('mesa'); });
}

// ---------------- início ----------------

/** Com conta Google, as campanhas acompanham a pessoa: valem as do índice dela, para as fichas que estão aqui. */
let conferiuIndice = false;
async function trazerDaConta() {
  if (conferiuIndice || conta.estado !== 'ok') return;
  conferiuIndice = true;
  try {
    const cn = await CN();
    const minhas = await cn.jogador.minhas(await cn.quem({ google: true }));
    const antes = C.lista;
    C.lista = [
      ...antes.filter((m) => m.via !== 'google'),
      ...minhas.filter((m) => idsPersonagens().includes(m.ficha)).map((m) => ({ h: '', em: 0, ...antes.find((x) => x.sala === m.sala), ...m, via: 'google' })),
    ];
    guardar();
    if (C.lista.length) { enviarTudo(); conferirSessoes(true); }
    mostrar();
  } catch { conferiuIndice = false; }
}

/** Link do convite (#campanha=sala.nome): abre a aba Sessão com o pedido. */
function receberLink() {
  if (!location.hash.startsWith(HASH)) return;
  const [sala, nome = ''] = location.hash.slice(HASH.length).split('.');
  history.replaceState(null, '', location.pathname + location.search);
  if (!/^campanha-[a-z2-7]{24}$/.test(sala)) return toast('Convite de campanha inválido.', 'erro');
  let titulo = '';
  try { titulo = decodeURIComponent(nome).slice(0, 60); } catch { /* sem nome */ }
  convidar({ sala, nome: titulo || 'Campanha' });
}

export function iniciarCampanhas() {
  if (!nuvemConfigurada()) return;
  window.addEventListener('ficha-gravada', (ev) => agendar(ev.detail));
  window.addEventListener('hashchange', receberLink);
  window.addEventListener('online', () => enviarTudo());
  window.addEventListener('conta-apagada', () => { C.lista = C.lista.filter((m) => m.via !== 'google'); guardar(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') adiantar(); else conferirSessoes(); });
  aoMudarConta(trazerDaConta);
  aoReceber(() => { conferiuIndice = false; trazerDaConta(); }); // chegou ficha de outro aparelho: ela pode estar numa campanha
  aoMudarSessao(aoSairDaSessao);
  setInterval(ronda, RONDA);
  trazerDaConta();
  receberLink();
  if (C.lista.length) { enviarTudo(); conferirSessoes(); }
}
