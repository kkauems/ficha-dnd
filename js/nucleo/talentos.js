// Talentos (Livro do Jogador, Guia de Xanathar e Caldeirão de Tasha): catálogo em data/talentos.json e as regras de
// adicionar, trocar o bônus escolhido e remover. Cada talento da ficha: { uid, id, atr, pericia, nota }.
// `atr` e `pericia` guardam o que o talento está somando agora, para poder desfazer ao trocar ou remover.
import { carregarDados } from '../dados/carregar.js';
import { novoUid } from '../regras.js';

export const TALENTOS = await carregarDados('talentos');
export const talentoPorId = (id) => TALENTOS.find((t) => t.id === id) || null;
const LIMITE_ATR = 20;

/** Por que o talento não serve para esta ficha (ou '' se serve). Sem raça escolhida, não bloqueia. */
export function bloqueioTalento(t, f) {
  if (!t.racas?.length || !f.racaId || t.racas.includes(f.racaId)) return '';
  return `Requer: ${t.req}.`;
}

export function adicionarTalento(f, id) {
  if (!talentoPorId(id) || f.talentos.some((x) => x.id === id)) return null;
  const x = { uid: novoUid(), id, atr: '', pericia: '', nota: '' };
  f.talentos.push(x);
  if (id === 'phb-vigoroso') mudarPVVigoroso(f, x, 2 * (f.classes || []).reduce((n, c) => n + (Number(c.nivel) || 0), 0));
  return x;
}

/** Escolhe (ou tira, com '') o atributo que o talento aumenta em +1. */
export function definirAtrTalento(f, uid, atr) {
  const x = f.talentos.find((y) => y.uid === uid);
  const t = x && talentoPorId(x.id);
  if (!x || (atr && !t.atr?.includes(atr)) || x.atr === atr) return false;
  if (x.atr) f.atr[x.atr] = (Number(f.atr[x.atr]) || 0) - (x.ganhou ?? 1);
  delete x.ganhou;
  if (atr) {
    const antes = Number(f.atr[atr]) || 0;
    f.atr[atr] = Math.max(antes, Math.min(LIMITE_ATR, antes + 1));
    if (f.atr[atr] === antes) x.ganhou = 0; // já estava no máximo: tirar o talento não pode descontar
  }
  x.atr = atr;
  return true;
}

/** Escolhe (ou tira, com '') a perícia em que o talento dá proficiência. Não mexe em perícia que você já tinha. */
export function definirPericiaTalento(f, uid, pericia) {
  const x = f.talentos.find((y) => y.uid === uid);
  const t = x && talentoPorId(x.id);
  if (!x || (pericia && !t.pericias?.includes(pericia)) || x.pericia === pericia) return false;
  if (x.pericia && f.pericias[x.pericia] === 1) f.pericias[x.pericia] = 0; // especialista fica como está
  x.pericia = '';
  if (pericia && !f.pericias[pericia]) {
    f.pericias[pericia] = 1;
    x.pericia = pericia;
  }
  return true;
}

/** Vigoroso: +2 PV por nível. `x.pv` guarda quanto entrou, para sair o mesmo tanto. */
export function mudarPVVigoroso(f, x, n) {
  if (!f.pv) return;
  x.pv = (x.pv || 0) + n;
  f.pv.max = (Number(f.pv.max) || 0) + n;
  f.pv.atual = (Number(f.pv.atual) || 0) + n;
}

export function removerTalento(f, uid) {
  const vigor = f.talentos.find((y) => y.uid === uid);
  if (vigor?.pv) {
    f.pv.max = Math.max(1, f.pv.max - vigor.pv);
    f.pv.atual = Math.min(f.pv.atual, f.pv.max);
  }
  definirAtrTalento(f, uid, '');
  definirPericiaTalento(f, uid, '');
  f.talentos = f.talentos.filter((y) => y.uid !== uid);
}
