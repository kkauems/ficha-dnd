// Desenho do mapa (texto HTML), igual para o mestre e para a tela do jogador. Não depende do estado do mestre.
// Estilos em css/mapa.css. A medida do quadrado (--c) sai do espaço disponível e do zoom, só com CSS.

import { caminhoNevoa, coberto } from './regras.js';
import { htmlDesenho } from './desenhos.js';
import { corHex } from '../nucleo/cor.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Peça de um combatente; `p` = [x, y, lado], ou null para a bandeja de quem está fora do mapa. */
export function htmlPeca(x, p, { leitura = false, vez = '', sel = '', marcados = null, foto = () => '', cor = (c) => c.cor, mapa = null } = {}) {
  const nome = (x.nome || '?').trim();
  const numero = x.tipo === 'mon' ? nome.match(/ (\d+)$/)?.[1] : '';
  const src = foto(x);
  const caido = x.tipo === 'mon' && x.pvMax > 0 && x.pv <= 0;
  const naNevoa = !leitura && p && mapa && x.tipo === 'mon' && !x.aliado && coberto(mapa, p[0], p[1]);
  const classes = ['mapa-peca', x.tipo === 'pj' ? 'pj' : 'mon', x.aliado && 'aliado', vez === x.uid && 'vez', x.pendente && 'pendente', sel === x.uid && 'sel', caido && 'fora', marcados?.has(x.uid) && 'marcado', (x.oculto || naNevoa) && !leitura && 'oculto'].filter(Boolean).join(' ');
  const detalhe = [
    nome, vez === x.uid && 'na vez', marcados?.has(x.uid) && 'marcado', caido && 'fora de combate',
    ...(leitura ? [] : [x.tipo === 'mon' && x.pvMax && `PV ${x.pv} de ${x.pvMax}`, (x.oculto || naNevoa) && 'os jogadores não veem']),
  ].filter(Boolean).join(', ');
  const dentro = `
    <span class="mapa-rosto">${src ? `<img src="${esc(src)}" alt="" draggable="false">` : `${esc([...nome][0]?.toUpperCase())}${numero ? `<small>${numero}</small>` : ''}`}</span>
    ${!leitura && x.tipo === 'mon' && x.pvMax && !caido ? `<i class="mapa-pv ${x.pv <= x.pvMax / 2 ? 'meio' : ''}"><b style="width:${Math.round((x.pv / x.pvMax) * 100)}%"></b></i>` : ''}
    <em>${esc(nome)}</em>`;
  const aro = x.tipo === 'pj' ? corHex(cor(x)) : '';
  const estilo = [p && `--x:${p[0]};--y:${p[1]};--l:${p[2]}`, aro && `--cor-pj:${aro}`].filter(Boolean).join(';');
  const lugar = estilo ? `style="${estilo}"` : '';
  if (leitura) return `<span class="${classes}" ${lugar} role="img" aria-label="${esc(detalhe)}">${dentro}</span>`;
  return `<button type="button" class="${classes}" data-m="${marcados && x.tipo === 'mon' ? 'area-marcar' : 'painel'}" data-uid="${esc(x.uid)}" ${lugar} aria-label="${esc(detalhe)}">${dentro}</button>`;
}

/**
 * O mapa inteiro. combatentes: [{uid, tipo: 'pj'|'mon', nome, pv?, pvMax?, oculto?}].
 * Opções: leitura (tela do jogador: sem botões, sem PV, névoa opaca), url (imagem de fundo), foto(x) → data URL, cor(x) → cor do personagem,
 * vez e sel (uids), alcance (casas [x, y] em destaque: até onde o jogador pode andar), marcados (Set do dano em área), modo e zoom (mestre).
 */
export function htmlMapa(mapa, combatentes, op = {}) {
  const { leitura = false, url = '', zoom = 1, modo = 'mover' } = op;
  const nevoa = caminhoNevoa(mapa);
  // Quem está na vez é desenhado por último, para ficar por cima.
  const naOrdem = combatentes.filter((x) => mapa.pecas[x.uid]).sort((a, b) => (a.uid === op.vez) - (b.uid === op.vez));
  return `
    <div class="mapa-area ${leitura ? 'leitura' : ''}" data-rola="mapa" style="--col:${mapa.col};--lin:${mapa.lin};--zoom:${zoom}">
      <div class="mapa-quadro" data-modo="${modo}" role="group" aria-label="Mapa de ${mapa.col} por ${mapa.lin} quadrados">
        ${url ? `<img class="mapa-fundo" src="${esc(url)}" alt="" draggable="false">` : ''}
        <div class="mapa-grade"></div>
        ${mapa.desenhos?.length ? `<svg class="mapa-desenhos" viewBox="0 0 ${mapa.col} ${mapa.lin}" preserveAspectRatio="none" aria-hidden="true">${mapa.desenhos.map(htmlDesenho).join('')}</svg>` : ''}
        ${nevoa ? `<svg class="mapa-nevoa" viewBox="0 0 ${mapa.col} ${mapa.lin}" preserveAspectRatio="none" aria-hidden="true"><path d="${nevoa}"/></svg>` : ''}
        ${op.alcance?.length ? `<svg class="mapa-alcance" viewBox="0 0 ${mapa.col} ${mapa.lin}" preserveAspectRatio="none" aria-hidden="true">${op.alcance.map(([x, y]) => `<rect x="${x + 0.06}" y="${y + 0.06}" width=".88" height=".88" rx=".12"/>`).join('')}</svg>` : ''}
        ${naOrdem.map((x) => htmlPeca(x, mapa.pecas[x.uid], { ...op, mapa })).join('')}
        ${leitura ? '' : `<svg class="mapa-tracos" viewBox="0 0 ${mapa.col} ${mapa.lin}" preserveAspectRatio="none" aria-hidden="true"></svg><output class="mapa-medida" hidden></output>`}
      </div>
    </div>`;
}
