// Recado secreto do jogador para o mestre: formato e conferência. Sem rede nem tela. Vai no documento que só o mestre
// lê (segredos/{uid}), junto das rolagens secretas; o "lido" volta nos avisos do próprio jogador.

export const LIMITE_RECADOS = 5; // os últimos de cada pessoa que ficam no documento
export const TAMANHO_RECADO = 400;
const txt = (v, n) => String(v ?? '').slice(0, n);

/** { id, t: texto, em } ou null se está vazio. */
export function lerRecado(r) {
  if (!r || typeof r !== 'object' || !r.id) return null;
  const t = txt(r.t, TAMANHO_RECADO).trim();
  return t ? { id: txt(r.id, 40), t, em: Number(r.em) || 0 } : null;
}
export const novoRecado = (t, em = Date.now()) => lerRecado({ id: `m${em.toString(36)}${Math.random().toString(36).slice(2, 6)}`, t, em });

/** Os recados no documento de um jogador, do mais novo para o mais antigo. */
export function lerRecados(texto) {
  let o;
  try { o = JSON.parse(texto); } catch { return []; }
  return Array.isArray(o?.m) ? o.m.map(lerRecado).filter(Boolean).slice(0, LIMITE_RECADOS) : [];
}
