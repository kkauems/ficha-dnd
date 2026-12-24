// O que o mestre manda a um jogador na sessão ao vivo: teste, dano, cura, PV temporários, condição, entrega e o
// desfazer. Também o descanso. Só contas, sem rede nem tela. O teste o jogador rola; o resto entra direto na ficha (do-mestre.js).
import { LIMITE_RECADOS } from './recados.js';
import { ATRIBUTOS, CONDICOES, PERICIAS } from '../regras.js';
import { lerResultados } from './acoes.js';
import { fraseDaEntrega, lerEntrega, lerPistas } from './entregas.js';

const LIMITE = 40; // sem resposta, no documento de cada jogador: quem está sem internet não perde nada
const MODOS = { van: 'com vantagem', des: 'com desvantagem' };
const txt = (v, n) => String(v ?? '').slice(0, n);
const nome = (lista, id) => lista.find((x) => x.id === id)?.nome || '';

/** "pericia:percepcao", "resist:des", "atributo:for" ou "iniciativa" em palavras; '' se não existe. */
export function nomeDoTeste(q) {
  const [tipo, arg] = String(q).split(':');
  if (q === 'iniciativa') return 'Iniciativa';
  if (q === 'acerto') return 'Rolagem de acerto';
  if (q === 'dano') return 'Rolagem de dano';
  if (tipo === 'pericia') return nome(PERICIAS, arg);
  const atributo = nome(ATRIBUTOS, arg);
  if (!atributo) return '';
  return tipo === 'resist' ? `Resistência de ${atributo}` : tipo === 'atributo' ? `Teste de ${atributo}` : '';
}

/** O que espera a pessoa fazer algo: rolar um teste ou gastar dados de vida no descanso curto. */
export const esperaPessoa = (p) => p.tipo === 'teste' || (p.tipo === 'desc' && !p.longo);

/** O pedido em uma frase: "Percepção", "28 de dano (fogo)", "8 de cura". */
export function fraseDoPedido(p) {
  if (p.tipo === 'teste') return `${nomeDoTeste(p.q)}${p.alvoNome ? ` em ${p.alvoNome}` : ''}`;
  if (p.tipo === 'item') return fraseDaEntrega(p);
  if (p.tipo === 'cond') return `${p.on ? '' : 'sem '}${nome(CONDICOES, p.cond)}`;
  if (p.tipo === 'desfaz') return 'desfazer';
  if (p.tipo === 'desc') return p.longo ? 'Descanso longo' : 'Descanso curto';
  if (p.tipo === 'dano') return `${p.qtd} de dano${p.dt ? ` (${p.dt})` : ''}`;
  return p.tipo === 'cura' ? `${p.qtd} de cura` : `${p.qtd} PV temporários`;
}
export function detalheDoPedido(p) {
  if (p.tipo === 'teste') return [MODOS[p.modo], p.seg && 'só o mestre vê'].filter(Boolean).join(' · ');
  return p.tipo === 'item' && p.itens.length === 1 ? p.itens[0].descricao.split('\n')[0].slice(0, 160) : '';
}

/** Confere um pedido, no aparelho do mestre antes de mandar e no do jogador ao chegar. null se não serve. */
export function lerPedido(p) {
  if (!p || typeof p !== 'object' || !p.id) return null;
  const base = { id: txt(p.id, 40), tipo: p.tipo, em: Number(p.em) || 0 };
  if (p.tipo === 'teste') {
    if (!nomeDoTeste(p.q)) return null;
    // Acerto e dano podem vir com o alvo: aí a resposta vira uma ação para o mestre aplicar.
    const alvo = (p.q === 'acerto' || p.q === 'dano') && p.alvo ? { alvo: txt(p.alvo, 40), alvoNome: txt(p.alvoNome, 80) } : {};
    return { ...base, q: String(p.q), modo: Object.hasOwn(MODOS, p.modo) ? p.modo : '', seg: Boolean(p.seg), ...alvo };
  }
  if (p.tipo === 'cond') return nome(CONDICOES, p.cond) ? { ...base, cond: String(p.cond), on: Boolean(p.on) } : null;
  if (p.tipo === 'desfaz') return p.ref ? { ...base, ref: txt(p.ref, 40) } : null;
  if (p.tipo === 'desc') return { ...base, longo: Boolean(p.longo) };
  if (p.tipo === 'item') { const e = lerEntrega(p); return e && { ...base, ...e }; }
  const qtd = Math.floor(Number(p.qtd));
  if (!['dano', 'cura', 'temp'].includes(p.tipo) || !(qtd >= 1 && qtd <= 9999)) return null;
  return { ...base, qtd, dt: p.tipo === 'dano' ? txt(p.dt, 30) : '' };
}

/** O texto do documento do jogador: só o que lerPedido() conhece. A CD e o nome de quem mais recebeu ficam de fora. */
export const textoDosPedidos = (lista, pistas = [], resultados = [], lidos = []) => JSON.stringify({
  v: 1, l: lista.map(lerPedido).filter(Boolean).slice(-LIMITE), p: lerPistas(pistas), ...(resultados.length ? { a: lerResultados(resultados) } : {}), ...(lidos.length ? { m: lerLidos(lidos) } : {}),
});
/** Os recados secretos que o mestre já leu. */
const lerLidos = (l) => (Array.isArray(l) ? l.filter((id) => typeof id === 'string').slice(-LIMITE_RECADOS).map((id) => id.slice(0, 40)) : []);
/** O documento que chegou: { pedidos, pistas, resultados (das ações com alvo), lidos (recados), se houver }. */
export function lerPedidos(texto) {
  let o;
  try { o = JSON.parse(texto); } catch { /* vazio ou torto */ }
  return { pedidos: Array.isArray(o?.l) ? o.l.map(lerPedido).filter(Boolean).slice(-LIMITE) : [], pistas: lerPistas(o?.p), resultados: lerResultados(o?.a), ...(o?.m ? { lidos: lerLidos(o.m) } : {}) };
}

/** Como o mestre lê a resposta. passou: true, false ou null (sem CD, ou não é teste). resp: { f, v, n, k } ou undefined. */
export function resultadoDoPedido({ tipo, cd, resp }) {
  if (!resp) return { texto: 'esperando', valor: '', passou: null };
  if (resp.f === 'nao') {
    const texto = tipo === 'desc' && resp.v === 'desfeito' ? 'desfez o descanso' : { teste: 'não rolou', item: 'não pegou', desc: 'não descansou' }[tipo] || 'não aplicou';
    return { texto, valor: '', passou: null };
  }
  if (tipo === 'desc') return { texto: 'descansou', valor: Number(resp.v) > 0 ? `+${resp.v} PV` : '', passou: null };
  if (tipo === 'item') return { texto: 'pegou', valor: '', passou: null };
  if (tipo === 'cond') return { texto: 'entrou na ficha', valor: '', passou: null };
  if (tipo !== 'teste') return { texto: tipo === 'dano' ? 'levou' : 'recebeu', valor: resp.v, passou: null };
  const passou = cd > 0 && Number.isFinite(Number(resp.v)) ? Number(resp.v) >= cd : null;
  const partes = [passou === null ? '' : passou ? 'passou' : 'não passou', resp.n ? `${resp.n} natural` : '', resp.k > 1 ? `${resp.k}ª rolagem` : ''];
  return { texto: partes.filter(Boolean).join(', '), valor: resp.v, passou };
}
