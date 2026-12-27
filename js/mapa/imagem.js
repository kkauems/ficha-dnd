// Imagem de fundo do mapa: reduzida e guardada em IndexedDB (o localStorage não comporta), e a versão pública,
// em que a parte coberta pela névoa já sai pintada do aparelho do mestre.

import { coberto } from './regras.js';
import { ErroApp, IMAGEM_RUIM } from '../nucleo/erros.js';

const BANCO = 'ficha-dnd-mapas';
const LOJA = 'imagens';
const TINTA = '#0f151e'; // névoa: o fundo da noite

function banco() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function pedir(modo, fn) {
  const db = await banco();
  try {
    return await new Promise((resolve, reject) => {
      const t = db.transaction(LOJA, modo);
      const r = fn(t.objectStore(LOJA));
      t.oncomplete = () => resolve(r.result);
      t.onerror = t.onabort = () => reject(t.error);
    });
  } finally { db.close(); }
}
const ler = (id) => pedir('readonly', (l) => l.get(id));

/** Guarda a imagem (Blob) e devolve o id. O id só vem de fora quando a imagem chega da conta Google. */
export async function guardarImagem(blob, id = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`) {
  await pedir('readwrite', (l) => l.put(blob, id));
  return id;
}
export async function apagarImagem(id) {
  if (!id) return;
  const a = abertas.get(id);
  if (a?.url) URL.revokeObjectURL(a.url);
  abertas.delete(id);
  try { await pedir('readwrite', (l) => l.delete(id)); } catch { /* sem IndexedDB: nada a apagar */ }
}

const abrirImagem = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new ErroApp(IMAGEM_RUIM));
  img.src = src;
});

const abertas = new Map(); // id → {url, w, h}; w = 0 enquanto carrega
/** {url, w, h} da imagem guardada, ou null. Na primeira vez carrega e chama `pronto` quando puder desenhar. */
export function imagemAberta(id, pronto) {
  if (!id) return null;
  const a = abertas.get(id);
  if (a) return a.w ? a : null;
  abertas.set(id, { url: '', w: 0, h: 0 });
  carregar(id).then((nova) => { if (nova) pronto?.(); });
  return null;
}
async function carregar(id) {
  try {
    const blob = await ler(id);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    const img = await abrirImagem(url);
    const nova = { url, w: img.naturalWidth, h: img.naturalHeight };
    abertas.set(id, nova);
    return nova;
  } catch { return null; }
}

const paraJpeg = (tela, q) => new Promise((resolve) => { tela.toBlob(resolve, 'image/jpeg', q); });
/** JPEG até `limite` bytes: baixa a qualidade e, se não bastar, o tamanho. */
async function comprimir(desenhar, w, h, limite) {
  let escala = 1;
  for (;;) {
    const tela = document.createElement('canvas');
    tela.width = Math.max(1, Math.round(w * escala));
    tela.height = Math.max(1, Math.round(h * escala));
    desenhar(tela.getContext('2d'), tela.width, tela.height);
    for (const q of [0.82, 0.7, 0.55]) {
      const blob = await paraJpeg(tela, q);
      if (!blob) throw new ErroApp(IMAGEM_RUIM);
      if (blob.size <= limite) return blob;
    }
    escala *= 0.8;
  }
}

/** Reduz um arquivo de imagem para caber no aparelho. */
export async function reduzirImagem(arquivo, { lado = 1800, limite = 600_000 } = {}) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await abrirImagem(url);
    const e = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    return await comprimir((c, w, h) => { c.fillStyle = TINTA; c.fillRect(0, 0, w, h); c.drawImage(img, 0, 0, w, h); }, img.naturalWidth * e, img.naturalHeight * e, limite);
  } finally { URL.revokeObjectURL(url); }
}

/**
 * Imagem que pode ir para os jogadores (data URL JPEG), ou '' se o mapa não tem imagem.
 * Os quadrados cobertos são pintados antes de converter: nada deles sai do aparelho.
 */
export async function imagemPublica(mapa, { lado = 1280, limite = 400_000 } = {}) {
  if (!mapa?.fundo) return '';
  const a = abertas.get(mapa.fundo);
  const pronta = a?.w ? a : await carregar(mapa.fundo);
  if (!pronta) return '';
  const img = await abrirImagem(pronta.url);
  const e = Math.min(1, lado / Math.max(pronta.w, pronta.h));
  const blob = await comprimir((c, w, h) => {
    c.drawImage(img, 0, 0, w, h);
    c.fillStyle = TINTA;
    const [cw, ch] = [w / mapa.col, h / mapa.lin];
    for (let y = 0; y < mapa.lin; y++) for (let x = 0; x < mapa.col; x++) if (coberto(mapa, x, y)) c.fillRect(Math.floor(x * cw), Math.floor(y * ch), Math.ceil(cw) + 1, Math.ceil(ch) + 1);
  }, pronta.w * e, pronta.h * e, limite);
  return paraTexto(blob);
}

/** Blob → data URL (backup e envio) e de volta. */
export const paraTexto = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});
export const textoDaImagem = async (id) => { try { const b = id && await ler(id); return b ? await paraTexto(b) : ''; } catch { return ''; } };
export async function guardarTexto(dataUrl, id) {
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl || '')) return '';
  const bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  return guardarImagem(new Blob([bytes], { type: dataUrl.slice(5, dataUrl.indexOf(';')) }), id);
}
