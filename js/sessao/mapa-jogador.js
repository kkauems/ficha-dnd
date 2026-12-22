// Mapa da sessão no aparelho do jogador: guarda o que chegou do mestre e busca a imagem quando ela muda.
// O desenho fica em js/abas/sessao-mapa.js.
import { lerImagem, lerMapa } from './mapa.js';

/** dados: resultado de lerMapa ou null; url: imagem de fundo já baixada. */
export const MAPA = { dados: null, url: '' };
let baixada = 0; // versão da imagem em `url`, ou a que está a caminho
let ouvinte = () => {};
export const aoMudarMapa = (fn) => { ouvinte = fn; };

function trocarImagem(texto) {
  if (MAPA.url) URL.revokeObjectURL(MAPA.url);
  const dados = lerImagem(texto);
  MAPA.url = dados ? URL.createObjectURL(new Blob([Uint8Array.from(atob(dados.slice(dados.indexOf(',') + 1)), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })) : '';
}

/** `buscar()` devolve o texto da imagem publicada. Enquanto ela não chega, fica a anterior: a névoa nova já cobre. */
export async function receberMapa(texto, buscar) {
  const antes = MAPA.dados;
  const novo = lerMapa(texto);
  if (MAPA.url && (!novo?.img || novo.base !== antes?.base)) trocarImagem('');
  MAPA.dados = novo;
  if (!novo?.img) baixada = 0;
  ouvinte();
  if (!novo?.img || novo.img === baixada) return;
  const pedida = baixada = novo.img;
  try {
    const imagem = await buscar();
    if (baixada !== pedida) return; // já veio outra mais nova
    trocarImagem(imagem);
    ouvinte();
  } catch { if (baixada === pedida) baixada = 0; } // sem internet: tenta na próxima mudança
}

export function esquecerMapa() {
  trocarImagem('');
  MAPA.dados = null;
  baixada = 0;
}
