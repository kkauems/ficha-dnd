// Campanhas no aparelho: chaves do localStorage, formato (normalizar), salvar, ler e criar.

import { lerCor } from '../nucleo/cor.js';
import { CONDICOES, novoUid } from '../regras.js';
import { toast } from '../interface.js';
import { M, acoes, novoId } from './estado.js';
import { normalizarMapa } from '../mapa/regras.js';
import { acompanhar } from '../mapa/rascunho.js';
import { guardarMapaDaCena } from './cenas-regras.js';
import { ehProprio, normalizarConteudo, normalizarLista } from '../proprio/formato.js';
import { proprioPorId } from '../proprio/acervo.js';
import { normalizarUsos } from './usos.js';
import { DA_CAMPANHA, fotoSegura, limparIds } from '../nucleo/ids.js';
import { lerFeito, GUARDADAS_FEITO } from '../sessao/feito.js';
import { falha } from '../nucleo/erros.js';

export const CH_INDICE = 'ficha-dnd:campanhas';
export const CH_ATUAL = 'ficha-dnd:campanha';
export const CH_MODO = 'ficha-dnd:modo';
export const chCamp = (id) => `ficha-dnd:c:${id}`;

export function lerJSON(chave) {
  try { return JSON.parse(localStorage.getItem(chave) || 'null'); } catch { return null; }
}
export function gravar(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); return true; } catch (e) {
    toast(falha('salvar', e), 'erro', !M.camp ? {} : { acao: { texto: 'Baixar backup', aoClicar: () => acoes.exportar() } });
    return false;
  }
}
export const indice = () => (Array.isArray(lerJSON(CH_INDICE)) ? lerJSON(CH_INDICE) : []);

export const TIPOS_MUNDO = [['npc', 'NPC', 'NPCs'], ['lugar', 'Lugar', 'Lugares'], ['faccao', 'Facção', 'Facções'], ['missao', 'Missão', 'Missões'], ['gancho', 'Gancho', 'Ganchos']];
export const pjNovo = (x = {}) => ({
  uid: novoUid(), nome: '', jogador: '', classe: '', ca: '', pvMax: '', perc: '', intu: '', inv: '', cd: '', notas: '', atualizado: '', foto: '', cor: '', link: '', ...x,
});

/** O mapa da mesa lembra de que cena veio. */
function mapaDaMesa(m) {
  const mapa = normalizarMapa(m);
  if (mapa && m.cena) mapa.cena = String(m.cena);
  return mapa;
}

export function normalizarCamp(c) {
  limparIds(c, DA_CAMPANHA);
  const txt = (v) => String(v ?? '');
  const lista = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const cb = c.combate || {};
  // O que o Diário guarda sozinho (js/mestre/registro-texto.js).
  const fato = (f) => ({ uid: txt(f.uid) || novoUid(), tipo: f.tipo === 'combate' ? 'combate' : 'rolagem', hora: txt(f.hora), texto: txt(f.texto), xp: Math.max(0, Number(f.xp) || 0) });
  return {
    id: txt(c.id) || novoId(),
    nome: txt(c.nome) || 'Campanha',
    progressao: c.progressao === 'xp' ? 'xp' : 'marcos',
    nivelGrupo: txt(c.nivelGrupo),
    sessoes: lista(c.sessoes).map((x) => ({
      uid: txt(x.uid) || novoUid(), titulo: txt(x.titulo), data: txt(x.data), objetivo: txt(x.objetivo), tesouros: txt(x.tesouros),
      jogada: Boolean(x.jogada),
      cenas: lista(x.cenas).map((c2) => ({
        uid: txt(c2.uid) || novoUid(), t: txt(c2.t), feita: Boolean(c2.feita), notas: txt(c2.notas), encontro: txt(c2.encontro),
        npcs: (Array.isArray(c2.npcs) ? c2.npcs : []).map(txt), // registros do Mundo (uid)
        mapa: normalizarMapa(c2.mapa),
      })),
      encontros: lista(x.encontros).map((e) => ({
        uid: txt(e.uid) || novoUid(), nome: txt(e.nome),
        inimigos: lista(e.inimigos).map((i) => ({ uid: txt(i.uid) || novoUid(), srd: txt(i.srd), nome: txt(i.nome), qtd: Math.max(1, Number(i.qtd) || 1), xp: Number(i.xp) || 0, ca: txt(i.ca), pv: Number(i.pv) || 0, des: Number(i.des) || 0 })),
      })),
    })),
    mundo: lista(c.mundo).map((x) => ({
      uid: txt(x.uid) || novoUid(), tipo: TIPOS_MUNDO.some(([k]) => k === x.tipo) ? x.tipo : 'npc', nome: txt(x.nome), texto: txt(x.texto),
      etiquetas: txt(x.etiquetas), feita: Boolean(x.feita),
    })),
    feito: lerFeito(c.feito).map((x, i) => ({ ...x, p: c.feito?.slice(-GUARDADAS_FEITO).filter((y) => y?.r)[i]?.p === true })),
    diario: lista(c.diario).map((x) => ({ uid: txt(x.uid) || novoUid(), data: txt(x.data), titulo: txt(x.titulo), resumo: txt(x.resumo), xp: txt(x.xp), tesouros: txt(x.tesouros), sessao: txt(x.sessao), fatos: lista(x.fatos).map(fato) })),
    // Fichas dos jogadores ligadas à campanha (js/mestre/convite.js)
    mesa: c.mesa?.sala ? { sala: txt(c.mesa.sala), codigo: txt(c.mesa.codigo), vence: Number(c.mesa.vence) || 0, entrada: c.mesa.entrada !== false, ligacoes: Object.fromEntries(Object.entries(c.mesa.ligacoes || {}).map(([k, v]) => [k, txt(v)])) } : null,
    sessaoAtual: txt(c.sessaoAtual), // sessão mostrada na mesa do computador (vazio: a próxima não jogada)
    proprio: normalizarLista(c.proprio), // monstros próprios que a campanha usa (vão junto no backup)
    pjs: lista(c.pjs).map(({ usos, stat, ...p }) => {
      const pj = pjNovo(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, txt(v)])));
      return { ...pj, cor: lerCor(pj.cor), link: /^[\w-]{20,}$/.test(pj.link) ? pj.link : '', foto: fotoSegura(pj.foto), stat: normalizarConteudo(stat), ...(usos ? { usos: normalizarUsos(usos) } : {}) };
    }),
    combate: {
      rodada: Math.max(1, Number(cb.rodada) || 1),
      vez: cb.vez ? txt(cb.vez) : null,
      ...(cb.aVista ? { aVista: true } : {}), // inimigos à vista dos jogadores antes do combate
      mapa: mapaDaMesa(cb.mapa),
      // O que os jogadores veem. Campanha antiga (sem o campo) começa mostrando o mapa da mesa.
      publicado: mapaDaMesa(cb.publicado === undefined ? cb.mapa : cb.publicado),
      quedas: (Array.isArray(cb.quedas) ? cb.quedas : []).map(txt), // personagens que caíram nesta luta
      derrotados: lista(cb.derrotados).map((x) => ({ nome: txt(x.nome), xp: Number(x.xp) || 0 })), // caídos já tirados da lista
      movidos: lista(cb.movidos).map((m) => ({ uids: (Array.isArray(m.uids) ? m.uids : []).map(txt), depois: txt(m.depois), rodada: Math.max(0, Number(m.rodada) || 0) })).filter((m) => m.uids.length),
      lista: lista(cb.lista).map((x) => ({
        uid: txt(x.uid) || novoUid(), tipo: x.tipo === 'pj' ? 'pj' : 'mon', ref: txt(x.ref), srd: txt(x.srd), nome: txt(x.nome),
        ini: x.ini === '' || x.ini == null || !Number.isFinite(Number(x.ini)) ? '' : Number(x.ini),
        desIni: Number(x.desIni) || 0, ca: txt(x.ca), pv: Number(x.pv) || 0, pvMax: Number(x.pvMax) || 0, xp: Number(x.xp) || 0,
        cond: Array.isArray(x.cond) ? x.cond.filter((k) => CONDICOES.some((cd) => cd.id === k)) : [],
        ordem: Number(x.ordem) || 0,
        aliado: x.tipo !== 'pj' && Boolean(x.aliado), // criatura que luta do lado do grupo
        oculto: Boolean(x.oculto), apelido: txt(x.apelido), // o que os jogadores veem na sessão ao vivo
        ...(x.gastos ? { gastos: Object.fromEntries(Object.entries(x.gastos).map(([k, v]) => [k, Number(v) || 0])) } : {}),
        ...(x.tipo !== 'pj' && normalizarConteudo(x.ed) ? { ed: normalizarConteudo(x.ed) } : {}), // cópia editada no combate
      })),
    },
  };
}

/** Monstros próprios citados no combate e nos encontros: a versão do acervo, ou a que já veio com a campanha. */
function monstrosUsados(c) {
  const ids = [...c.combate.lista, ...c.sessoes.flatMap((s) => s.encontros.flatMap((e) => e.inimigos))].map((x) => x.srd).filter(ehProprio);
  return [...new Set(ids)].map((id) => proprioPorId(id) || c.proprio.find((x) => x.id === id)).filter(Boolean);
}
/** Grava a campanha e avisa quem acompanha (sessão ao vivo, conta Google). */
export function gravarCamp(c) {
  if (!gravar(chCamp(c.id), c)) return false;
  if (!indice().includes(c.id)) gravar(CH_INDICE, [...indice(), c.id]);
  globalThis.dispatchEvent?.(new CustomEvent('campanha-gravada', { detail: c.id }));
  return true;
}
const CH_NA_HORA = 'ficha-dnd:mapa-na-hora';
/** Preferência do aparelho: mandar o mapa aos jogadores a cada mudança, sem confirmar. */
export const envioNaHora = () => globalThis.localStorage?.getItem(CH_NA_HORA) === '1';
export const mudarEnvioNaHora = (sim) => (sim ? localStorage.setItem(CH_NA_HORA, '1') : localStorage.removeItem(CH_NA_HORA));
export function salvarCamp() {
  if (!M.camp) return;
  acompanhar(M.camp.combate, envioNaHora());
  guardarMapaDaCena(M.camp);
  M.camp.proprio = monstrosUsados(M.camp);
  gravarCamp(M.camp);
}
export function apagarCamp(id) {
  localStorage.removeItem(chCamp(id));
  gravar(CH_INDICE, indice().filter((x) => x !== id));
  globalThis.dispatchEvent?.(new CustomEvent('campanha-gravada', { detail: id }));
}
export function lerCamp(id) {
  const c = lerJSON(chCamp(id));
  if (!c || typeof c !== 'object') return null;
  try { return normalizarCamp(c); } catch (e) {
    console.warn('Campanha danificada', id, e); // o resto do app abre; o texto continua guardado
    return null;
  }
}
export function listarCampanhas() {
  return indice().map(lerCamp).filter(Boolean);
}
export function criarCampanha(nome) {
  const c = normalizarCamp({ nome });
  gravarCamp(c);
  return c;
}

/** Salva e redesenha. */
export function mudou() {
  salvarCamp();
  M.ctx.render();
}
