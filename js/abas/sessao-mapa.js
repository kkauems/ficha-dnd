// Mapa na aba Sessão do jogador: o quadriculado do mestre, sem o que está na névoa. Dá para aproximar e ver nomes.
import { htmlMapa } from '../mapa/desenho.js';
import { registrar } from '../nucleo/acoes.js';
import { desenhar } from '../nucleo/estado.js';
import { $, esc } from '../nucleo/utilidades.js';
import { lerPersonagem } from '../armazenamento.js';
import { S } from '../sessao/jogador.js';
import { MAPA, aoMudarMapa } from '../sessao/mapa-jogador.js';
import { toast } from '../interface.js';
import { movimento, alcance } from '../sessao/turno.js';
import { meu, minhaAgora, movimentoDoTurno, mover, estadoDoMovimento, comPendente } from '../sessao/turno-jogador.js';

const ZOOM_MAX = 5;
const est = { zoom: 1, nomes: false, x: 0, y: 0, movendo: false };
const podeMover = () => minhaAgora() && Boolean(MAPA.dados.mapa.pecas[meu().id]);
const minha = (x) => Boolean(x.conta) && x.conta === S.conta;

function quadro() {
  const { mapa, quem } = MAPA.dados;
  const foto = lerPersonagem(S.dados.ficha)?.historia?.foto || '';
  const espera = Boolean(estadoDoMovimento()?.casa);
  const eu = (x) => ({ ...x, nome: `${x.nome} (você${espera ? ', esperando o mestre' : ''})`, pendente: espera });
  const visto = comPendente(mapa);
  const casas = est.movendo && podeMover() ? alcance(visto, meu().id, movimentoDoTurno().resta) : [];
  return htmlMapa(visto, quem.map((x) => (minha(x) ? eu(x) : x)), {
    leitura: true, alcance: casas, url: MAPA.url, zoom: est.zoom, vez: S.mesa?.emCombate ? S.mesa.vez : '', foto: (x) => (minha(x) ? foto : ''),
  });
}

export function cartaoMapaSessao() {
  if (!MAPA.dados) return '';
  queueMicrotask(voltarRolagem); // depois que a aba entra na página
  return `
    <section class="cartao larga sv-mapa ${est.nomes ? 'com-nomes' : ''} ${est.movendo && podeMover() ? 'movendo' : ''}">
      <h2>Mapa <small>cada quadrado vale 1,5 m</small></h2>
      ${quadro()}
      ${est.movendo && podeMover() ? '<p class="dica">Toque numa casa destacada.</p>' : ''}
      ${avisoDoMovimento()}
      <div class="sv-mapa-barra">
        ${podeMover() ? `<button type="button" class="botao pequeno ${est.movendo ? 'destaque' : ''}" data-acao="sessao-mapa-mover" aria-pressed="${est.movendo}">Mover</button>` : ''}
        <button type="button" class="botao pequeno" data-acao="sessao-mapa-nomes" aria-pressed="${est.nomes}">Nomes</button>
        <button type="button" class="icone" data-acao="sessao-mapa-zoom" data-v="menos" aria-label="Afastar" ${est.zoom <= 1 ? 'disabled' : ''}>−</button>
        <button type="button" class="icone" data-acao="sessao-mapa-zoom" data-v="mais" aria-label="Aproximar" ${est.zoom >= ZOOM_MAX ? 'disabled' : ''}>+</button>
      </div>
    </section>`;
}

/** Por que a peça ainda não andou (ou não vai andar). */
export function avisoDoMovimento() {
  const e = estadoDoMovimento();
  return e ? `<p class="sv-mov-aviso ${e.casa ? '' : 'nao'}" role="status">${esc(e.aviso)}</p>` : '';
}

const area = () => $('.sv-mapa .mapa-area');
function voltarRolagem() {
  const a = area();
  if (a) { a.scrollLeft = est.x; a.scrollTop = est.y; }
}
document.addEventListener('scroll', (ev) => {
  if (ev.target === area()) Object.assign(est, { x: ev.target.scrollLeft, y: ev.target.scrollTop });
}, true);

/** Troca só o quadro, para quem está arrastando o mapa com o dedo não perder o lugar. */
aoMudarMapa(() => {
  const a = area();
  if (!a || !MAPA.dados) { if (S.fase === 'dentro' && $('.sv-placar')) desenhar(); return; }
  const novo = document.createRange().createContextualFragment(quadro()).firstElementChild;
  const [velha, nova] = [$('.mapa-fundo', a), $('.mapa-fundo', novo)];
  if (velha && nova && velha.src === nova.src) nova.replaceWith(velha); // a mesma imagem não pisca
  a.style.cssText = novo.style.cssText;
  a.replaceChildren(...novo.children);
});

registrar('sessao-mapa-nomes', () => { est.nomes = !est.nomes; desenhar(); });
registrar('sessao-mapa-zoom', (alvo) => {
  const a = area();
  const { mapa, quem } = MAPA.dados;
  const antes = est.zoom;
  est.zoom = Math.min(ZOOM_MAX, Math.max(1, antes * (alvo.dataset.v === 'mais' ? 1.5 : 1 / 1.5)));
  if (est.zoom < 1.1) est.zoom = 1;
  // Partindo do mapa inteiro, aproxima na própria peça; depois, mantém o centro.
  const eu = antes === 1 && mapa.pecas[quem.find(minha)?.uid];
  const { width, height } = $('.mapa-quadro', a).getBoundingClientRect();
  const [fx, fy] = eu ? [(eu[0] + eu[2] / 2) / mapa.col, (eu[1] + eu[2] / 2) / mapa.lin] : [(a.scrollLeft + a.clientWidth / 2) / width, (a.scrollTop + a.clientHeight / 2) / height];
  desenhar();
  const n = $('.sv-mapa .mapa-quadro').getBoundingClientRect();
  const b = area();
  Object.assign(est, { x: fx * n.width - b.clientWidth / 2, y: fy * n.height - b.clientHeight / 2 });
  voltarRolagem();
});
registrar('sessao-mapa-mover', () => { est.movendo = !est.movendo; desenhar(); });

// Com "Mover" ligado, o toque numa casa leva a própria peça até ela.
document.addEventListener('click', (ev) => {
  const quadro = est.movendo && ev.target.closest?.('.sv-mapa .mapa-quadro');
  if (!quadro || !podeMover()) return;
  const { mapa } = MAPA.dados;
  const r = quadro.getBoundingClientRect();
  const casa = [Math.floor(((ev.clientX - r.left) / r.width) * mapa.col), Math.floor(((ev.clientY - r.top) / r.height) * mapa.lin)];
  const m = movimento(comPendente(mapa), meu().id, casa, movimentoDoTurno().resta);
  if (m.erro !== undefined) { if (m.erro) toast(m.erro, 'aviso'); return; }
  mover(m.casa, m.passos);
  est.movendo = false;
  desenhar();
  // O aviso muda sozinho se o mestre demorar.
  setTimeout(desenhar, 1500);
  setTimeout(desenhar, 9000);
});
