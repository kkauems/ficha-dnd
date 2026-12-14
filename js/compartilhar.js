// Compartilhar a ficha por link ou QR code.
// A ficha vai comprimida dentro do próprio link, depois do "#": não passa por nenhum servidor.

import qrcode from './lib/qrcode.js';
import { fichaNova, novaClasse } from './regras.js';

const PREFIXO = '#ficha=';
const VERSAO_LINK = '1';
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

export async function criarLink(ficha, opcoes) {
  const json = new TextEncoder().encode(JSON.stringify(fichaParaEnviar(ficha, opcoes)));
  const comprimido = await transformar(json, new CompressionStream('deflate-raw'));
  const base = `${location.origin}${location.pathname}`;
  return `${base}${PREFIXO}${VERSAO_LINK}.${paraBase64Url(comprimido)}`;
}

/** Lê a ficha de um link (ou do hash atual). Devolve null se o link não tiver ficha. */
export async function lerLink(hash = location.hash) {
  if (!hash.startsWith(PREFIXO)) return null;
  const [versao, dados] = hash.slice(PREFIXO.length).split('.');
  if (versao !== VERSAO_LINK || !dados) throw new Error('link de uma versão diferente do app');
  const bytes = await transformar(deBase64Url(dados), new DecompressionStream('deflate-raw'));
  return JSON.parse(new TextDecoder().decode(bytes));
}

/** SVG do QR code, ou '' se o texto for grande demais. */
export function qrSVG(texto) {
  if (texto.length > LIMITE_QR) return '';
  const qr = qrcode(0, 'L');
  qr.addData(texto, 'Byte');
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
}
