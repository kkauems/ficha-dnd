// O turno do jogador na sessão ao vivo: o que ainda pode fazer e para onde a peça pode ir. Só contas.

export const METROS = 1.5; // cada quadrado do mapa
export const COMUNS = [
  ['disparada', 'Disparada'], ['desengajar', 'Desengajar'], ['esquivar', 'Esquivar'], ['ajudar', 'Ajudar'],
  ['esconder', 'Esconder-se'], ['preparar', 'Preparar'], ['procurar', 'Procurar'], ['objeto', 'Usar objeto'],
];
export const nomeComum = (id) => COMUNS.find(([k]) => k === id)?.[1] || '';

/** "9 m", "9", "7,5 m" → metros. Sem número, 9. */
export function metrosDe(texto) {
  const n = parseFloat(String(texto ?? '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 9;
}
export const emMetros = (m) => `${m.toLocaleString('pt-BR')} m`;

/** Turno em branco. `chave` muda a cada vez: aí tudo se renova. */
export const turnoNovo = (chave) => ({ chave, acao: '', bonus: false, reacao: false, manual: 0, disparada: false, fim: '' });

/** Quantos quadrados (e metros) já foram pelos movimentos mandados que o mestre não recusou, mais o marcado à mão. */
export function andado(acoes, rodada, vez, manual = 0) {
  return acoes.filter((a) => a.tipo === 'mover' && a.rodada === rodada && a.alvo === vez && !String(a.res || '').startsWith('Não'))
    .reduce((soma, a) => soma + a.passos * METROS, manual);
}

const coberto = (mapa, x, y) => mapa.nevoa !== null && mapa.nevoa[y * mapa.col + x] !== '1';

/**
 * Dá para levar a peça `uid` até a casa? Devolve { casa, passos } ou { erro }. Cada quadrado conta 1,5 m,
 * também na diagonal; o caminho em linha reta não passa pela névoa nem termina em cima de outra peça.
 */
export function movimento(mapa, uid, [x, y], restante) {
  const p = mapa.pecas[uid];
  if (!p) return { erro: 'Sua peça não está no mapa.' };
  const [px, py, lado = 1] = p;
  const cx = Math.max(0, Math.min(mapa.col - lado, x));
  const cy = Math.max(0, Math.min(mapa.lin - lado, y));
  const passos = Math.max(Math.abs(cx - px), Math.abs(cy - py));
  if (!passos) return { erro: '' };
  if (passos * METROS > restante) return { erro: `Longe demais: faltam ${emMetros(restante)} de movimento.` };
  for (let i = 1; i <= passos; i++) {
    const qx = Math.round(px + ((cx - px) * i) / passos);
    const qy = Math.round(py + ((cy - py) * i) / passos);
    if (coberto(mapa, qx, qy)) return { erro: 'Não dá para atravessar o que está na névoa.' };
  }
  const bate = Object.entries(mapa.pecas).some(([k, [ox, oy, ol = 1]]) => k !== uid && cx < ox + ol && ox < cx + lado && cy < oy + ol && oy < cy + lado);
  return bate ? { erro: 'Essa casa está ocupada.' } : { casa: [cx, cy], passos };
}

/** Casas até onde a peça `uid` pode ir com o que resta: as mesmas em que o toque é aceito por `movimento`. */
export function alcance(mapa, uid, restante) {
  const p = mapa.pecas[uid];
  if (!p) return [];
  const [px, py, lado = 1] = p;
  const raio = Math.floor(restante / METROS);
  const casas = [];
  for (let y = Math.max(0, py - raio); y <= Math.min(mapa.lin - lado, py + raio); y++) {
    for (let x = Math.max(0, px - raio); x <= Math.min(mapa.col - lado, px + raio); x++) {
      if (movimento(mapa, uid, [x, y], restante).passos) casas.push([x, y]);
    }
  }
  return casas;
}
