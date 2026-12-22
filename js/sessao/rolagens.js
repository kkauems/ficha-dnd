// Rolagens da sessão ao vivo: o que cada pessoa manda, a leitura do que chega e a lista na tela.
// Só contas e texto, sem rede. Cada pessoa tem um documento com as últimas que a mesa vê e outro com as secretas.
import { esc } from '../nucleo/utilidades.js';

export const LIMITE = 8; // rolagens guardadas em cada documento
const MODOS = { van: 'vantagem', des: 'desvantagem', critico: 'crítico' };
const modo = (m) => (Object.hasOwn(MODOS, m) ? m : '');
const txt = (v, n) => String(v ?? '').slice(0, n);

/** Rolagem no formato que viaja: { id, t: título, v: resultado, d: conta, m: modo, n: 20 | 1 | 0, em } */
export const novaRolagem = (r, em = Date.now()) => ({
  id: em.toString(36) + Math.random().toString(36).slice(2, 6),
  t: txt(r.titulo, 100), v: txt(r.valor, 60), d: txt(r.detalhe, 300), m: modo(r.modo), n: r.natural === 20 || r.natural === 1 ? r.natural : 0, em,
});

/** O texto do documento: só as secretas ou só as da mesa. `s` marca a secreta e nunca viaja. */
export const textoDas = (lista, secretas) => JSON.stringify({ v: 1, r: lista.filter((r) => Boolean(r.s) === secretas).slice(0, LIMITE).map(({ s, ...r }) => r) });

/** Lê o documento de outra pessoa: nada entra sem conferir. */
export function lerRolagens(texto) {
  let o;
  try { o = JSON.parse(texto); } catch { return []; }
  if (!Array.isArray(o?.r)) return [];
  return o.r.filter((r) => r && typeof r === 'object' && r.id).slice(0, LIMITE).map((r) => ({
    id: txt(r.id, 40), t: txt(r.t, 100), v: txt(r.v, 60), d: txt(r.d, 300), m: modo(r.m), n: r.n === 20 || r.n === 1 ? r.n : 0, em: Number(r.em) || 0,
  }));
}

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
/** A lista na tela. eu: a própria conta; rotuloSecreta: como chamar a secreta neste lado. */
export function htmlRolagens(lista, { eu = '', rotuloSecreta = 'secreta', quantas = lista.length } = {}) {
  return `<ul class="sv-rolagens">${lista.slice(0, quantas).map((r) => `
    <li class="${r.n === 20 ? 'nat20' : r.n === 1 ? 'nat1' : ''}">
      <span class="sv-rolou"><b>${esc(r.nome)}</b>${r.conta === eu ? ' <small>você</small>' : ''} ${esc(r.t)}
        <small>${esc([hora(r.hora), MODOS[r.m], r.d].filter(Boolean).join(' · '))}</small></span>
      <span class="sv-saiu"><b>${esc(r.v)}</b>${r.n ? `<small>${r.n} natural</small>` : ''}${r.secreta ? `<small class="sv-secreta">${rotuloSecreta}</small>` : ''}</span>
    </li>`).join('')}</ul>`;
}
