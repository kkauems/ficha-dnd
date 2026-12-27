// Mapa quadriculado na mesa do computador: barra de ferramentas, ajustes, bandeja de quem está fora e as ações.
// Arrastar, medir e revelar com o mouse ficam em mapa-gestos.js; as regras e o desenho, em js/mapa/.

import { confirmar } from '../interface.js';
import { MIN, MAX, novoMapa, colocar, vagaLivre, porTodos, tirarSemDono, ladoDoTamanho, ligarNevoa, pintarNevoa, redimensionar } from '../mapa/regras.js';
import { htmlMapa, htmlPeca } from '../mapa/desenho.js';
import { imagemAberta, reduzirImagem, guardarImagem } from '../mapa/imagem.js';
import { $, M, pjPorUid, combPorUid, acao, editor } from './estado.js';
import { mudou } from './dados.js';
import { desfazivel } from './desfazer.js';
import { soltarImagens } from './imagens.js';
import { ordenados } from './entradas.js';
import { carregarMonstros } from './folha.js';
import { botaoArea } from './area.js';
import { abrirCartaoDe } from '../ui/cartoes.js';
import { linhaMapaAoVivo } from './cartao-sessao.js';
import { lapis, barraDesenho } from './mapa-desenho.js';
import { linhaEnvio, linhaAntesDoCombate, marcadorNaHora } from './mapa-envio.js';
import { avisarErro } from '../ui/erros.js';

const est = { ferramenta: 'mover', zoom: 1, ajustes: false, amplo: false, ocupado: false };
export const mapaAtual = () => M.camp.combate.mapa;
export const mapaAmplo = () => est.amplo && Boolean(mapaAtual());
export const ferramenta = () => est.ferramenta;
const redesenhar = () => { if (M.camp) M.ctx.render(); };

/** Quadrados de lado do combatente: o que está no mapa ou o tamanho da criatura. */
export function ladoDe(x) {
  const p = mapaAtual()?.pecas[x.uid];
  return p ? p[2] : ladoDoTamanho(x.ed?.tamanho || (x.srd && M.monstros?.find((m) => m.id === x.srd)?.tam));
}
const foto = (x) => (x.tipo === 'pj' && pjPorUid(x.ref)?.foto) || '';
const cor = (x) => (x.tipo === 'pj' && pjPorUid(x.ref)?.cor) || '';

function vazio() {
  return `
    <section class="cartao mapa-cartao">
      <h2>Mapa</h2>
      <p class="dica">Um quadriculado para pôr os personagens e os inimigos do combate. Cada quadrado vale 1,5 m. Com a imagem de um mapa seu, a névoa esconde o que o grupo ainda não viu.</p>
      <div class="botoes">
        <button type="button" class="botao destaque" data-m="mapa-imagem">${est.ocupado ? 'Preparando a imagem…' : 'Usar uma imagem'}</button>
        <button type="button" class="botao" data-m="mapa-novo">Mapa em branco</button>
      </div>
    </section>`;
}

const FERRAMENTAS = [['mover', 'Mover'], ['medir', 'Medir'], ['desenhar', 'Desenhar'], ['nevoa', 'Névoa']];
const naNevoa = () => est.ferramenta === 'revelar' || est.ferramenta === 'cobrir';
const botaoFer = (id, nome, ativo) => `<button type="button" class="botao pequeno" data-m="mapa-ferramenta" data-v="${id}" aria-pressed="${ativo}">${nome}</button>`;

function barra(mapa) {
  return `
    <div class="mapa-barra">
      <div class="mapa-grupo" role="group" aria-label="Ferramenta">
        ${FERRAMENTAS.map(([id, nome]) => botaoFer(id, nome, !M.area && (id === 'nevoa' ? naNevoa() : est.ferramenta === id))).join('')}
      </div>
      ${botaoArea()}
      <div class="mapa-grupo mapa-fim">
        <button type="button" class="botao pequeno" data-m="mapa-janela">Janela dos jogadores</button>
        <button type="button" class="icone" data-m="mapa-zoom" data-v="menos" aria-label="Afastar" ${est.zoom <= 1 ? 'disabled' : ''}>−</button>
        <button type="button" class="icone" data-m="mapa-zoom" data-v="mais" aria-label="Aproximar" ${est.zoom >= 5 ? 'disabled' : ''}>+</button>
        <button type="button" class="botao pequeno" data-m="mapa-amplo" aria-pressed="${est.amplo}">Ampliar</button>
        <button type="button" class="botao pequeno" data-m="mapa-ajustes" aria-expanded="${est.ajustes}">Ajustes</button>
      </div>
    </div>
    ${est.ferramenta === 'desenhar' && !M.area ? barraDesenho() : ''}
    ${naNevoa() && !M.area ? `
    <div class="mapa-barra">
      ${mapa.nevoa === null
        ? '<button type="button" class="botao pequeno destaque" data-m="mapa-nevoa" data-v="ligar">Cobrir o mapa todo</button><p class="dica">Depois, arraste sobre as salas para revelar aos poucos. Os jogadores só recebem o que estiver revelado.</p>'
        : `<div class="mapa-grupo" role="group" aria-label="Névoa">${botaoFer('revelar', 'Revelar', est.ferramenta === 'revelar')}${botaoFer('cobrir', 'Cobrir', est.ferramenta === 'cobrir')}</div>
          <p class="dica">Arraste sobre a área.</p>
          <div class="mapa-grupo mapa-fim"><button type="button" class="link" data-m="mapa-nevoa" data-v="tudo">Revelar tudo</button><button type="button" class="link" data-m="mapa-nevoa" data-v="ligar">Cobrir tudo</button><button type="button" class="link" data-m="mapa-nevoa" data-v="desligar">Tirar a névoa</button></div>`}
    </div>` : ''}
    ${est.ajustes ? `
    <div class="mapa-barra">
      <label class="campo"><span>Largura (quadrados)</span><input type="number" inputmode="numeric" min="${MIN}" max="${MAX}" data-m-mapa="col" value="${mapa.col}"></label>
      <label class="campo"><span>Altura</span><input type="number" inputmode="numeric" min="${MIN}" max="${MAX}" data-m-mapa="lin" value="${mapa.lin}"></label>
      <button type="button" class="botao pequeno" data-m="mapa-imagem">${est.ocupado ? 'Preparando…' : mapa.fundo ? 'Trocar imagem' : 'Pôr imagem'}</button>
      ${mapa.fundo ? '<button type="button" class="link" data-m="mapa-sem-imagem">Tirar imagem</button>' : ''}
      <button type="button" class="link perigo" data-m="mapa-apagar">Apagar mapa</button>
      ${marcadorNaHora()}
      ${mapa.fundo ? '<p class="dica">Ajuste a largura até o quadriculado bater com o da imagem. A altura acompanha.</p>' : ''}
    </div>` : ''}`;
}

export function cartaoMapa(vez, sel) {
  const mapa = mapaAtual();
  if (!mapa) return vazio();
  const lista = ordenados();
  tirarSemDono(mapa, lista);
  if (!M.monstros && lista.some((x) => x.srd)) carregarMonstros(); // o tamanho das peças vem de lá
  const op = {
    url: imagemAberta(mapa.fundo, redesenhar)?.url || '', foto, cor, zoom: est.zoom, vez: vez?.uid || '', sel: M.area || sel?.uid === vez?.uid ? '' : sel?.uid || '', marcados: M.area,
    modo: M.area ? 'circulo' : est.ferramenta === 'desenhar' && lapis.forma === 'borracha' ? 'borracha' : est.ferramenta,
  };
  const foraDoMapa = lista.filter((x) => !mapa.pecas[x.uid]);
  return `
    <section class="cartao mapa-cartao">
      <h2>Mapa</h2>
      ${barra(mapa)}
      ${linhaEnvio(linhaMapaAoVivo()) || linhaMapaAoVivo()}
      ${linhaAntesDoCombate()}
      ${htmlMapa(mapa, lista, op)}
      ${foraDoMapa.length ? `
      <div class="mapa-bandeja">
        <span class="dica">Fora do mapa</span>
        ${foraDoMapa.map((x) => htmlPeca(x, null, { ...op, marcados: null })).join('')}
        <button type="button" class="botao pequeno" data-m="mapa-por-todos">Pôr todos</button>
      </div>` : lista.length ? '' : '<p class="dica">Ponha o grupo e os inimigos no combate para as peças aparecerem aqui.</p>'}
    </section>`;
}

/** Na ficha ao lado, o que vale só no mapa: tamanho da peça e tirar dele. */
export function htmlNoMapa(x) {
  const p = mapaAtual()?.pecas[x.uid];
  if (!p) return '';
  return `
    <h3>No mapa</h3>
    <div class="mapa-grupo mapa-lados" role="group" aria-label="Tamanho da peça">
      ${[1, 2, 3, 4].map((l) => `<button type="button" class="botao pequeno" data-m="mapa-lado" data-uid="${x.uid}" data-v="${l}" aria-pressed="${p[2] === l}">${l}×${l}</button>`).join('')}
      <button type="button" class="link" data-m="mapa-tirar" data-uid="${x.uid}">Tirar do mapa</button>
    </div>`;
}

/** Aproxima ou afasta mantendo no lugar o ponto da tela dado (ou o centro). */
export function darZoom(novo, clienteX, clienteY) {
  const area = $('.mapa-area');
  const quadro = $('.mapa-quadro');
  if (!area) return;
  const v = area.getBoundingClientRect();
  const q = quadro.getBoundingClientRect();
  const px = clienteX ?? v.left + v.width / 2;
  const py = clienteY ?? v.top + v.height / 2;
  const [fx, fy] = [(px - q.left) / q.width, (py - q.top) / q.height];
  est.zoom = Math.min(5, Math.max(1, novo));
  area.style.setProperty('--zoom', est.zoom);
  const d = quadro.getBoundingClientRect();
  area.scrollLeft += d.left + fx * d.width - px;
  area.scrollTop += d.top + fy * d.height - py;
}
export const zoomAtual = () => est.zoom;

/** Abre o cartão do mapa, se estiver recolhido, e leva a coluna do centro até ele. */
export function mostrarMapa() {
  // Na Mesa do computador o mapa é uma das partes do centro.
  sessionStorage.setItem('ficha-dnd:mesaParte', 'mapa');
  if (M.larga) M.ctx.render();
  const cartao = $('.mapa-cartao');
  if (!cartao) return;
  abrirCartaoDe(cartao.querySelector('h2'));
  cartao.scrollIntoView({ block: 'nearest' });
}
acao('mapa-ver', mostrarMapa);
acao('mapa-novo', () => { M.camp.combate.mapa = novoMapa(20, 18); est.zoom = 1; mudou(); });
acao('mapa-ferramenta', (alvo) => {
  if (M.area) M.area = null;
  est.ferramenta = alvo.dataset.v === 'nevoa' ? (naNevoa() ? est.ferramenta : 'revelar') : alvo.dataset.v;
  M.ctx.render();
});
acao('mapa-zoom', (alvo) => { darZoom(est.zoom * (alvo.dataset.v === 'mais' ? 1.4 : 1 / 1.4)); M.ctx.render(); });
acao('mapa-amplo', () => { est.amplo = !est.amplo; M.ctx.render(); });
acao('mapa-ajustes', () => { est.ajustes = !est.ajustes; M.ctx.render(); });
acao('mapa-por-todos', async () => {
  if (M.camp.combate.lista.some((x) => x.srd)) await carregarMonstros();
  porTodos(mapaAtual(), ordenados(), ladoDe);
  mudou();
});
acao('mapa-tirar', (alvo, uid) => { delete mapaAtual().pecas[uid]; mudou(); });
acao('mapa-lado', (alvo, uid) => {
  const [x, y] = mapaAtual().pecas[uid];
  colocar(mapaAtual(), uid, x, y, Number(alvo.dataset.v));
  mudou();
});
acao('mapa-nevoa', (alvo) => {
  const v = alvo.dataset.v;
  const mudar = () => {
    const mapa = mapaAtual();
    if (v === 'desligar') { mapa.nevoa = null; return; }
    ligarNevoa(mapa);
    if (v === 'tudo') pintarNevoa(mapa, [0, 0], [mapa.col, mapa.lin], true);
    est.ferramenta = v === 'tudo' ? 'cobrir' : 'revelar';
  };
  if (mapaAtual().nevoa === null) { mudar(); return mudou(); }
  desfazivel(v === 'desligar' ? 'Névoa tirada' : v === 'tudo' ? 'Mapa coberto' : 'Mapa revelado', () => M.camp.combate, 'mapa', mudar);
});
acao('mapa-imagem', () => {
  if (est.ocupado) return;
  const entrada = document.createElement('input');
  entrada.type = 'file';
  entrada.accept = 'image/*';
  entrada.onchange = () => porImagem(entrada.files[0]);
  entrada.click();
});
async function porImagem(arquivo) {
  if (!arquivo) return;
  const { camp } = M;
  est.ocupado = true;
  M.ctx.render();
  try {
    const id = await guardarImagem(await reduzirImagem(arquivo));
    const mapa = camp.combate.mapa ||= novoMapa();
    const antigo = mapa.fundo;
    mapa.fundo = id;
    await new Promise((pronto) => { if (imagemAberta(id, pronto)) pronto(); });
    seguirImagem(mapa);
    est.ajustes = true;
    mudou(); // a cena guarda a imagem nova antes de a antiga ser solta
    soltarImagens([antigo]);
  } catch (e) {
    avisarErro('usar a imagem', e);
  }
  est.ocupado = false;
  if (M.camp === camp) mudou();
}
/** Com imagem, a altura em quadrados acompanha a proporção dela. */
function seguirImagem(mapa) {
  const img = imagemAberta(mapa.fundo);
  if (img) redimensionar(mapa, mapa.col, Math.round((mapa.col * img.h) / img.w));
}
acao('mapa-sem-imagem', () => {
  const mapa = mapaAtual();
  const antigo = mapa.fundo;
  mapa.fundo = '';
  mudou();
  soltarImagens([antigo]);
});
acao('mapa-apagar', async () => {
  const ok = await confirmar({ titulo: 'Apagar o mapa?', texto: 'A imagem, a névoa, os desenhos e a posição das peças saem da mesa. O combate continua, e o mapa preparado numa cena segue guardado nela.', botao: 'Apagar' });
  if (!ok) return;
  const antigo = mapaAtual()?.fundo;
  M.camp.combate.mapa = null;
  est.ajustes = false;
  mudou();
  soltarImagens([antigo]);
});

editor((el, ev) => {
  const k = el.dataset?.mMapa;
  if (!k) return false;
  if (ev.type !== 'change') return true;
  const mapa = mapaAtual();
  desfazivel('Tamanho do mapa mudou', () => M.camp.combate, 'mapa', () => {
    const atual = mapaAtual();
    redimensionar(atual, k === 'col' ? el.value : atual.col, k === 'lin' ? el.value : atual.lin);
    if (k === 'col') seguirImagem(atual);
  });
  return true;
});

/** Clique em uma peça da bandeja: entra no lugar livre mais perto do meio, do lado do seu grupo. */
export function entrarNoMapa(uid) {
  const mapa = mapaAtual();
  const x = combPorUid(uid);
  const lado = ladoDe(x);
  colocar(mapa, uid, ...vagaLivre(mapa, lado, [Math.floor((mapa.col * (x.tipo === 'pj' ? 1 : 3)) / 4), Math.floor(mapa.lin / 2)]), lado);
  mudou();
}
