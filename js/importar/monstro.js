// Lê blocos de estatísticas de monstro (o formato dos livros), em português ou inglês, a partir das
// linhas de texto. Devolve objetos no formato de monstro do conteúdo próprio (js/proprio/formato.js),
// ainda sem id: quem chama mostra para conferir antes de guardar.
import { norm } from './geometria.js';

const ATRS = ['for', 'des', 'con', 'int', 'sab', 'car'];
const SIGLAS = { for: 'for', str: 'for', des: 'des', dex: 'des', con: 'con', int: 'int', sab: 'sab', wis: 'sab', car: 'car', cha: 'car' };
const RE_CA = /^(?:classe de armadura|armor class|ca|ac)\s*:?\s+(\d{1,2})\b\s*(.*)$/i;
const RE_PV = /^(?:pontos de vida|hit points|pv|hp)\s*:?\s+(\d{1,4})\b\s*(?:\(([^)]*)\))?/i;

const ROTULOS = [
  ['desloc', /^(?:deslocamento|speed)\b:?\s*/i],
  ['salv', /^(?:testes? de resist[êe]ncia|salvaguardas|saving throws)\b:?\s*/i],
  ['pericias', /^(?:per[íi]cias|skills)\b:?\s*/i],
  ['vulner', /^(?:vulnerabilidades?(?: a(?:o)? dano)?|damage vulnerabilities|vulnerabilities)\b:?\s*/i],
  ['imunCond', /^(?:imunidades? (?:a|à|às) condi[çc](?:ão|ões)|condition immunities)\b:?\s*/i],
  ['resistencias', /^(?:resist[êe]ncias?(?: a(?:o)? dano)?|damage resistances|resistances)\b:?\s*/i],
  ['imunidades', /^(?:imunidades?(?: a(?:o)? dano)?|damage immunities|immunities)\b:?\s*/i],
  ['sentidos', /^(?:sentidos|senses)\b:?\s*/i],
  ['idiomas', /^(?:idiomas|l[íi]nguas|languages)\b:?\s*/i],
  ['nd', /^(?:n[íi]vel de desafio|desafio|challenge|nd|cr)\b:?\s*(?=\d)/i],
];
const SECOES = [
  ['bonus', /^(?:a[çc][õo]es b[ôo]nus|bonus actions)$/i], ['lendarias', /^(?:a[çc][õo]es lend[áa]rias|legendary actions)$/i],
  ['reacoes', /^(?:rea[çc][õo]es|reactions)$/i], ['acoes', /^(?:a[çc][õo]es|actions)$/i], ['tracos', /^(?:tra[çc]os|traits|caracter[íi]sticas)$/i],
];
const TAMANHOS = [['Miúdo', /\b(mi[úu]d[oa]|tiny)\b/i], ['Pequeno', /\b(pequen[oa]|small)\b/i], ['Médio', /\b(m[ée]di[oa]|medium)\b/i],
  ['Grande', /\b(grande|large)\b/i], ['Enorme', /\b(enorme|huge)\b/i], ['Imenso', /\b(imens[oa]|gargantuan)\b/i]];
const TIPOS_EN = { aberration: 'aberração', beast: 'besta', celestial: 'celestial', construct: 'constructo', fiend: 'corruptor', dragon: 'dragão', elemental: 'elemental',
  fey: 'fada', giant: 'gigante', humanoid: 'humanoide', ooze: 'limo', monstrosity: 'monstruosidade', undead: 'morto-vivo', plant: 'planta' };
export const DANOS_EN = { acid: 'ácido', bludgeoning: 'contundente', slashing: 'cortante', lightning: 'elétrico', fire: 'fogo', force: 'força', cold: 'frio',
  necrotic: 'necrótico', piercing: 'perfurante', psychic: 'psíquico', radiant: 'radiante', thunder: 'trovão', poison: 'veneno' };

const tamanhoDe = (t) => TAMANHOS.find(([, re]) => re.test(t))?.[0] || '';
const sinal = (t) => Number(String(t).replace(/[−–]/g, '-').replace(/\s/g, ''));

/** Onde começa cada bloco: a linha da CA seguida de perto pela dos PV. */
function inicios(linhas) {
  return linhas.map((l, i) => (RE_CA.test(l) && linhas.slice(i + 1, i + 5).some((x) => RE_PV.test(x)) ? i : -1)).filter((i) => i >= 0);
}
const RE_CRIATURA = /\b(aberra[çc][ãa]o|aberration|besta|beast|celestial|constructo|construct|corruptor|fiend|drag[ãa]o|dragon|elemental|fada|fey|gigante|giant|humanoide|humanoid|limo|ooze|monstruosidade|monstrosity|morto-vivo|undead|planta|plant)\b/i;
/** "Celestial Médio, leal e neutro": tamanho e tipo de criatura antes da primeira vírgula. */
const ehTipo = (l) => { const inicio = l.split(/[,·]/)[0]; return inicio.length < 70 && Boolean(tamanhoDe(inicio)) && RE_CRIATURA.test(inicio); };

/** Nome e linha de tipo, acima da CA. Entre o tipo e a CA pode haver um texto de apresentação. */
function cabecalho(linhas, ca, minimo = 0) {
  let t = ca - 1;
  while (t > Math.max(minimo, ca - 30) && !ehTipo(linhas[t])) t--;
  if (t < 1 || !ehTipo(linhas[t])) return { tipo: '', sobre: [], nome: linhas[ca - 1] || '', inicio: Math.max(0, ca - 1) };
  return { tipo: linhas[t], sobre: linhas.slice(t + 1, ca), nome: linhas[t - 1], inicio: t - 1 };
}

/** Junta linhas quebradas, inclusive a palavra cortada no hífen ("grã-" + "carapaças"). */
const juntar = (linhas) => linhas.reduce((t, l) => (!t ? l : t.endsWith('-') ? t + l : `${t} ${l}`), '');

function atributos(linhas) {
  const atr = {};
  const texto = linhas.join('\n');
  // Valores em linha com o nome: "FOR 18 (+4)".
  for (const m of texto.matchAll(/\b(FOR|STR|DES|DEX|CON|INT|SAB|WIS|CAR|CHA)\s+(\d{1,2})\b/gi)) atr[SIGLAS[m[1].toLowerCase()]] ??= Number(m[2]);
  if (Object.keys(atr).length === 6) return { atr, fim: ultima(linhas, /\(\s*[+\-−–]?\s*\d+\s*\)|\b(FOR|STR|CAR|CHA)\s+\d/i) };
  // Cabeçalho com os nomes e, embaixo, os valores "18 (+4)".
  const cab = linhas.findIndex((l) => /\b(FOR|STR)\b.*\b(DES|DEX)\b/i.test(l));
  if (cab < 0) return { atr, fim: -1 };
  let fim = cab;
  const valores = [];
  for (let i = cab; i < linhas.length && i < cab + 16 && valores.length < 6; i++) {
    const achados = [...linhas[i].matchAll(/(\d{1,2})\s*\(\s*[+\-−–]?\s*\d+\s*\)/g)].map((m) => Number(m[1]));
    if (achados.length) { valores.push(...achados); fim = i; }
  }
  ATRS.forEach((a, i) => { if (valores[i] !== undefined) atr[a] = valores[i]; });
  return { atr, fim };
}
const ultima = (linhas, re) => linhas.slice(0, 20).reduce((u, l, i) => (re.test(l) ? i : u), -1);

function nd(texto) {
  const m = texto.match(/^(\d+\s*\/\s*\d+|\d+)/);
  if (!m) return 0;
  const [a, b] = m[1].split('/').map(Number);
  return b ? a / b : a;
}

const RE_ATRIBUTO = /(for[çc]a|strength|destreza|dexterity|constitui[çc][ãa]o|constitution|intelig[êe]ncia|intelligence|sabedoria|wisdom|carisma|charisma)/i;

/** Os números de uma ação, tirados do texto. */
function numeros(d) {
  const acerto = d.match(/([+\-−–]\s*\d+)\s*(?:para (?:acertar|atingir)|to hit)/i) || d.match(/(?:jogada de ataque|attack roll)\s*:\s*([+\-−–]\s*\d+)/i);
  const dano = d.match(/\(\s*(\d+d\d+(?:\s*[+\-−–]\s*\d+)?)\s*\)\s*(?:de dano\s+(?:de\s+)?([a-zà-ú]+)|([a-z]+)\s+damage)/i);
  const cd = d.match(/\b(?:CD|DC)\s*(\d+)/);
  const tipo = dano?.[2] || DANOS_EN[dano?.[3]?.toLowerCase()] || '';
  // O atributo vem depois da CD ("CD 13 de Destreza") ou logo antes ("de Força CD 20").
  const salva = cd && (d.slice(cd.index, cd.index + 40).match(RE_ATRIBUTO) || d.slice(Math.max(0, cd.index - 20), cd.index).match(RE_ATRIBUTO));
  return {
    ...(acerto ? { acerto: sinal(acerto[1]) } : {}),
    ...(dano ? { dano: dano[1].replace(/[−–]/g, '-').replace(/\s/g, ''), tipo: tipo.toLowerCase() } : {}),
    ...(cd ? { cd: Number(cd[1]), salva: salva ? SIGLAS[norm(salva[1]).slice(0, 3)] || '' : '' } : {}),
  };
}

/** Linhas de uma seção em entradas {n, d}: nova entrada em "Nome. Texto" depois de um ponto final. */
function entradas(linhas) {
  const saida = [];
  for (const crua of linhas) {
    const l = crua.replace(/^[✦•◆▪●*]\s*/, '');
    const m = /^(?:acerto|hit)\b/i.test(l) ? null : l.match(/^([A-ZÀ-Ú][^.!?()]{0,50}?(?:\s*\([^)]*\))?)\.(?:\s+(.*))?$/);
    const antes = saida.at(-1);
    if (m && m[1].split(/\s+/).length <= 9 && (!antes || /[.!?:)]$/.test(antes.d || antes.n))) {
      const rec = m[1].match(/\s*\((?:recarga|recharge)\s*(\d)(?:\s*[-–]\s*6)?\)/i);
      saida.push({ n: rec ? m[1].replace(rec[0], '') : m[1], d: m[2] || '', ...(rec ? { rec: rec[1] === '6' ? '6' : `${rec[1]}-6` } : {}) });
    } else if (antes) antes.d = juntar([antes.d, l]);
    else saida.push({ n: '', d: l });
  }
  return saida;
}

function ler(linhas, ca, fimBloco, minimo) {
  const cab = cabecalho(linhas, ca, minimo);
  const bloco = linhas.slice(ca, fimBloco);
  const [, valorCa, descCa] = bloco[0].match(RE_CA);
  const pv = bloco.map((l) => l.match(RE_PV)).find(Boolean);
  const x = { nome: cab.nome.trim(), ca: Number(valorCa), caDesc: (descCa || '').replace(/^\(|\)$/g, ''), pv: Number(pv[1]), dv: (pv[2] || '').replace(/\s/g, '') };
  if (x.nome === x.nome.toUpperCase()) x.nome = x.nome.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
  if (cab.tipo) {
    const [primeira, ...extra] = cab.tipo.split('·');
    const [antes, ...depois] = primeira.split(',');
    x.tamanho = tamanhoDe(antes);
    const t = antes.replace(TAMANHOS.find(([n]) => n === x.tamanho)[1], '').replace(/\s+/g, ' ').trim().toLowerCase();
    x.tipo = t.replace(/^[a-z]+/, (p) => TIPOS_EN[p] || p);
    x.tendencia = depois.join(',').trim();
    const sobre = juntar([extra.join('·').trim(), ...cab.sobre].filter(Boolean));
    if (sobre) x.sobre = sobre;
  }
  const { atr, fim } = atributos(bloco);
  x.atr = atr;

  // Propriedades (rótulo + valor, que pode continuar na linha de baixo), depois as seções.
  const props = {};
  const secoes = { tracos: [], acoes: [], bonus: [], reacoes: [], lendarias: [] };
  let atual = null;
  let secao = '';
  for (let i = 1; i < bloco.length; i++) {
    const l = bloco[i];
    const s = SECOES.find(([, re]) => re.test(l));
    if (s) { secao = s[0]; atual = null; continue; }
    if (secao) { secoes[secao].push(l); continue; }
    if (RE_PV.test(l)) { atual = null; continue; }
    const r = ROTULOS.find(([, re]) => re.test(l));
    if (r) { atual = r[0]; props[atual] = l.replace(r[1], ''); continue; }
    if (/^(?:b[ôo]nus de profici[êe]ncia|proficiency bonus|xp)\b/i.test(l)) continue;
    if (/\b(FOR|STR)\b.*\b(DES|DEX)\b/i.test(l) || i <= fim) { atual = null; continue; }
    // Depois do desafio (ou dos atributos, sem desafio) vêm os traços.
    if (atual && atual !== 'nd' && !/^[A-ZÀ-Ú][^.:]{0,50}\.\s/.test(l)) props[atual] += ` ${l}`;
    else if (i > fim) { secao = 'tracos'; secoes.tracos.push(l); }
  }
  for (const k of ['desloc', 'pericias', 'vulner', 'resistencias', 'imunidades', 'imunCond', 'sentidos', 'idiomas']) if (props[k]) x[k] = props[k].trim();
  x.salv = {};
  for (const m of (props.salv || '').matchAll(/(for|str|des|dex|con|int|sab|wis|car|cha)[a-zà-ú]*\.?\s*([+\-−–]\s*\d+)/gi)) x.salv[SIGLAS[m[1].toLowerCase()]] = sinal(m[2]);
  x.nd = nd(props.nd || '');
  x.tracos = [...(x.sobre ? [{ n: 'Sobre', d: x.sobre }] : []), ...entradas(secoes.tracos)];
  delete x.sobre;
  x.acoes = entradas(secoes.acoes).map((a) => ({ ...a, ...numeros(a.d) }));
  x.bonus = entradas(secoes.bonus);
  x.reacoes = entradas(secoes.reacoes);
  // O parágrafo que explica as ações lendárias não tem nome: fica de fora.
  x.lendarias = entradas(secoes.lendarias).filter((e) => e.n);
  if (x.lendarias.length) x.lendN = 3;
  return x;
}

/** Os monstros das linhas, na ordem. Lista vazia se não há bloco de estatísticas. */
export function lerMonstros(linhas) {
  const cas = inicios(linhas);
  return cas.map((ca, k) => ler(linhas, ca, k + 1 < cas.length ? cabecalho(linhas, cas[k + 1], ca).inicio : linhas.length, cas[k - 1] || 0))
    .filter((x) => Object.keys(x.atr).length >= 4 && x.nome);
}
