// Mapa na sessão ao vivo, lado do mestre: publica o quadriculado e a imagem já com a névoa pintada.
// A imagem só vai de novo quando ela, o tamanho ou a névoa mudam; mover peças manda só as posições.
import { imagemPublica } from '../mapa/imagem.js';
import { mapaAparece, montarMapa } from '../sessao/mapa.js';
import { mapaVisto } from '../mapa/rascunho.js';
import { M, pjPorUid } from './estado.js';

let ultimo = null; // null: ainda não publicou nada nesta conexão
let imagem = { chave: '', versao: 0 };
let vez = Promise.resolve(); // uma publicação por vez, para a imagem e a névoa andarem juntas

export function esquecerMapa() { ultimo = null; imagem = { chave: '', versao: 0 }; }

/** Publica o mapa, se mudou. `ordem` já vem com quem está na névoa contado como escondido. Devolve true se gravou. */
export function publicarMapa(tr, q, s, ordem, contaDoCartao) {
  const feito = vez.then(() => gravar(tr, q, s, ordem, contaDoCartao));
  vez = feito.catch(() => {});
  return feito;
}

async function gravar(tr, q, s, ordem, contaDoCartao) {
  const combate = { ...M.camp.combate, mapa: mapaVisto(M.camp.combate) };
  if (!mapaAparece(combate, s.opcoes.mapa)) {
    if (ultimo === '') return false;
    await tr.mestre.publicarMapa(q, s, '', '');
    esquecerMapa();
    ultimo = '';
    return true;
  }
  const mapa = structuredClone(combate.mapa); // converter a imagem demora: a névoa não pode mudar no meio
  const chave = mapa.fundo ? [mapa.fundo, mapa.col, mapa.lin, mapa.nevoa].join('|') : '';
  let nova; // undefined: a imagem publicada continua valendo
  let { versao } = imagem;
  if (chave !== imagem.chave || ultimo === null) {
    nova = chave ? await imagemPublica(mapa, { limite: 300_000 }) : '';
    versao = nova ? Date.now() : 0;
  }
  const dados = JSON.stringify(montarMapa({ mapa, ordem, emCombate: Boolean(combate.vez), aVista: combate.aVista, contaDoCartao, corDoCartao: (ref) => pjPorUid(ref)?.cor, img: versao }));
  if (dados === ultimo) return false;
  await tr.mestre.publicarMapa(q, s, dados, nova);
  imagem = { chave, versao };
  ultimo = dados;
  return true;
}
