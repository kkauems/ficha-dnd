// Compartilhar a ficha por link ou QR code.
// A ficha vai comprimida dentro do próprio link, depois do "#": não passa por nenhum servidor.

import qrcode from './lib/qrcode.js';
import { fichaNova, novaClasse, novoUid } from './regras.js';
import { normalizar } from './armazenamento.js';
import { ErroApp } from './nucleo/erros.js';

const PREFIXO = '#ficha=';
// 1: ficha inteira. 2: sem os campos que a importação recria e com os uids curtos.
const VERSAO_LINK = '2';
// Acima disso o QR fica denso demais para a câmera do celular ler com segurança.
export const LIMITE_QR = 2300;

function paraBase64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(texto) {
  const b64 = texto.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function transformar(bytes, fluxo) {
  const resposta = new Response(new Blob([bytes]).stream().pipeThrough(fluxo));
  return new Uint8Array(await resposta.arrayBuffer());
}

/** Texto → base64url comprimido, para caber num link. */
export const comprimir = async (texto) => paraBase64Url(await transformar(new TextEncoder().encode(texto), new CompressionStream('deflate-raw')));
/** Volta o texto. Para em `max` bytes: um link pequeno pode esconder um texto enorme e travar o celular. */
export async function descomprimir(dados, max) {
  const leitor = new Blob([deBase64Url(dados)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const partes = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.length;
    if (total > max) { leitor.cancel(); throw new Error('texto grande demais'); }
    partes.push(value);
  }
  return new TextDecoder().decode(await new Blob(partes).arrayBuffer());
}

/** Cópia da ficha só com o que faz sentido mandar: sem foto e, se quiser, sem o diário. */
export function fichaParaEnviar(ficha, { diario = false } = {}) {
  const copia = structuredClone(ficha);
  delete copia.id;
  if (copia.historia) copia.historia.foto = '';
  if (!diario) delete copia.diario;
  const enxuta = enxugar(copia, fichaNova());
  // O importador reconhece a ficha por estes campos; eles vão sempre.
  const classes = ficha.classes.map((c) => ({ ...enxugar(structuredClone(c), novaClasse(c.classe)), uid: c.uid, classe: c.classe }));
  return { ...enxuta, versao: ficha.versao, atr: ficha.atr, classes };
}

/** Tira o que é igual ao padrão de uma ficha nova: ao importar, o padrão volta. Deixa o link menor. */
function enxugar(obj, padrao) {
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const k of Object.keys(obj)) {
    if (!(k in padrao)) continue;
    const v = obj[k];
    const p = padrao[k];
    if (igual(v, p)) delete obj[k];
    else if (v && p && typeof v === 'object' && typeof p === 'object' && !Array.isArray(v) && !Array.isArray(p)) {
      enxugar(v, p);
      if (!Object.keys(v).length) delete obj[k];
    }
  }
  return obj;
}

// ---------- versão 2 do link: menor ----------

// Listas cujos itens têm campos que a importação recria sozinha quando faltam.
const LISTAS = ['inventario', 'ataques', 'recursos', 'caracteristicas', 'companheiros', 'caAlt', 'efeitos',
  'magia.lista', 'diario.sessoes', 'diario.missoes', 'diario.npcs', 'ajuda.links'];
const pegar = (o, caminho) => caminho.split('.').reduce((x, k) => x?.[k], o);
function por(o, caminho, valor) {
  const ks = caminho.split('.');
  const pai = ks.slice(0, -1).reduce((x, k) => (x[k] && typeof x[k] === 'object' ? x[k] : (x[k] = {})), o);
  pai[ks.at(-1)] = valor;
}
const mesmo = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Como a importação vai deixar esta lista, montando uma ficha só com ela. */
function comoImporta(caminho, lista) {
  const f = fichaNova();
  por(f, caminho, structuredClone(lista));
  try { return pegar(normalizar(f), caminho); } catch { return null; }
}

/**
 * Tira de cada item os campos que a importação devolve iguais. Testa de verdade:
 * importa a lista sem os campos e devolve os que voltariam diferentes.
 */
function enxugarListas(f) {
  for (const caminho of LISTAS) {
    const lista = pegar(f, caminho);
    if (!Array.isArray(lista) || !lista.length || !lista.every((x) => x && typeof x === 'object' && !Array.isArray(x))) continue;
    const alvo = comoImporta(caminho, lista);
    if (!alvo || alvo.length !== lista.length) continue;
    const enxuta = lista.map((it) => (it.uid ? { uid: it.uid } : {}));
    let certo = false;
    for (let volta = 0; volta < 5 && !certo; volta++) {
      const volta1 = comoImporta(caminho, enxuta);
      if (!volta1 || volta1.length !== lista.length) break;
      certo = true;
      lista.forEach((orig, i) => {
        for (const k of Object.keys(alvo[i])) {
          if (k === 'uid' || mesmo(volta1[i][k], alvo[i][k])) continue;
          if (!(k in orig)) continue;
          enxuta[i][k] = orig[k];
          certo = false;
        }
      });
    }
    if (certo) por(f, caminho, enxuta);
  }
  return f;
}

// Os uids são letras sorteadas: a compressão não consegue encolher. No link viram ~0, ~1, ~2…
const TOKEN = /^(.*:)?~([0-9a-z]+)$/;
const LITERAL = '\u001f';
function trocarTextos(valor, trocar) {
  if (typeof valor === 'string') return trocar(valor);
  if (Array.isArray(valor)) return valor.map((v) => trocarTextos(v, trocar));
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [trocar(k), trocarTextos(v, trocar)]));
  }
  return valor;
}
function encurtarUids(f) {
  const uids = new Map();
  (function juntar(v) {
    if (Array.isArray(v)) v.forEach(juntar);
    else if (v && typeof v === 'object') {
      if (typeof v.uid === 'string' && v.uid && !uids.has(v.uid)) uids.set(v.uid, `~${uids.size.toString(36)}`);
      Object.values(v).forEach(juntar);
    }
  })(f);
  if (!uids.size) return f;
  const trocar = (t) => {
    if (uids.has(t)) return uids.get(t);
    const i = t.lastIndexOf(':');
    if (i >= 0 && uids.has(t.slice(i + 1))) return t.slice(0, i + 1) + uids.get(t.slice(i + 1));
    return TOKEN.test(t) || t.startsWith(LITERAL) ? LITERAL + t : t; // texto digitado que parece um código
  };
  return { ...trocarTextos(f, trocar), _u: uids.size };
}
function voltarUids(f) {
  const n = Number(f?._u) || 0;
  if (!n) return f;
  const novos = new Map();
  const trocar = (t) => {
    if (t.startsWith(LITERAL)) return t.slice(1);
    const m = t.match(TOKEN);
    if (!m || parseInt(m[2], 36) >= n) return t;
    if (!novos.has(m[2])) novos.set(m[2], novoUid());
    return (m[1] || '') + novos.get(m[2]);
  };
  const volta = trocarTextos(f, trocar);
  delete volta._u;
  return volta;
}

// Nomes dos campos viram códigos curtos (0, 1, 2… em base 36). A lista só pode CRESCER no fim:
// mudar a ordem quebraria os links já enviados. Campo fora da lista vai com um ' na frente.
const CHAVES = [
  'nome', 'uid', 'descricao', 'notas', 'atr', 'nivel', 'dano', 'total', 'usados', 'tipo', 'classeUid',
  'oculta', 'srd', 'prof', 'id', 'peso', 'cor', 'qtd', 'tags', 'nomeEn', 'preparada', 'historia', 'car', 'con',
  'des', 'for', 'int', 'sab', 'ca', 'pv', 'atrConj', 'classe', 'conj', 'dv', 'dvUsados', 'escolhas',
  'subclasse', 'subclasseNome', 'ataques', 'max', 'resist', 'temp', 'acrobacia', 'adestrar', 'ajuda',
  'aliados', 'alinhamento', 'altura', 'antecedente', 'aparencia', 'arcanismo', 'atletismo', 'atuacao', 'atual',
  'cabelo', 'campanha', 'caracteristicas', 'classes', 'concentracao', 'condicoes', 'defeitos', 'desloc',
  'deslocamento', 'diario', 'enganacao', 'escolhasRaca', 'espacos', 'espacosAuto', 'etiquetas', 'exaustao',
  'extras', 'falhas', 'foto', 'furtividade', 'idade', 'ideais', 'iniciativaBonus', 'inspiracao', 'intimidacao',
  'intuicao', 'inventario', 'investigacao', 'linkMagia', 'links', 'lista', 'magia', 'medicina', 'mestre',
  'missoes', 'moedas', 'morte', 'natureza', 'notasCarac', 'npcs', 'olhos', 'pactoUsados', 'papel', 'pc', 'pe',
  'pele', 'percepcao', 'pericias', 'personalidade', 'persuasao', 'pl', 'po', 'pp', 'prestidigitacao',
  'proficiencias', 'pvMax', 'raca', 'racaBonusAplicado', 'racaId', 'recursos', 'religiao', 'sessoes',
  'sobrescritas', 'sobrevivencia', 'sucessos', 'tesouros', 'tracos', 'valor', 'versao', 'vinculos', 'xp',
  'acoes', 'ataque', 'bonus', 'companheiros', 'criatura', 'magico', 'sentidos', 'acerto', 'ataqueUid', 'caAlt',
  'n', 'sintonia', 'sintonizado', 'titulo', 'alcance', 'alvos', 'aplicado', 'atitude', 'caAtiva', 'comp',
  'conc', 'concRodada', 'cond', 'data', 'efeitos', 'feita', 'local', 'loot', 'origem', 'preset', 'proprio',
  'quem', 'recarga', 'restam', 'resumo', 'url', 'somarMod', 'escala', 'modo', 'bonusDano', 'vezes', 'tipoDano',
  'duracao', 'cat', 'rodadas', '_u', 'talentos', 'pericia'
];
const CODIGO = new Map(CHAVES.map((k, i) => [k, i.toString(36)]));
function renomear(v, trocar) {
  if (Array.isArray(v)) return v.map((x) => renomear(x, trocar));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [trocar(k), renomear(x, trocar)]));
  return v;
}
const encurtarChaves = (f) => renomear(f, (k) => CODIGO.get(k) ?? `'${k}`);
const voltarChaves = (f) => renomear(f, (k) => (k.startsWith("'") ? k.slice(1) : CHAVES[parseInt(k, 36)] ?? k));

export async function criarLink(ficha, opcoes) {
  const dados = encurtarChaves(encurtarUids(enxugarListas(fichaParaEnviar(ficha, opcoes))));
  const json = new TextEncoder().encode(JSON.stringify(dados));
  const comprimido = await transformar(json, new CompressionStream('deflate-raw'));
  const base = `${location.origin}${location.pathname}`;
  return `${base}${PREFIXO}${VERSAO_LINK}.${paraBase64Url(comprimido)}`;
}

/** Lê a ficha de um link (ou do hash atual). Devolve null se o link não tiver ficha. Abre as versões 1 e 2. */
export async function lerLink(hash = location.hash) {
  if (!hash.startsWith(PREFIXO)) return null;
  const [versao, dados] = hash.slice(PREFIXO.length).split('.');
  if (!['1', '2'].includes(versao) || !dados) throw new ErroApp('o link é de uma versão mais nova do app ou está cortado. Atualize o app ou peça o link de novo');
  if (!('DecompressionStream' in globalThis)) throw new ErroApp('este navegador é antigo demais para abrir o link. Atualize o navegador');
  let ficha;
  try {
    ficha = JSON.parse(new TextDecoder().decode(await transformar(deBase64Url(dados), new DecompressionStream('deflate-raw'))));
  } catch { throw new ErroApp('o link está cortado. Peça para mandarem de novo'); }
  return versao === '2' ? voltarUids(voltarChaves(ficha)) : ficha;
}

/** SVG do QR code, ou '' se o texto for grande demais. */
export function qrSVG(texto) {
  if (texto.length > LIMITE_QR) return '';
  const qr = qrcode(0, 'L');
  qr.addData(texto, 'Byte');
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
}
