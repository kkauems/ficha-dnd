// O turno no aparelho do jogador: guarda o que já foi usado na vez atual (sobrevive a fechar o app).
import { ficha } from '../nucleo/estado.js';
import { deslocEfetivo } from '../combate/efeitos-ativos.js';
import { S } from './jogador.js';
import { minhaVez } from './publico.js';
import { acoesEnviadas, chegouAoServidor, mandarAcao } from './acoes-jogador.js';
import { andado, metrosDe, nomeComum, turnoNovo, emMetros } from './turno.js';

const CHAVE = 'ficha-dnd:turno';
let turno = null;

/** O combatente desta pessoa na ordem do mestre, só durante o combate. */
export const meu = () => (S.fase === 'dentro' && S.mesa?.emCombate && ficha.id === S.dados.ficha ? S.mesa.lista.find((x) => x.conta && x.conta === S.conta) : null);
export const minhaAgora = () => Boolean(meu()) && minhaVez(S.mesa, S.conta) === 'agora';

/** O turno da vez atual desta pessoa. Fora da vez, continua o último (a reação só volta na próxima vez). */
export function turnoAtual() {
  if (!turno) {
    try { turno = JSON.parse(localStorage.getItem(CHAVE)); } catch { /* recomeça */ }
    turno ||= turnoNovo('');
  }
  const chave = minhaAgora() ? `${S.dados.sala}:${S.mesa.rodada}:${S.mesa.vez}` : '';
  if (chave && turno.chave !== chave) mudarTurno(turnoNovo(chave));
  return turno;
}
export function mudarTurno(parcial) {
  turno = { ...(turno || turnoNovo('')), ...parcial };
  localStorage.setItem(CHAVE, JSON.stringify(turno));
}

/** Movimento total e o que falta, em metros. Disparada dobra. */
export function movimentoDoTurno() {
  const t = turnoAtual();
  const total = metrosDe(deslocEfetivo()) * (t.disparada ? 2 : 1);
  const foi = andado(acoesEnviadas(), S.mesa.rodada, meu()?.id, t.manual);
  return { total, resta: Math.max(0, total - foi), foi };
}

export const mover = (casa, passos) => mandarAcao({ tipo: 'mover', alvo: meu().id, alvoNome: meu().nome, nome: 'Mover', casa, passos, rodada: S.mesa.rodada });
/** O mapa como a pessoa o vê: a própria peça já na casa que ela pediu. */
export function comPendente(mapa) {
  const casa = estadoDoMovimento()?.casa;
  const p = casa && mapa.pecas[meu().id];
  return p ? { ...mapa, pecas: { ...mapa.pecas, [meu().id]: [casa[0], casa[1], p[2]] } } : mapa;
}

const DEMORA = 8000;
/**
 * O último "Mover" desta vez: { casa (só enquanto o mestre não responde), aviso }. `aviso` é o que a pessoa precisa
 * saber: esperando, por que demora ou por que o mestre não moveu. null quando andou normalmente.
 */
export function estadoDoMovimento(agora = Date.now()) {
  if (!minhaAgora()) return null;
  const a = acoesEnviadas().find((x) => x.tipo === 'mover' && x.rodada === S.mesa.rodada && x.alvo === meu().id);
  if (!a || (a.res && !a.res.startsWith('Não'))) return null;
  if (a.res) return { casa: null, aviso: a.res };
  const tarde = agora - a.em >= DEMORA;
  let aviso = 'Esperando o app do mestre mover sua peça.';
  if (tarde) aviso = chegouAoServidor(a.id)
    ? 'O mestre ainda não recebeu o movimento. O app dele precisa estar aberto, no modo mestre, e atualizado.'
    : 'O movimento ainda não saiu do seu aparelho. Confira a internet.';
  return { casa: a.casa, aviso };
}

/** Uma frase do que foi feito no turno, para o mestre. */
export function resumoDoTurno() {
  const t = turnoAtual();
  const { foi } = movimentoDoTurno();
  return [t.acao && (nomeComum(t.acao) || t.acao), t.bonus && 'ação bônus', t.reacao && 'reação', foi && `andou ${emMetros(foi)}`].filter(Boolean).join(', ') || 'sem ações marcadas';
}

export function terminarTurno() {
  const x = meu();
  if (!x || !minhaAgora()) return false;
  const a = mandarAcao({ tipo: 'fim', alvo: x.id, alvoNome: x.nome, nome: resumoDoTurno(), rodada: S.mesa.rodada });
  mudarTurno({ fim: a.id });
  return true;
}
