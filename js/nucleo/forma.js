// Forma Selvagem (Livro do Jogador 2014): quem pode, quais feras servem e o que acontece com os PV.
// Só contas, sem tela. A forma atual fica em `ficha.forma`; os PV da fera são separados dos do druida.

const ELEMENTAIS = ['air-elemental', 'earth-elemental', 'fire-elemental', 'water-elemental'];
const num = (v) => Number(v) || 0;

/** Limites do druida desta ficha, ou null se ele ainda não tem a Forma Selvagem (nível 2). */
export function limitesForma(ficha) {
  const c = ficha.classes.find((x) => x.classe === 'druida' && num(x.nivel) >= 2);
  if (!c) return null;
  const nivel = num(c.nivel);
  const lua = c.subclasse === 'lua';
  const ndMax = lua ? (nivel >= 6 ? Math.floor(nivel / 3) : 1) : nivel >= 8 ? 1 : nivel >= 4 ? 0.5 : 0.25;
  return { classe: c, nivel, lua, ndMax, nado: nivel >= 4, voo: nivel >= 8, elementais: lua && nivel >= 10, horas: Math.floor(nivel / 2) };
}

/** A criatura (formato de data/monstros-fichas.json) cabe nos limites? Devolve '' ou o motivo. */
export function motivoForma(cr, lim) {
  if (ELEMENTAIS.includes(cr.id)) return lim.elementais ? '' : 'Só Círculo da Lua a partir do nível 10.';
  if (cr.tipo !== 'besta' && cr.tipo !== 'beast') return 'Só bestas.';
  if (num(cr.nd) > lim.ndMax) return 'Nível de desafio acima do seu.';
  if (!lim.voo && /\b(voo|voa|fly)/i.test(cr.desloc || '')) return 'Voo só a partir do nível 8.';
  if (!lim.nado && /(nata|swim)/i.test(cr.desloc || '')) return 'Natação só a partir do nível 4.';
  return '';
}

export const ehElemental = (id) => ELEMENTAIS.includes(id);

/** Na forma, FOR, DES e CON são da fera: quanto o bônus de uma rolagem desse atributo muda. */
export function ajusteForma(ficha, atr) {
  if (!ficha.forma || !['for', 'des', 'con'].includes(atr)) return 0;
  const mod = (v) => Math.floor((num(v) - 10) / 2);
  return mod(ficha.forma.atr[atr]) - mod(ficha.atr[atr] || 10);
}

/** Foto da criatura guardada na ficha: a tela se desenha sem esperar os dados dos monstros. */
export function criarForma(cr) {
  const acoes = [...(cr.acoes || [])].filter((a) => (a.acerto ?? null) !== null || a.dano)
    .map((a) => ({ n: a.n, acerto: num(a.acerto), dano: a.dano || '', tipo: a.tipo || '', ...((a.acerto ?? null) === null ? { semAcerto: true } : {}) }));
  return {
    id: cr.id, nome: cr.nome, ca: num(cr.ca), pv: num(cr.pv), pvMax: num(cr.pv), desloc: cr.desloc || '',
    atr: { ...cr.atr }, sentidos: [cr.sentidos, cr.pericias].filter(Boolean).join(' · '), acoes,
  };
}

/** Confere o que vem do arquivo salvo ou de outro aparelho. */
export function normalizarForma(x) {
  if (!x || typeof x !== 'object' || !x.id || !(num(x.pvMax) > 0)) return null;
  const txt = (v) => String(v ?? '');
  const pvMax = Math.min(9999, num(x.pvMax));
  return {
    id: txt(x.id), nome: txt(x.nome), ca: num(x.ca), pvMax, pv: Math.max(1, Math.min(pvMax, num(x.pv))), desloc: txt(x.desloc),
    atr: Object.fromEntries(['for', 'des', 'con', 'int', 'sab', 'car'].map((a) => [a, num(x.atr?.[a]) || 10])),
    sentidos: txt(x.sentidos),
    acoes: (Array.isArray(x.acoes) ? x.acoes : []).filter((a) => a && typeof a === 'object')
      .map((a) => ({ n: txt(a.n), acerto: num(a.acerto), dano: txt(a.dano), tipo: txt(a.tipo), ...(a.semAcerto ? { semAcerto: true } : {}) })),
  };
}

/**
 * Dano na forma (já sem os PV temporários). Os PV da fera absorvem; a 0 o druida volta ao normal e
 * o que sobrou passa para ele. Muda `ficha.forma` e devolve o excesso.
 */
export function danoNaForma(ficha, qtd) {
  const f = ficha.forma;
  const absorvido = Math.min(f.pv, qtd);
  f.pv -= absorvido;
  if (f.pv <= 0) ficha.forma = null;
  return qtd - absorvido;
}
