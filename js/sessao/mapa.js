// Mapa na sessão ao vivo: o que vai para os jogadores e a leitura do que chega. Só contas, sem rede nem tela.
// A névoa e as criaturas escondidas são tiradas por mapaPublico (js/mapa/regras.js); a imagem já sai pintada.
import { mapaPublico, normalizarMapa } from '../mapa/regras.js';
import { lerCor } from '../nucleo/cor.js';

/** Quando os jogadores veem o mapa: durante o combate (padrão), sempre ou nunca. */
export const QUANDO_MAPA = { combate: 'Durante o combate', sempre: 'Sempre', nao: 'Não mostrar' };
export const mapaAparece = (combate, quando = 'combate') => Boolean(combate.mapa) && (quando === 'sempre' || (quando === 'combate' && Boolean(combate.vez)));

/** Inimigo com a peça inteira debaixo da névoa. Aliado aparece sempre. */
export const naNevoa = (mapa, x) => x.tipo === 'mon' && !x.aliado && Boolean(mapa.pecas[x.uid]) && !mapaPublico(mapa, [{ ...x, oculto: false }]).pecas[x.uid];
/**
 * A ordem de iniciativa com quem está na névoa contado como escondido: a lista não entrega o que o mapa esconde.
 * `mesa` é o rascunho do mestre: vale para quem ainda não tem peça no mapa que os jogadores veem.
 */
export const comNevoa = (mapa, ordem, mesa = null) => ordem.map((x) => {
  const onde = mapa?.pecas[x.uid] ? mapa : mesa;
  return onde && naNevoa(onde, x) ? { ...x, oculto: true } : x;
});

/**
 * O mapa que os jogadores recebem. `img` é a versão da imagem publicada (0 = sem imagem).
 * Fora do combate só vão o grupo e os aliados, como na lista: inimigo preparado só aparece se o mestre mandar.
 */
export function montarMapa({ mapa, ordem, emCombate, aVista = false, contaDoCartao, corDoCartao = () => '', img }) {
  const lista = emCombate || aVista ? ordem : ordem.filter((x) => x.tipo === 'pj' || x.aliado);
  const { col, lin, nevoa, pecas, desenhos } = mapaPublico(mapa, lista);
  const quem = lista.filter((x) => pecas[x.uid]).map((x) => {
    const conta = x.tipo === 'pj' ? contaDoCartao(x.ref) : '';
    const cor = x.tipo === 'pj' ? lerCor(corDoCartao(x.ref)) : '';
    return {
      uid: x.uid, tipo: x.tipo, ...(x.aliado ? { aliado: true } : {}), nome: x.apelido || x.nome, ...(conta ? { conta } : {}), ...(cor ? { cor } : {}),
      ...(x.tipo === 'mon' && x.pvMax > 0 && x.pv <= 0 ? { caido: true } : {}),
    };
  });
  return { v: 1, col, lin, nevoa, pecas, desenhos, quem, base: mapa.fundo, img };
}

const txt = (v, n) => String(v ?? '').slice(0, n);
/** Lê o mapa recebido: { mapa, quem, base, img }, ou null quando o mestre não está mostrando mapa. */
export function lerMapa(texto) {
  let o;
  try { o = JSON.parse(texto); } catch { return null; }
  const mapa = o?.col ? normalizarMapa(o) : null;
  if (!mapa) return null;
  const quem = (Array.isArray(o.quem) ? o.quem : []).filter((x) => x && mapa.pecas[x.uid]).map((x) => ({
    uid: txt(x.uid, 40), tipo: x.tipo === 'mon' ? 'mon' : 'pj', aliado: x.aliado === true, nome: txt(x.nome, 80) || 'Sem nome', conta: txt(x.conta, 128), cor: lerCor(x.cor),
    pvMax: 1, pv: x.caido ? 0 : 1, // só para o desenho marcar quem caiu
  }));
  return { mapa, quem, base: txt(o.base, 60), img: Number(o.img) || 0 };
}
/** A imagem recebida, só se for mesmo um JPEG em texto. */
export const lerImagem = (texto) => (/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(texto || '') ? texto : '');
