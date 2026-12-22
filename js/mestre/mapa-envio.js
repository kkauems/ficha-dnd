// Cartão do mapa: o que ainda não foi para os jogadores, com confirmar e descartar, e o envio na hora.
import { anunciar } from '../ui/anunciar.js';
import { copiarMapa, temPendencia, mapaVisto } from '../mapa/rascunho.js';
import { M, acao, editor } from './estado.js';
import { mudou, envioNaHora, mudarEnvioNaHora } from './dados.js';
import { soltarImagens } from './imagens.js';
import { AV, sessaoDaqui } from './ao-vivo.js';
import { janelaAberta } from './mapa-janela.js';

/** Há quem veja o mapa agora: a janela dos jogadores ou a sessão ao vivo. */
const temPublico = () => janelaAberta() || (AV.fase === 'aberta' && Boolean(sessaoDaqui()) && sessaoDaqui().opcoes.mapa !== 'nao');

/**
 * A faixa acima do mapa, ou '' se ninguém está vendo. Em dia, ela fica no mesmo lugar (com o que veio em `emDia`),
 * para o mapa não pular debaixo do mouse quando aparece uma mudança.
 */
export function linhaEnvio(emDia = '') {
  const { combate } = M.camp;
  if (!combate.mapa || !temPublico()) return '';
  if (!temPendencia(combate)) return `<div class="mapa-envio em-dia">${emDia || '<p class="dica">Os jogadores veem o mapa como está aqui.</p>'}</div>`;
  const nunca = !mapaVisto(combate);
  return `
    <div class="mapa-envio" role="status">
      <p>${nunca ? 'Os jogadores ainda não veem este mapa.' : 'Há mudanças que os jogadores ainda não veem.'}</p>
      <button type="button" class="botao pequeno destaque" data-m="mapa-publicar">Mostrar aos jogadores</button>
      ${nunca ? '' : '<button type="button" class="link" data-m="mapa-descartar">Descartar mudanças</button>'}
    </div>`;
}

/** Sem sessão ao vivo, a janela também precisa de um jeito de mostrar os inimigos antes do combate. */
export function linhaAntesDoCombate() {
  const { combate } = M.camp;
  if (!janelaAberta() || sessaoDaqui() || combate.vez) return '';
  if (!combate.lista.some((x) => x.tipo === 'mon' && !x.aliado && !x.oculto && combate.mapa?.pecas[x.uid])) return '';
  return `<p class="dica">${combate.aVista ? 'A janela já mostra os inimigos, antes do combate.' : 'Os inimigos aparecem na janela quando o combate começar.'}
    <button type="button" class="link" data-m="mapa-a-vista">${combate.aVista ? 'Esconder' : 'Mostrar já'}</button></p>`;
}

export const marcadorNaHora = () => `
  <label class="marcador"><input type="checkbox" data-m-envio ${envioNaHora() ? 'checked' : ''}><span>Enviar cada mudança aos jogadores na hora</span></label>`;

acao('mapa-publicar', () => {
  const { combate } = M.camp;
  const antigo = mapaVisto(combate)?.fundo;
  combate.publicado = copiarMapa(combate.mapa);
  mudou();
  soltarImagens([antigo]);
  anunciar('Mapa enviado aos jogadores'); // sem aviso na tela: ele cobriria o mapa
});
acao('mapa-descartar', () => {
  const { combate } = M.camp;
  const antigo = combate.mapa?.fundo;
  combate.mapa = copiarMapa(mapaVisto(combate));
  mudou();
  soltarImagens([antigo]);
});
acao('mapa-a-vista', () => { M.camp.combate.aVista = !M.camp.combate.aVista; mudou(); });
editor((el, ev) => {
  if (el.dataset?.mEnvio === undefined) return false;
  if (ev.type !== 'change') return true;
  mudarEnvioNaHora(el.checked);
  mudou();
  return true;
});
