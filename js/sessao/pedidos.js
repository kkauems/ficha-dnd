// Pedidos do mestre a um jogador na sessão ao vivo: teste, dano, cura e PV temporários. Só contas, sem rede nem tela.
// O mestre nunca mexe na ficha: o pedido chega, e é o jogador quem rola ou aplica no aparelho dele.
import { ATRIBUTOS, PERICIAS } from '../regras.js';

const LIMITE = 12; // pedidos sem resposta que cabem no documento de cada jogador
const MODOS = { van: 'com vantagem', des: 'com desvantagem' };
const txt = (v, n) => String(v ?? '').slice(0, n);
const nome = (lista, id) => lista.find((x) => x.id === id)?.nome || '';

/** "pericia:percepcao", "resist:des", "atributo:for" ou "iniciativa" em palavras; '' se não existe. */
export function nomeDoTeste(q) {
  const [tipo, arg] = String(q).split(':');
  if (q === 'iniciativa') return 'Iniciativa';
  if (tipo === 'pericia') return nome(PERICIAS, arg);
  const atributo = nome(ATRIBUTOS, arg);
  if (!atributo) return '';
  return tipo === 'resist' ? `Resistência de ${atributo}` : tipo === 'atributo' ? `Teste de ${atributo}` : '';
}

/** O pedido em uma frase: "Percepção", "28 de dano (fogo)", "8 de cura". */
export function fraseDoPedido(p) {
  if (p.tipo === 'teste') return nomeDoTeste(p.q);
  if (p.tipo === 'dano') return `${p.qtd} de dano${p.dt ? ` (${p.dt})` : ''}`;
  return p.tipo === 'cura' ? `${p.qtd} de cura` : `${p.qtd} PV temporários`;
}
export const detalheDoPedido = (p) => (p.tipo === 'teste' ? [MODOS[p.modo], p.seg && 'só o mestre vê'].filter(Boolean).join(' · ') : '');

/** Confere um pedido, no aparelho do mestre antes de mandar e no do jogador ao chegar. null se não serve. */
export function lerPedido(p) {
  if (!p || typeof p !== 'object' || !p.id) return null;
  const base = { id: txt(p.id, 40), tipo: p.tipo, em: Number(p.em) || 0 };
  if (p.tipo === 'teste') return nomeDoTeste(p.q) ? { ...base, q: String(p.q), modo: Object.hasOwn(MODOS, p.modo) ? p.modo : '', seg: Boolean(p.seg) } : null;
  const qtd = Math.floor(Number(p.qtd));
  if (!['dano', 'cura', 'temp'].includes(p.tipo) || !(qtd >= 1 && qtd <= 9999)) return null;
  return { ...base, qtd, dt: p.tipo === 'dano' ? txt(p.dt, 30) : '' };
}

/** O texto do documento do jogador: só o que lerPedido() conhece. A CD e o nome de quem mais recebeu ficam de fora. */
export const textoDosPedidos = (lista) => JSON.stringify({ v: 1, l: lista.map(lerPedido).filter(Boolean).slice(-LIMITE) });
export function lerPedidos(texto) {
  let o;
  try { o = JSON.parse(texto); } catch { return []; }
  return Array.isArray(o?.l) ? o.l.map(lerPedido).filter(Boolean).slice(-LIMITE) : [];
}

/** Como o mestre lê a resposta. passou: true, false ou null (sem CD, ou não é teste). resp: { f, v, n, k } ou undefined. */
export function resultadoDoPedido({ tipo, cd, resp }) {
  if (!resp) return { texto: 'esperando', valor: '', passou: null };
  if (resp.f === 'nao') return { texto: tipo === 'teste' ? 'não rolou' : 'não aplicou', valor: '', passou: null };
  if (tipo !== 'teste') return { texto: tipo === 'dano' ? 'levou' : 'recebeu', valor: resp.v, passou: null };
  const passou = cd > 0 && Number.isFinite(Number(resp.v)) ? Number(resp.v) >= cd : null;
  const partes = [passou === null ? '' : passou ? 'passou' : 'não passou', resp.n ? `${resp.n} natural` : '', resp.k > 1 ? `${resp.k}ª rolagem` : ''];
  return { texto: partes.filter(Boolean).join(', '), valor: resp.v, passou };
}
