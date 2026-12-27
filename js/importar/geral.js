// Lê uma ficha de personagem de qualquer modelo: acha cada informação pelo nome (js/importar/rotulos-gerais.js),
// onde quer que ela esteja na página. Recebe os pedaços de texto já juntados (com os campos preenchidos no meio)
// e devolve o mesmo formato de `dados` de extrair-texto.js.
import { norm, ehNumero, numero } from './geometria.js';
import { IDENTIDADE, DESCRICAO, NUMEROS, ATRIBUTOS_GERAIS, PERICIAS_GERAIS, SECOES, PARADAS, SOBRAS } from './rotulos-gerais.js';
import { inteiro, lerAtributo } from './numeros.js';
import { localizador, rotuloInteiro, rotulosNoTexto, vizinhos, votar } from './localizar.js';
import { lerClasses } from './identidade.js';
import { lerSecoes } from './secoes.js';
import { lerAtaques } from './ataques.js';
import { lerMoedas } from './moedas.js';

const prefixo = (p, mapa) => Object.fromEntries(Object.entries(mapa).map(([k, v]) => [p + k, v]));
const LOC = localizador({ ...IDENTIDADE, ...DESCRICAO, ...NUMEROS, ...prefixo('atr:', ATRIBUTOS_GERAIS), ...prefixo('per:', PERICIAS_GERAIS),
  ...prefixo('sec:', SECOES), ...prefixo('sec:', PARADAS) });
const LOC_TEXTO = localizador({ ...prefixo('atr:', ATRIBUTOS_GERAIS), ...prefixo('per:', PERICIAS_GERAIS) });
const NUMERICAS = (k) => k in NUMEROS || k === 'nivel' || k === 'xp' || k.startsWith('atr:') || k.startsWith('per:');

const entre = (t, a, b) => { const n = inteiro(t); return n >= a && n <= b && /^\s*[+\-−–]?\s?\d/.test(t); };

const VALE = {
  nivel: (t) => /^\D{0,8}\d{1,2}\D*$/.test(t) && entre(t.replace(/^\D+/, ''), 1, 20), xp: (t) => /^\d[\d.,\s]*/.test(t),
  ca: (t) => entre(t, 5, 40), pvMax: (t) => entre(t, 1, 999), pvAtual: (t) => entre(t, 0, 999), pvTemp: (t) => entre(t, 0, 999), pv: (t) => entre(t, 1, 999),
  iniciativa: (t) => entre(t, -5, 25), desloc: (t) => entre(t, 1, 200), prof: (t) => entre(t, 2, 9), passiva: (t) => entre(t, 1, 40), dv: (t) => /\d*d\d+/.test(t),
};
const textoCurto = (t) => /\p{L}/u.test(t) && t.length <= 60 && !SOBRAS.has(norm(t));
const vale = (chave, t) => Boolean(t) && (VALE[chave] || textoCurto)(t);
const MARCA = /^[●◉⬤■☑☒✓✔✗✘•xX]$/;
const VAZIA = /^[○◯◌□☐⚪]$/;

/** Valor solto ao redor do rótulo: o primeiro vizinho, se não for outro rótulo nem um campo vazio. */
function valorSolto(ctx, r, lado) {
  const perto = vizinhos(r.i, ctx.vivos, lado, lado === 'direita' ? 170 : lado === 'esquerda' ? 60 : 45)[0];
  if (!perto || ctx.rotulo.has(perto.i) || !vale(r.chave, perto.i.t)) return null;
  return { v: perto.i.t, usados: [perto.i], dist: perto.dist };
}

function guardarSoltos(ctx, d, chaves) {
  const rot = ctx.soltos.filter((r) => chaves.includes(r.chave) && !d[r.chave]);
  for (const { r, v, usados } of votar(rot, (x, lado) => valorSolto(ctx, x, lado)).lista) {
    if (d[r.chave] && d[r.chave] !== v) continue;
    d[r.chave] ||= v;
    usados.forEach((u) => ctx.usar(u));
  }
}

/** Números em volta do nome de um atributo, até o próximo rótulo. */
function numerosDoAtributo(ctx, r, lado) {
  const usados = [];
  let dist = 0;
  for (const n of vizinhos(r.i, ctx.vivos, lado, lado === 'abaixo' || lado === 'acima' ? 60 : 150)) {
    if (ctx.rotulo.has(n.i) || !/^[(\s]*[+\-−–]?\d/.test(n.i.t) || n.i.t.length > 9) break;
    usados.push(n.i);
    dist ||= n.dist;
    if (usados.length === 2) break;
  }
  if (!usados.length) return null;
  let a = lerAtributo(usados.map((u) => u.t));
  if (a.valor === undefined && usados.length > 1) { a = lerAtributo([usados[0].t]); usados.length = 1; }
  if (a.valor === undefined) return null;
  return { v: a, usados: a.mod === undefined ? usados.slice(0, 1) : usados, dist, peso: a.mod === undefined ? 1 : 3 };
}

function lerAtributosSoltos(ctx, d) {
  const { lista } = votar(ctx.soltos.filter((r) => r.chave.startsWith('atr:')), (r, lado) => numerosDoAtributo(ctx, r, lado));
  for (const { r, v, usados } of lista.sort((a, b) => (b.peso || 1) - (a.peso || 1))) {
    const id = r.chave.slice(4);
    if (d.atr[id] !== undefined) continue;
    d.atr[id] = v.valor;
    ctx.blocos.push({ id, i: r.i });
    usados.forEach((u) => ctx.usar(u));
  }
}

/** O bônus de uma perícia ou salvaguarda, na mesma linha (pulando a sigla do atributo e a caixinha). */
function bonusNaLinha(ctx, r, lado) {
  for (const n of vizinhos(r.i, ctx.vivos, lado, lado === 'direita' ? 170 : 60)) {
    if (ehNumero(n.i.t) && Math.abs(numero(n.i.t)) <= 20) return { v: numero(n.i.t), usados: [n.i], dist: n.dist };
    const k = ctx.rotulo.get(n.i);
    if (!(k?.startsWith('atr:') && n.i.t.replace(/[()\s.]/g, '').length <= 3) && !MARCA.test(n.i.t) && !VAZIA.test(n.i.t)) return null;
  }
  return null;
}

/** Caixinha ou bolinha de proficiência ao lado do nome. */
function marcaNaLinha(ctx, r, lado) {
  const perto = vizinhos(r.i, ctx.marcas, lado, 90)[0];
  return perto ? { v: perto.i.marcado ? 1 : 0, usados: [], dist: perto.dist } : null;
}

function lerLista(ctx, d, rotulos, destino) {
  for (const { r, v, usados } of votar(rotulos, (x, lado) => bonusNaLinha(ctx, x, lado), ['direita', 'esquerda']).lista) {
    const id = r.chave.slice(4);
    if (d[destino][id] !== undefined) continue;
    d[destino][id] = v;
    [r.i, ...usados].forEach((u) => ctx.usar(u));
  }
  const marcas = votar(rotulos, (x, lado) => marcaNaLinha(ctx, x, lado), ['direita', 'esquerda']).lista;
  if (marcas.some((m) => m.v)) for (const { r, v } of marcas) d.marcas[destino][r.chave.slice(4)] ??= v;
}

/** "Testes de resistência: Sabedoria e Carisma", "Perícias: Atletismo, Persuasão": proficiência só pelo nome. */
function nomesProficientes(d, texto, destino) {
  const tipo = destino === 'resist' ? 'atr:' : 'per:';
  for (const parte of texto.split(/[,;•]|\s+e\s+|\s+and\s+/)) {
    const k = rotuloInteiro(LOC_TEXTO, parte.trim());
    if (k?.startsWith(tipo)) d.marcas[destino][k.slice(4)] ??= 1;
  }
}

/** Rótulos com o valor no mesmo pedaço de texto. */
function lerNoTexto(ctx, d, i) {
  const achados = rotulosNoTexto(LOC, i.t, NUMERICAS);
  if (!achados.length) return;
  const antes = i.t.slice(0, achados[0].ini).trim();
  let usou = false;
  for (const a of achados) {
    const { chave, valor } = a;
    // "Iniciativa:" no fim do pedaço: o valor é o vizinho.
    if (a === achados.at(-1) && a.dois && !valor && !chave.startsWith('sec:')) {
      const x = i.x + (i.w * a.ini) / i.t.length;
      ctx.soltos.push({ chave, i: { ...i, x, w: i.x + i.w - x } });
      continue;
    }
    if (chave.startsWith('atr:')) {
      const id = chave.slice(4);
      const v = lerAtributo([valor]);
      if (v.valor !== undefined) { d.atr[id] ??= v.valor; usou = true; } else if (v.mod !== undefined) { d.resist[id] ??= v.mod; usou = true; }
    } else if (chave.startsWith('per:')) {
      if (entre(valor, -5, 20)) { d.pericias[chave.slice(4)] ??= inteiro(valor); usou = true; }
    } else if (chave.startsWith('sec:')) {
      if (!a.dois) continue;
      const sec = chave.slice(4);
      if (sec === 'pericias' || sec === 'resistencias') { nomesProficientes(d, valor, sec === 'pericias' ? 'pericias' : 'resist'); usou = true; continue; }
      if (valor) ctx.titulos.push({ i, chave: sec, resto: valor, ini: a.ini });
      usou = true;
    } else if (!a.dois && !(chave === 'nivel' ? !antes : true)) continue;
    else if (vale(chave, valor.replace(/[\s\-–—|,;•·]+$/, ''))) { d[chave] ||= valor.replace(/[\s\-–—|,;•·]+$/, ''); usou = true; }
  }
  if (usou && !ctx.titulos.some((t) => t.i === i && antes)) ctx.usar(i);
}

/** Nome em letra grande no alto e "Bárbaro 6" sem rótulo nenhum. */
function semRotulo(ctx, d) {
  const primeira = ctx.vivos.filter((i) => i.p === 1 && i.t && !ctx.rotulo.has(i));
  if (!d.nome) {
    const comum = ctx.itens.map((i) => i.h).sort((a, b) => a - b)[Math.floor(ctx.itens.length / 2)] || 0;
    const alto = Math.min(...ctx.itens.filter((i) => i.p === 1).map((i) => i.y));
    const nome = primeira.filter((i) => !i.campo && i.h >= comum * 1.25 && i.y - alto < 160 && /\p{L}{2}/u.test(i.t) && i.t.length <= 40 && !/ficha|sheet|d&d|dungeons|dragons|personagem|character/i.test(i.t))
      .sort((a, b) => b.h - a.h)[0];
    if (nome) { d.nome = nome.t.trim(); ctx.usar(nome); }
  }
  if (!d.classe) {
    const c = primeira.find((i) => i.t.length <= 60 && lerClasses(i.t).some((x) => x.id));
    if (c) { d.classe = c.t; ctx.usar(c); }
  }
}

/** itens: pedaços já juntados (texto e campos preenchíveis); marcas: caixinhas, com `marcado`. */
export function extrairGeral(itens, marcas = []) {
  const usados = new Set();
  const d = { atr: {}, resist: {}, pericias: {}, moedas: {}, magias: {}, ataques: [], marcas: { pericias: {}, resist: {} } };
  const ctx = { itens, vivos: itens.filter((i) => !SOBRAS.has(norm(i.t)) || LOC.porNome.has(norm(i.t))), rotulo: new Map(), soltos: [], titulos: [], blocos: [], usados,
    usar(i) { usados.add(i); ctx.vivos = ctx.vivos.filter((x) => x !== i); },
    marcas: [...marcas, ...itens.filter((i) => MARCA.test(i.t) || VAZIA.test(i.t)).map((i) => ({ ...i, marcado: MARCA.test(i.t) }))] };
  for (const i of itens) {
    if (i.campo || !i.t) continue;
    const chave = rotuloInteiro(LOC, i.t);
    if (chave) { ctx.rotulo.set(i, chave); ctx.soltos.push({ chave, i }); }
  }
  for (const i of itens) if (i.t && !i.campo && !ctx.rotulo.has(i)) lerNoTexto(ctx, d, i);
  d.ataques = lerAtaques(ctx);
  lerAtributosSoltos(ctx, d);
  // "Saving Throw" dentro do bloco de cada atributo (modelo de 2024).
  for (const i of itens.filter((x) => /^(saving throws?|salvaguarda|teste de resistencia)$/.test(norm(x.t)))) {
    const bloco = ctx.blocos.filter((b) => b.i.p === i.p && b.i.y < i.y && i.x - b.i.x > -20 && i.x - b.i.x < 80).sort((a, b) => b.i.y - a.i.y)[0];
    const n = bloco && (bonusNaLinha(ctx, { i }, 'esquerda') || bonusNaLinha(ctx, { i }, 'direita'));
    if (n && d.resist[bloco.id] === undefined) { d.resist[bloco.id] = n.v; ctx.usar(n.usados[0]); }
  }
  const pericias = ctx.soltos.filter((r) => r.chave.startsWith('per:'));
  // "História" é perícia no meio das outras e título quando está sozinha.
  for (const r of pericias.filter((x) => x.chave === 'per:historia')) {
    if (!pericias.some((o) => o !== r && o.i.p === r.i.p && Math.abs(o.i.x - r.i.x) < 60 && Math.abs(o.i.y - r.i.y) < 25)) r.chave = 'sec:historia';
  }
  lerLista(ctx, d, pericias.filter((r) => r.chave.startsWith('per:')), 'pericias');
  const siglaDePericia = (r) => pericias.some((p) => p.i.p === r.i.p && Math.abs(p.i.y - r.i.y) < 3 && Math.abs(p.i.x - r.i.x) < 170);
  const emBloco = new Set(ctx.blocos.map((b) => b.i));
  lerLista(ctx, d, ctx.soltos.filter((r) => r.chave.startsWith('atr:') && !emBloco.has(r.i) && !siglaDePericia(r)), 'resist');
  lerMoedas(ctx, d);
  guardarSoltos(ctx, d, Object.keys(NUMEROS));
  guardarSoltos(ctx, d, Object.keys(IDENTIDADE));
  guardarSoltos(ctx, d, Object.keys(DESCRICAO));
  semRotulo(ctx, d);
  lerSecoes(ctx, d);
  // PV num lugar só: "52" ou "49 / 52".
  if (d.pv) {
    const [a, b] = String(d.pv).match(/\d+/g).map(Number);
    if (!d.pvMax) { d.pvMax = /^\s*\d+\s*(?:\/|de|of)\s*\d/.test(d.pv) ? b : a; if (d.pvMax === b) d.pvAtual ||= String(a); }
  }
  if (d.pvMax) d.pvMax = inteiro(d.pvMax);
  return d;
}
