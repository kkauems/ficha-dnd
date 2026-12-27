// A ficha de cada personagem do Grupo: de onde ela vem (campanha, link de leitura ou cópia), a leitura e a
// abertura no visor, em PDF ou no app. Só leitura: nada volta para o jogador.
// A última versão que chegou fica neste aparelho, em ficha-dnd:g:<uid do cartão>, e serve sem internet.
import { toast } from '../interface.js';
import { normalizar } from '../armazenamento.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { contaAtiva } from '../nuvem/conta.js';
import { fichaPublica } from '../nuvem/sincronia.js';
import { criaturaDaFicha } from '../personagens/ficha-monstro.js';
import { avisarErro } from '../ui/erros.js';
import { M, acao, pjPorUid, redesenhar } from './estado.js';
import { listarCampanhas, salvarCamp } from './dados.js';
import { contaDe } from './ligacoes.js';

const CHAVE = 'ficha-dnd:g:';
const ESPERA_LINK = 5 * 60000; // entre uma leitura e outra do mesmo link, com a aba Grupo aberta

/** Conta que mandou a ficha deste cartão à campanha, ou ''. */
export const contaDoCartao = (p) => (M.camp.mesa && nuvemConfigurada() && contaDe(M.camp.mesa.ligacoes, p.uid)) || '';
/** Os números deste cartão vêm sozinhos da ficha (campanha ou link)? */
export const segueFicha = (p) => Boolean(contaDoCartao(p) || p.link);

export function lerCopia(uid) {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE + uid) || 'null');
    return c?.dados ? { dados: String(c.dados), nome: String(c.nome || ''), em: Number(c.em) || 0 } : null;
  } catch { return null; }
}
export const apagarCopia = (uid) => localStorage.removeItem(CHAVE + uid);
export const temFicha = (p) => segueFicha(p) || Boolean(lerCopia(p.uid));

/** Cópias de cartões que já não existem (campanha ou personagem excluído, aqui ou em outro aparelho). */
function apagarSobras() {
  const uids = new Set([...listarCampanhas(), M.camp].flatMap((c) => c.pjs.map((p) => p.uid)));
  for (const k of Object.keys(localStorage)) if (k.startsWith(CHAVE) && !uids.has(k.slice(CHAVE.length))) localStorage.removeItem(k);
}
/** Guarda a versão que chegou. Sem espaço no aparelho, segue sem a cópia: a ficha continua na origem. */
export function guardarCopia(uid, { dados, nome, em }) {
  try {
    if (localStorage.getItem(CHAVE + uid) === null) apagarSobras();
    localStorage.setItem(CHAVE + uid, JSON.stringify({ dados, nome, em }));
  } catch { apagarCopia(uid); }
}

/** A ficha do app (objeto) no formato de criatura guardado no cartão. */
export const statDaFicha = (ficha) => criaturaDaFicha(ficha).criatura;

/** Põe no cartão o que vem da ficha. Jogador, notas, contadores e retrato são do mestre e não mudam. */
export function porNoCartao(pj, ficha) {
  const { nome, ...numeros } = M.ctx.resumirFicha(ficha);
  Object.assign(pj, numeros, { nome: pj.nome || nome, stat: statDaFicha(ficha), atualizado: new Date().toLocaleDateString('pt-BR') });
}

/** Lê a ficha na origem: {dados, nome, em}, ou null se não está lá (ainda não chegou, ou link desligado). */
export async function buscarFicha(p) {
  const conta = contaDoCartao(p);
  if (conta) {
    const cn = await import('../nuvem/campanha.js');
    return cn.mestre.ficha(await cn.quem({ google: true }), M.camp.mesa.sala, conta);
  }
  return (await import('../nuvem/firebase.js')).links.ler(p.link);
}

/** Uma versão do link chegou: guarda e atualiza os números. Devolve true se era nova. */
function receberDoLink(p, r) {
  if (lerCopia(p.uid)?.em === r.em) return false;
  porNoCartao(p, normalizar(JSON.parse(r.dados)));
  guardarCopia(p.uid, r);
  salvarCamp();
  return true;
}

/** Com a aba Grupo aberta, relê as fichas que vieram por link. Falha sem aviso: o cartão fica como estava. */
const lidos = new Map(); // token -> quando
export async function conferirLinks() {
  const { camp } = M;
  const agora = Date.now();
  const lista = camp.pjs.filter((p) => p.link && !contaDoCartao(p) && !(agora - lidos.get(p.link) < ESPERA_LINK));
  if (!lista.length || !nuvemConfigurada() || navigator.onLine === false) return;
  for (const p of lista) lidos.set(p.link, agora);
  let mudou = false;
  await Promise.all(lista.map(async (p) => {
    try {
      const r = await buscarFicha(p);
      if (r && M.camp === camp && camp.pjs.includes(p)) mudou = receberDoLink(p, r) || mudou;
    } catch { /* tenta de novo na próxima vez */ }
  }));
  if (mudou) redesenhar();
}

/** Guarda a ficha que o mestre acabou de pôr no grupo. */
export const guardarFicha = (pj, ficha, em) => guardarCopia(pj.uid, { dados: fichaPublica(ficha), nome: ficha.nome || '', em });

async function versaoDeAgora(p) {
  if (!segueFicha(p)) return null;
  if (contaDoCartao(p) && !contaAtiva()) {
    toast('Entre com a sua conta Google para ver a versão de agora desta ficha.', 'aviso');
    return null;
  }
  const { camp } = M;
  try {
    const r = await buscarFicha(p);
    if (M.camp !== camp) return null;
    if (r && contaDoCartao(p)) guardarCopia(p.uid, r);
    else if (r) receberDoLink(p, r);
    else if (contaDoCartao(p)) toast('Essa ficha ainda não chegou.', 'aviso');
    else {
      p.link = ''; // os números do cartão voltam a ser do mestre
      salvarCamp();
      toast('O link desta ficha foi desligado. Os números do cartão agora são seus para mudar.', 'aviso');
    }
    return r;
  } catch (e) {
    avisarErro('buscar a versão de agora da ficha', e);
    return null;
  }
}

/** Abre a ficha do personagem no visor: a versão de agora ou, sem ela, a última que chegou aqui. `vista`: 'pdf' ou 'app'. */
export async function abrirFicha(p, vista = 'pdf') {
  const r = await versaoDeAgora(p) || lerCopia(p.uid);
  redesenhar();
  if (!r) return;
  const { abrirVisor } = await import('../personagens/link-nuvem.js');
  await abrirVisor(JSON.parse(r.dados), { titulo: `Ficha de ${r.nome || p.nome || 'Sem nome'}`, em: r.em, copia: false, baixar: true, vista });
}

let abrindo = false;
acao('ficha-abrir', async (alvo, uid) => {
  const p = pjPorUid(uid);
  if (!p || abrindo) return;
  abrindo = true;
  alvo.disabled = true;
  try { await abrirFicha(p, alvo.dataset.vista); } catch (e) { avisarErro('abrir a ficha', e); } finally {
    abrindo = false;
    alvo.disabled = false;
  }
});

/** Botão que abre a ficha, para as telas que mostram o personagem. */
export const botaoAbrirFicha = (p, classe = 'link') => (temFicha(p) ? `<button type="button" class="${classe}" data-m="ficha-abrir" data-uid="${p.uid}">Abrir ficha</button>` : '');
