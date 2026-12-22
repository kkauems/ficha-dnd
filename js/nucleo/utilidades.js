// Utilidades sem estado: seletores do DOM, escape de HTML e caminhos ("pv.atual") em objetos.
import { ATRIBUTOS } from '../regras.js';

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function lerCaminho(obj, caminho) {
  return caminho.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
}

export function gravarCaminho(obj, caminho, valor) {
  const partes = caminho.split('.');
  const ultimo = partes.pop();
  const alvo = partes.reduce((o, k) => o[k], obj);
  alvo[ultimo] = valor;
}

export const nomeAtr = (id) => ATRIBUTOS.find((a) => a.id === id)?.sigla ?? '';

/** Baixa um arquivo (File ou Blob com nome) pelo navegador. */
export function baixarArquivo(arquivo) {
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = url;
  link.download = arquivo.name;
  document.body.appendChild(link);
  link.click();
  link.parentNode.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/**
 * Limita o número digitado ao min/max do campo (e a inteiro quando o teclado é numérico).
 * Enquanto a pessoa digita (`final` falso), um valor fora dos limites é ignorado (devolve null);
 * ao terminar (`final` verdadeiro), o valor é corrigido para o limite mais próximo.
 */
export function limitarNumero(valor, { min = '', max = '', inteiro = false } = {}, final = false) {
  let v = inteiro ? Math.round(valor) : valor;
  const lo = min === '' ? -Infinity : Number(min);
  const hi = max === '' ? Infinity : Number(max);
  if (v >= lo && v <= hi) return v === valor || final ? v : null;
  return final ? Math.min(hi, Math.max(lo, v)) : null;
}

/** Hora do aparelho para as notas da sessão: "20:41". */
export const horaAgora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
/** "agora há pouco", "há 12 min" ou a data e a hora. */
export function haQuanto(ms) {
  const min = Math.round((Date.now() - ms) / 60000);
  return min < 1 ? 'agora há pouco' : min < 60 ? `há ${min} min` : new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
