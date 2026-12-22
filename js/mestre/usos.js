// Contadores de usos, opcionais, que só o mestre vê. Nas criaturas, cada traço ou ação pode ter `usos`
// (na ficha dela) e cada combatente conta o que gastou (x.gastos). Nos personagens, a lista fica no
// cartão do Grupo (p.usos) e vale de um combate para o outro.
import { novoUid } from '../regras.js';
import { esc, M, pjPorUid, combPorUid, acao } from './estado.js';
import { salvarCamp, mudou } from './dados.js';
import { criaturaDe } from './editar-combatente.js';
import { carregarFichas, fichaDe } from './ficha-criatura.js';
import { desenharFolha } from './folha.js';

const BLOCOS = ['acoes', 'tracos', 'bonus', 'reacoes', 'lendarias'];

/** Os contadores de um combatente: [{ k, n, max, gasto }]. */
export function contadoresDe(x) {
  if (x.tipo === 'pj') return (pjPorUid(x.ref)?.usos || []).filter((u) => u.max > 0).map((u) => ({ k: u.id, n: u.n || 'Sem nome', max: u.max, gasto: Math.min(u.gasto, u.max) }));
  const ficha = x.ed || fichaDe(criaturaDe(x));
  if (!ficha) return [];
  return BLOCOS.flatMap((b) => ficha[b] || []).filter((t) => t.usos > 0)
    .map((t) => ({ k: t.n, n: t.n || 'Sem nome', max: t.usos, gasto: Math.min(x.gastos?.[t.n] || 0, t.usos) }));
}

/** Gasta (+1) ou devolve (-1) um uso. */
export function gastar(x, k, passo) {
  const c = contadoresDe(x).find((u) => u.k === k);
  if (!c) return;
  const gasto = Math.min(c.max, Math.max(0, c.gasto + passo));
  if (x.tipo === 'pj') pjPorUid(x.ref).usos.find((u) => u.id === k).gasto = gasto;
  else x.gastos = { ...x.gastos, [k]: gasto };
}

export function htmlUsos(x) {
  // A ficha do SRD chega depois: é dela que sai o "N/dia" de quem não foi editado.
  if (x.tipo === 'mon' && x.srd && !x.ed) carregarFichas().then((chegou) => { if (chegou) { M.ctx.render(); if (M.folha?.tipo === 'comb') desenharFolha(); } });
  const lista = contadoresDe(x);
  if (!lista.length) return '';
  return `
    <h3 class="pers-secao">Usos</h3>
    <ul class="m-usos">${lista.map((u) => `
      <li><span>${esc(u.n)}</span>
        <button type="button" class="icone" data-m="uso" data-uid="${x.uid}" data-k="${esc(u.k)}" data-d="1" ${u.gasto >= u.max ? 'disabled' : ''} aria-label="Gastar um uso de ${esc(u.n)}">−</button>
        <b aria-label="${u.max - u.gasto} de ${u.max} usos">${u.max - u.gasto}/${u.max}</b>
        <button type="button" class="icone" data-m="uso" data-uid="${x.uid}" data-k="${esc(u.k)}" data-d="-1" ${u.gasto <= 0 ? 'disabled' : ''} aria-label="Devolver um uso de ${esc(u.n)}">+</button>
      </li>`).join('')}</ul>
    <button type="button" class="link" data-m="uso-todos" data-uid="${x.uid}">Recuperar todos</button>`;
}

/** Os campos no cartão do personagem, na aba Grupo. */
export const htmlUsosDoCartao = (p) => `
  <div class="m-usos-cartao m-espaco">
    ${(p.usos || []).map((u) => `
    <div class="m-uso-campos">
      <label class="campo"><span>Habilidade ou item</span><input data-m-pj="${p.uid}" data-uso="${u.id}" data-k="n" value="${esc(u.n)}" autocomplete="off" placeholder="Ex.: Fúria"></label>
      <label class="campo"><span>Usos</span><input data-m-pj="${p.uid}" data-uso="${u.id}" data-k="max" value="${u.max || ''}" inputmode="numeric" autocomplete="off"></label>
      <button type="button" class="icone" data-m="uso-tirar" data-uid="${p.uid}" data-id="${u.id}" aria-label="Tirar o contador ${esc(u.n)}">×</button>
    </div>`).join('')}
    <button type="button" class="link" data-m="uso-novo" data-uid="${p.uid}">+ Contador de usos</button>
  </div>`;

const numeroDeUsos = (v) => Math.min(20, Math.max(0, Math.round(Number(v)) || 0));
export const normalizarUsos = (v) => (Array.isArray(v) ? v : []).filter((u) => u && typeof u === 'object').slice(0, 30)
  .map((u) => ({ id: String(u.id || novoUid()), n: String(u.n ?? '').slice(0, 100), max: numeroDeUsos(u.max), gasto: numeroDeUsos(u.gasto) }));

/** Escrita num campo do cartão. */
export function editarUso(p, id, campo, valor) {
  const u = p.usos.find((c) => c.id === id);
  if (u) u[campo] = campo === 'max' ? numeroDeUsos(valor) : valor;
}

const redesenhar = () => { mudou(); if (M.folha?.tipo === 'comb') desenharFolha(); };
acao('uso', (alvo, uid) => { gastar(combPorUid(uid), alvo.dataset.k, Number(alvo.dataset.d)); redesenhar(); });
acao('uso-todos', (alvo, uid) => {
  const x = combPorUid(uid);
  for (const u of contadoresDe(x)) gastar(x, u.k, -u.max);
  redesenhar();
});
acao('uso-novo', (alvo, uid) => {
  const p = pjPorUid(uid);
  p.usos = [...(p.usos || []), { id: novoUid(), n: '', max: 1, gasto: 0 }];
  M.abertas.add(uid);
  mudou();
});
acao('uso-tirar', (alvo, uid) => {
  const p = pjPorUid(uid);
  p.usos = p.usos.filter((u) => u.id !== alvo.dataset.id);
  M.abertas.add(uid);
  salvarCamp();
  M.ctx.render();
});

/** Preenche o contador de quem já diz o limite no texto: "(3/dia)" ou recarga. A pessoa pode apagar. */
export function sugerirUsos(ficha) {
  const com = (t) => {
    if (t.usos) return t;
    const porDia = String(t.n).match(/(\d+)\s*\/\s*(?:dia|day)\b/i);
    const usos = porDia ? Number(porDia[1]) : (t.rec || /\b(?:recarga|recharge)\b/i.test(t.n) ? 1 : 0);
    return usos ? { ...t, usos } : t;
  };
  return { ...ficha, ...Object.fromEntries(BLOCOS.filter((b) => ficha[b]).map((b) => [b, ficha[b].map(com)])) };
}
