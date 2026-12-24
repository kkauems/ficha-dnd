// Rolagens da sessão ao vivo: o que cada pessoa manda, a leitura do que chega e a lista na tela.
// Só contas e texto, sem rede. Cada pessoa tem um documento com as últimas que a mesa vê e outro com as secretas.
import { esc } from '../nucleo/utilidades.js';

export const LIMITE = 8; // rolagens guardadas em cada documento
const MODOS = { van: 'vantagem', des: 'desvantagem', critico: 'crítico' };
const modo = (m) => (Object.hasOwn(MODOS, m) ? m : '');
const natural = (n) => (n === 20 || n === 1 ? n : 0);
const txt = (v, n) => String(v ?? '').slice(0, n);

/** Rolagem no formato que viaja: { id, t: título, v: resultado, d: conta, m: modo, n: 20 | 1 | 0, em, p: pedido do mestre que ela responde } */
export const novaRolagem = (r, em = Date.now()) => ({
  id: em.toString(36) + Math.random().toString(36).slice(2, 6),
  t: txt(r.titulo, 100), v: txt(r.valor, 60), d: txt(r.detalhe, 300), m: modo(r.modo), n: natural(r.natural), em, ...(r.pedido ? { p: txt(r.pedido, 40) } : {}),
});

/** O texto do documento: só as secretas (com as respostas aos pedidos do mestre, as ações com alvo e os recados) ou só as da mesa. `s` marca a secreta e nunca viaja. */
export const textoDas = (lista, secretas, respostas = [], acoes = [], recados = []) => JSON.stringify({
  v: 1, r: lista.filter((r) => Boolean(r.s) === secretas).slice(0, LIMITE).map(({ s, ...r }) => r), ...(secretas && respostas.length ? { p: respostas } : {}), ...(secretas && acoes.length ? { a: acoes } : {}), ...(secretas && recados.length ? { m: recados } : {}),
});

function linhasDe(texto, campo) {
  let o;
  try { o = JSON.parse(texto); } catch { return []; }
  return Array.isArray(o?.[campo]) ? o[campo].filter((r) => r && typeof r === 'object' && r.id) : [];
}
/** Lê o documento de outra pessoa: nada entra sem conferir. */
export function lerRolagens(texto) {
  return linhasDe(texto, 'r').slice(0, LIMITE).map((r) => ({
    id: txt(r.id, 40), t: txt(r.t, 100), v: txt(r.v, 60), d: txt(r.d, 300), m: modo(r.m), n: natural(r.n), em: Number(r.em) || 0, p: txt(r.p, 40),
  }));
}
/** As respostas aos pedidos: { id, f: 'sim' | 'nao', v: valor, n: natural, k: quantas vezes rolou } */
export const lerRespostas = (texto) => linhasDe(texto, 'p').slice(0, 40).map((r) => ({
  id: txt(r.id, 40), f: r.f === 'nao' ? 'nao' : 'sim', v: txt(r.v, 60), n: natural(r.n), k: Math.max(1, Math.min(99, Math.floor(Number(r.k)) || 1)),
}));

/**
 * Junta as rolagens de todos, da mais nova para a mais antiga. A hora é a de chegada neste aparelho (`vistas`:
 * id → hora), porque o relógio dos outros pode estar errado; nas que já estavam lá ao entrar, vale a de quem rolou.
 * pessoas: [{ conta, nome, secreta, r: [rolagens] }]
 */
export function juntarRolagens(pessoas, vistas, { agora = Date.now(), primeira = false } = {}) {
  const lista = [];
  const ids = new Set();
  for (const { r: rolagens, ...quem } of pessoas) {
    for (const r of rolagens) {
      if (ids.has(r.id)) continue; // trocou de secreta para a mesa: por um instante está nos dois documentos
      ids.add(r.id);
      if (!vistas.has(r.id)) vistas.set(r.id, primeira ? Math.min(r.em, agora) : agora);
      lista.push({ ...r, ...quem, hora: vistas.get(r.id) });
    }
  }
  return lista.sort((a, b) => b.hora - a.hora || b.em - a.em);
}

/** "Lia: Percepção (SAB), 18", para o aviso e o leitor de tela. */
export const fraseDa = (r) => `${r.nome}: ${r.t}, ${r.v}${r.n ? `, ${r.n} natural` : ''}`;

const hora = (ms) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
/** Uma linha da lista. eu: a própria conta; rotuloSecreta: como chamar a secreta neste lado. */
export const linhaDaRolagem = (r, { eu = '', rotuloSecreta = 'secreta' } = {}) => `
    <li class="${r.n === 20 ? 'nat20' : r.n === 1 ? 'nat1' : ''}">
      <span class="sv-rolou"><b>${esc(r.nome)}</b>${r.conta === eu ? ' <small>você</small>' : ''} ${esc(r.t)}
        <small>${esc([hora(r.hora), MODOS[r.m], r.d].filter(Boolean).join(' · '))}</small></span>
      <span class="sv-saiu"><b>${esc(r.v)}</b>${r.n ? `<small>${r.n} natural</small>` : ''}${r.secreta ? `<small class="sv-secreta">${rotuloSecreta}</small>` : ''}</span>
    </li>`;
export const htmlRolagens = (lista, op = {}) => `<ul class="sv-rolagens">${lista.map((r) => linhaDaRolagem(r, op)).join('')}</ul>`;
