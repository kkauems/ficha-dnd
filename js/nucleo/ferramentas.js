// Proficiências em ferramentas (Guia de Xanathar, etapa X7): catálogo em data/ferramentas.json e as regras.
// Cada ferramenta da ficha: { uid, id, nivel (1 proficiente, 2 especialista), atr, nota }. `atr` vazio usa o atributo sugerido.
import { carregarDados } from '../dados/carregar.js';
import { novoUid, modificador, bonusProficiencia } from '../regras.js';

export const FERRAMENTAS = await carregarDados('ferramentas');
export const ferramentaPorId = (id) => FERRAMENTAS.find((t) => t.id === id) || null;

export function adicionarFerramenta(f, id) {
  if (!ferramentaPorId(id) || f.ferramentas.some((x) => x.id === id)) return null;
  const x = { uid: novoUid(), id, nivel: 1, atr: '', nota: '' };
  f.ferramentas.push(x);
  return x;
}

/** Atributo usado no teste: o escolhido na ficha ou o sugerido pelo catálogo. */
export const atrDaFerramenta = (x) => x.atr || ferramentaPorId(x.id)?.atr.toLowerCase() || 'int';

/** Bônus do teste: modificador do atributo + proficiência (dobro se especialista). `nivelTotal` vem de quem chama. */
export function bonusFerramenta(f, x, nivelTotal) {
  return modificador(f.atr[atrDaFerramenta(x)]) + x.nivel * bonusProficiencia(nivelTotal);
}

/** Alterna entre proficiente e especialista. */
export function alternarEspecialista(f, uid) {
  const x = f.ferramentas.find((y) => y.uid === uid);
  if (!x) return false;
  x.nivel = x.nivel === 2 ? 1 : 2;
  return true;
}

export function removerFerramenta(f, uid) {
  const i = f.ferramentas.findIndex((y) => y.uid === uid);
  if (i >= 0) f.ferramentas.splice(i, 1);
  return i >= 0;
}
