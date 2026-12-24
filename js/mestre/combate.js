// Combate do modo mestre: ordem de iniciativa, turnos e rodadas, grupo e inimigos na lista.

import { pontoCor } from '../nucleo/cor.js';
import { CONDICOES, novoUid } from '../regras.js';
import { toast } from '../interface.js';
import { ic } from '../icones.js';
import { sinal, sinalPV } from '../nucleo/sinais.js';
import { esc, M, pjPorUid, combPorUid, acao, editor, desenhos } from './estado.js';
import { mudou } from './dados.js';
import { desfazivel } from './desfazer.js';
import { ordenados, fora, entradas, entradaDe, baseDoNome, definirIniciativa } from './entradas.js';
import { cartaoAoVivo, linhaAoVivo } from './cartao-sessao.js';
import { cartaoRolagens } from './ao-vivo-rolagens.js';
import { cartaoRoteiro } from './roteiro.js';
import { cartaoAgora } from './agora.js';
import { cartaoAcoes } from './ao-vivo-acoes.js';
import { cartaoRecados } from './ao-vivo-recados.js';
import { cartaoFeito } from './feito.js';
import { marcaDeTroca, linkVoltarOrdem } from './ordem.js';
import { esquecer } from './movimentos.js';

export { ordenados, fora };

function linhaComb(x, vez) {
  const pj = x.tipo === 'pj' ? pjPorUid(x.ref) : null;
  const vivo = pj && M.aoVivo?.(x.ref); // da ficha do jogador, se ele entrou na sessão
  const ca = vivo?.ca || (pj ? pj.ca : x.ca);
  const info = x.tipo === 'pj'
    ? [ca && `CA ${esc(ca)}`, vivo && linhaAoVivo(vivo), pj?.perc && `Perc. ${esc(pj.perc)}`].filter(Boolean).join(' · ') || 'Personagem'
    : [x.aliado && 'Aliado', ca && `CA ${esc(ca)}`, x.pvMax ? `PV <b class="${x.pv <= 0 ? 'zero' : x.pv <= x.pvMax / 2 ? 'meio' : ''}">${x.pv}</b>/${x.pvMax}` : ''].filter(Boolean).join(' · ');
  const conds = [...new Set([...x.cond, ...(vivo?.cond || [])])].map((k) => CONDICOES.find((c) => c.id === k)).filter(Boolean)
    .map((c) => `<button type="button" class="tag todas m-cond" data-m="regra" data-id="${c.id}">${c.nome}</button>`).join('');
  return `
    <li class="m-comb ${vez ? 'vez' : ''} ${fora(x) ? 'fora' : ''}" data-uid="${x.uid}">
      <input class="m-ini" type="number" inputmode="numeric" data-m-ini="${x.uid}" value="${x.ini}" placeholder="–" aria-label="Iniciativa de ${esc(x.nome)}">
      <button type="button" class="m-info" data-m="painel" data-uid="${x.uid}">
        <b>${vez ? '<span class="m-seta" aria-hidden="true">▶</span> ' : ''}${pontoCor(pj?.cor)}${esc(x.nome)}</b>${vez ? sinal('Na vez', 'sinal-vez') : ''}
        <small>${info}${fora(x) ? ' · fora de combate' : ''}${x.oculto ? ' · escondido' : ''}</small>${marcaDeTroca(x.uid) ? `<small>${marcaDeTroca(x.uid)}</small>` : ''}${x.tipo === 'mon' && !fora(x) ? sinalPV(x.pv, x.pvMax) : ''}
      </button>
      <span class="m-abrir" aria-hidden="true">›</span>
      ${conds ? `<div class="m-conds">${conds}</div>` : ''}
    </li>`;
}

function abaCombate() {
  const cb = M.camp.combate;
  const lista = ordenados();
  const vez = cb.vez && combPorUid(cb.vez);
  const monsSemIni = lista.filter((x) => x.ini === '' && x.tipo === 'mon');
  const comAliado = monsSemIni.some((x) => x.aliado);
  return `
    ${cartaoAgora()}
    ${cartaoRecados()}
    ${cartaoAcoes()}
    ${cartaoFeito()}
    ${lista.length ? `<section class="cartao">
      <h2>Ordem de iniciativa <small>${lista.length}</small></h2>
      <ol class="m-ordem">${lista.map((x) => linhaComb(x, vez && x.uid === vez.uid)).join('')}</ol>
      ${vez && monsSemIni.length ? `<button type="button" class="link m-rolar" data-m="rolar-ini">${ic('dado')} Rolar no app a iniciativa ${comAliado ? 'de quem está' : monsSemIni.length === 1 ? 'do inimigo' : `dos ${monsSemIni.length} inimigos`} sem número</button>` : ''}
      <div class="botoes">
        <button type="button" class="botao" data-m="add-grupo" ${M.camp.pjs.length ? '' : 'disabled'}>+ Grupo</button>
        <button type="button" class="botao" data-m="add-monstro">+ Criatura</button>
      </div>
      <div class="m-links">
        ${linkVoltarOrdem()}
        <button type="button" class="link" data-m="limpar-ini">Apagar iniciativas</button>
        <button type="button" class="link perigo" data-m="encerrar">Encerrar combate</button>
      </div>
    </section>` : ''}
    ${cartaoRolagens()}
    ${cartaoAoVivo()}
    ${cartaoRoteiro()}`;
}

export function adicionarGrupo(silencio = false) {
  const cb = M.camp.combate;
  const ja = new Set(cb.lista.filter((x) => x.tipo === 'pj').map((x) => x.ref));
  const novos = M.camp.pjs.filter((p) => !ja.has(p.uid));
  if (!novos.length) return silencio ? null : toast('O grupo inteiro já está no combate', 'info', { essencial: true });
  for (const p of novos) cb.lista.push({ uid: novoUid(), tipo: 'pj', ref: p.uid, srd: '', nome: p.nome || 'Sem nome', ini: '', desIni: 0, ca: '', pv: 0, pvMax: 0, cond: [], ordem: proximaOrdem() });
  if (!silencio) toast(`${novos.length === 1 ? '1 personagem entrou' : `${novos.length} personagens entraram`} no combate`, 'sucesso');
}
const proximaOrdem = () => Math.max(0, ...M.camp.combate.lista.map((x) => x.ordem)) + 1;

export function adicionarMonstros({ nome, ca, pv, des = 0, srd = '', xp = 0 }, qtd, aliado = false) {
  const cb = M.camp.combate;
  const base = nome.trim() || (aliado ? 'Aliado' : 'Inimigo');
  const iguais = cb.lista.filter((x) => x.tipo === 'mon' && baseDoNome(x.nome) === base);
  // Conta a partir do maior número em uso: quem saiu do combate não deixa o nome repetir.
  const ultimo = Math.max(iguais.length, ...iguais.map((x) => Number(x.nome.slice(base.length)) || 0));
  const numerar = qtd > 1 || iguais.length > 0;
  for (let k = 1; k <= qtd; k++) {
    cb.lista.push({
      uid: novoUid(), tipo: 'mon', ref: '', srd, nome: numerar ? `${base} ${ultimo + k}` : base, ini: '', desIni: Number(des) || 0,
      ca: String(ca ?? ''), pv: Number(pv) || 0, pvMax: Number(pv) || 0, xp: aliado ? 0 : Number(xp) || 0, aliado, cond: [], ordem: proximaOrdem(),
    });
  }
  toast(`${qtd > 1 ? `${qtd}× ` : ''}${base} no combate`, 'sucesso');
}

/** Passa a vez. `emGrupo` (mesa do computador): inimigos iguais com a mesma iniciativa jogam juntos. */
export function proximoTurno(passo, emGrupo = false) {
  const cb = M.camp.combate;
  const daVez = (x) => x.uid === cb.vez;
  // Cada rodada tem a sua ordem, por causa das trocas que valem só numa.
  const vezesDe = (rodada) => (emGrupo ? entradas(rodada).map((e) => e.membros) : ordenados(rodada).map((x) => [x]))
    .filter((m) => m.some((x) => !fora(x) || daVez(x)));
  let vezes = vezesDe(cb.rodada);
  if (!vezes.length) return;
  let i = vezes.findIndex((m) => m.some(daVez));
  if (i < 0) i = passo > 0 ? -1 : 0;
  let j = i + passo;
  if (j >= vezes.length) { j = 0; cb.rodada += 1; vezes = vezesDe(cb.rodada); toast(`Rodada ${cb.rodada}`, 'info'); }
  if (j < 0) {
    if (cb.rodada <= 1) return;
    cb.rodada -= 1;
    vezes = vezesDe(cb.rodada);
    j = vezes.length - 1;
  }
  // Quem caiu no turno anterior não ganha a vez.
  const alvo = vezes[j]?.find((x) => !fora(x));
  if (alvo) cb.vez = alvo.uid;
}

/** Tira um combatente; se era a vez dele, passa antes (senão o combate voltaria à rodada 1). */
export function tirarDoCombate(uid, emGrupo = false) {
  const cb = M.camp.combate;
  // Na mesa do computador, a vez continua com o grupo se ainda houver alguém dele de pé.
  const irmao = emGrupo && cb.vez === uid && entradaDe(uid).membros.find((x) => x.uid !== uid && !fora(x));
  if (irmao) cb.vez = irmao.uid;
  else if (cb.vez === uid) proximoTurno(1, emGrupo);
  if (cb.movidos?.length) {
    const ordem = ordenados();
    cb.movidos = esquecer(cb.movidos, uid, ordem[ordem.findIndex((x) => x.uid === uid) - 1]?.uid || '');
  }
  cb.lista = cb.lista.filter((x) => x.uid !== uid);
  if (cb.vez === uid) cb.vez = null;
}

/** Tira todos do combate. O botão Encerrar, que antes leva a luta ao Diário, fica em js/mestre/registro.js. */
export function esvaziarCombate() {
  const { mapa, publicado } = M.camp.combate;
  M.camp.combate = { rodada: 1, vez: null, mapa: mapa ? { ...mapa, pecas: {} } : null, publicado: publicado ? { ...publicado, pecas: {} } : null, lista: [], quedas: [], derrotados: [] }; // o mapa e a névoa ficam
  M.sel = null;
  M.area = null;
}

/** Rola a iniciativa dos inimigos sem número. `emGrupo`: um número só para os iguais. */
export function rolarIniciativas(emGrupo = false, rolar = d20) {
  const sem = M.camp.combate.lista.filter((x) => x.tipo === 'mon' && x.ini === '');
  const grupos = emGrupo ? entradas().filter((e) => e.membros[0].tipo === 'mon' && e.ini === '').map((e) => e.membros) : sem.map((x) => [x]);
  for (const membros of grupos) definirIniciativa(membros.map((x) => x.uid), rolar() + (Number(membros[0].desIni) || 0));
  if (sem.length) toast(`Iniciativa rolada para ${sem.length === 1 ? '1 inimigo' : `${sem.length} inimigos`}`, 'sucesso');
}
function d20() {
  const v = new Uint32Array(1);
  crypto.getRandomValues(v);
  return (v[0] % 20) + 1;
}

desenhos.combate = abaCombate;

acao('add-grupo', () => { adicionarGrupo(); mudou(); });
acao('rolar-ini', () => { rolarIniciativas(M.larga); mudou(); });
acao('comecar', () => {
  M.sel = null;
  M.camp.combate.rodada = 1; // antes de ordenar: há trocas de ordem que valem só numa rodada
  const lista = ordenados();
  M.camp.combate.vez = (lista.find((x) => !fora(x)) || lista[0])?.uid || null;
  delete M.camp.combate.aVista; // começado o combate, todos aparecem de qualquer forma
  mudou();
});
acao('proximo', () => { M.sel = null; proximoTurno(1, M.larga); mudou(); });
acao('voltar-turno', () => { M.sel = null; proximoTurno(-1, M.larga); mudou(); });
acao('limpar-ini', () => {
  desfazivel('Iniciativas apagadas', () => M.camp, 'combate', () => {
    for (const x of M.camp.combate.lista) x.ini = '';
    M.camp.combate.movidos = [];
    M.camp.combate.vez = null;
  });
});

editor((el, ev) => {
  if (!(el.dataset?.mIni && ev.type === 'change')) return false;
  const x = combPorUid(el.dataset.mIni);
  if (!x) return true;
  // Na mesa do computador, o campo do grupo vale para todos os membros.
  definirIniciativa(el.dataset.uids ? el.dataset.uids.split(' ') : [x.uid], el.value);
  mudou();
  return true;
});
