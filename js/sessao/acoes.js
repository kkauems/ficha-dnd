// Ações com alvo na sessão ao vivo (ataque num inimigo ou em outro personagem): formato que viaja e contas.
// Sem rede nem tela. A ação vai no documento que só o mestre lê; o resultado volta junto dos pedidos.
// Os números podem vir do app ou do dado da mesa, e nenhum é obrigatório: sem eles, o mestre decide na conversa.

import { CONDICOES } from '../regras.js';

const TIPOS = ['cura', 'cond', 'aviso', 'mover', 'fim'];
export const LIMITE_ACOES = 20; // uma por alvo: magia de área manda várias // ações guardadas no documento de cada jogador
const txt = (v, n) => String(v ?? '').slice(0, n);
/** Número digitado ou rolado, ou null se ficou em branco. */
export const numeroOuNada = (v) => {
  const n = Math.floor(Number(v));
  return v === '' || v === null || v === undefined || !Number.isFinite(n) ? null : Math.max(-99, Math.min(9999, n));
};

/** Confere uma ação { id, tipo ('' dano, 'cura', 'cond', 'aviso', 'mover' ou 'fim' de turno), rodada, casa e passos (mover),
 * qtd (cura), cond (condição), cd e atr (dano com teste de resistência), alvo, alvoNome, nome, acerto, natural, dano, dt, certo (acerta sem rolar), em }. null se não serve. */
export function lerAcao(a) {
  if (!a || typeof a !== 'object' || !a.id || !a.alvo || !a.nome) return null;
  const dano = numeroOuNada(a.dano);
  const tipo = TIPOS.includes(a.tipo) ? a.tipo : '';
  if (tipo === 'cond' && !CONDICOES.some((c) => c.id === a.cond)) return null;
  const cd = Math.floor(Number(a.cd)) || 0;
  const casa = Array.isArray(a.casa) ? a.casa.slice(0, 2).map((v) => Math.max(0, Math.min(99, Math.floor(Number(v)) || 0))) : [];
  if (tipo === 'mover' && casa.length < 2) return null;
  return {
    ...(tipo ? { tipo, rodada: Math.max(1, Math.floor(Number(a.rodada)) || 1) } : {}),
    ...(tipo === 'cura' ? { qtd: Math.max(0, numeroOuNada(a.qtd) || 0) } : {}),
    ...(tipo === 'cond' ? { cond: String(a.cond) } : {}),
    ...(!tipo && cd > 0 ? { cd: Math.min(99, cd), atr: txt(a.atr, 3) } : {}),
    ...(tipo === 'mover' ? { casa, passos: Math.max(0, Math.min(99, Math.floor(Number(a.passos)) || 0)) } : {}),
    id: txt(a.id, 40), alvo: txt(a.alvo, 40), alvoNome: txt(a.alvoNome, 80), nome: txt(a.nome, 80),
    acerto: numeroOuNada(a.acerto), natural: a.natural === 20 || a.natural === 1 ? a.natural : 0,
    dano: dano === null ? null : Math.max(0, dano), dt: txt(a.dt, 30), certo: Boolean(a.certo), em: Number(a.em) || 0,
  };
}
export const novaAcao = (a, em = Date.now()) => lerAcao({ ...a, id: `a${em.toString(36)}${Math.random().toString(36).slice(2, 6)}`, em });

/** As ações no documento de um jogador. */
export function lerAcoes(texto) {
  let o;
  try { o = JSON.parse(texto); } catch { return []; }
  return Array.isArray(o?.a) ? o.a.map(lerAcao).filter(Boolean).slice(0, LIMITE_ACOES) : [];
}

/**
 * Junta uma ação à lista que o mestre lembra. O limite é por jogador e maior que o que cabe no documento
 * dele: se fosse um limite único, com a mesa cheia uma ação resolvida sairia da memória e voltaria como nova.
 */
export function juntarAcao(lista, nova) {
  const tudo = [...lista, nova];
  let sobra = tudo.filter((x) => x.conta === nova.conta).length - LIMITE_ACOES * 2;
  return sobra > 0 ? tudo.filter((x) => x.conta !== nova.conta || sobra-- <= 0) : tudo;
}

/** 'acertou', 'errou' ou null quando falta número ou CA para saber. 20 natural sempre acerta e 1 sempre erra. */
export function julgarAtaque(a, ca) {
  if (a.natural === 1) return 'errou';
  if (a.natural === 20 || a.certo) return 'acertou';
  const alvo = Math.floor(Number(ca));
  if (a.acerto === null || !(alvo > 0)) return null;
  return a.acerto >= alvo ? 'acertou' : 'errou';
}

/** O que volta ao jogador: [{ id, t: frase }]. Não leva CA nem PV do alvo. */
export const lerResultados = (lista) => (Array.isArray(lista) ? lista : [])
  .filter((r) => r && typeof r === 'object' && r.id).slice(-12).map((r) => ({ id: txt(r.id, 40), t: txt(r.t, 80) }));
