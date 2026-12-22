// O que o mestre entrega na sessão ao vivo: moedas e itens, que o jogador põe na mochila, e cartas e pistas para ler.
// Só contas, sem rede nem tela. Tudo o que chega é conferido aqui antes de entrar na ficha.
import { MOEDAS, bonusVazio, novoUid } from '../regras.js';

const ITENS = 8;
const PISTAS = 10;
export const TEXTO_PISTA = 4000;
const txt = (v, n) => String(v ?? '').slice(0, n);
const inteiro = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v)) || 0));
const curto = (v) => txt(v, 20).replace(/["'<>&`]/g, '');
const numero = (v) => Math.max(-99, Math.min(99, Number(v) || 0));

function lerItem(x) {
  const nome = txt(x?.nome, 100).trim();
  if (!nome) return null;
  const b = x.bonus || {};
  return {
    nome, qtd: inteiro(x.qtd, 999) || 1, peso: Math.max(0, Math.min(9999, Number(x.peso) || 0)), descricao: txt(x.descricao, 1500),
    magico: Boolean(x.magico), sintonia: Boolean(x.sintonia),
    bonus: {
      ...bonusVazio(), ca: numero(b.ca), desloc: numero(b.desloc), ataqueMagia: numero(b.ataqueMagia), cdMagia: numero(b.cdMagia),
      ataque: curto(b.ataque), dano: curto(b.dano), resist: curto(b.resist), alcance: ['todos', 'alguns', 'nenhum'].includes(b.alcance) ? b.alcance : 'todos',
    },
  };
}
/** { moedas, itens } conferidos, ou null se não há nada para entregar. */
export function lerEntrega({ moedas, itens }) {
  const m = Object.fromEntries(MOEDAS.map(({ id }) => [id, inteiro(moedas?.[id], 999999)]));
  const lista = (Array.isArray(itens) ? itens : []).slice(0, ITENS).map(lerItem).filter(Boolean);
  return lista.length || Object.values(m).some(Boolean) ? { moedas: m, itens: lista } : null;
}
/** "50 PO, 3 PP, Poção de cura ×2" */
export const fraseDaEntrega = ({ moedas, itens }) => [
  ...[...MOEDAS].reverse().filter(({ id }) => moedas[id]).map(({ id, nome }) => `${moedas[id]} ${nome}`),
  ...itens.map((x) => `${x.nome}${x.qtd > 1 ? ` ×${x.qtd}` : ''}`),
].join(', ');

/** Divide cada moeda por `n` pessoas, sem trocar uma pela outra: { cada, sobra }. */
export function dividirMoedas(moedas, n) {
  const parte = (fn) => Object.fromEntries(MOEDAS.map(({ id }) => [id, fn(inteiro(moedas[id], 999999))]));
  return { cada: parte((v) => Math.floor(v / n)), sobra: parte((v) => v % n) };
}

/** Põe a entrega na ficha `f`. Não salva. */
export function receberEntrega(f, { moedas, itens }) {
  for (const { id } of MOEDAS) f.moedas[id] = (Number(f.moedas[id]) || 0) + moedas[id];
  for (const x of itens) f.inventario.push({ uid: novoUid(), sintonizado: false, ...structuredClone(x) });
}

/** Carta ou pista: { id, t: título, x: texto, img: tem imagem, em }. A imagem vem à parte, só quando a pessoa abre. */
export function lerPista(p) {
  if (!p || typeof p !== 'object' || !p.id) return null;
  const pista = { id: txt(p.id, 40).replace(/[^\w-]/g, ''), t: txt(p.t, 100).trim() || 'Pista', x: txt(p.x, TEXTO_PISTA), img: Boolean(p.img), em: Number(p.em) || 0 };
  return pista.id && (pista.x || pista.img) ? pista : null;
}
export const lerPistas = (lista) => (Array.isArray(lista) ? lista.map(lerPista).filter(Boolean).slice(-PISTAS) : []);
