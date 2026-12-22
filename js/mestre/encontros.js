// Regras de montar encontros (D&D 5e): XP por ND, limiares por nível, dificuldade e inimigos do encontro.

import { novoUid } from '../regras.js';
import { toast } from '../interface.js';
import { XP_ND } from '../dados/xp-nd.js';
import { M, encontroPorUid } from './estado.js';

export function adicionarAoEncontro(uidEnc, ini, qtd) {
  const e = encontroPorUid(uidEnc);
  if (!e) return;
  const igual = e.inimigos.find((i) => (ini.srd && i.srd === ini.srd) || (!ini.srd && !i.srd && i.nome === ini.nome));
  if (igual) igual.qtd += qtd;
  else e.inimigos.push({ uid: novoUid(), qtd, ...ini });
  toast(`${qtd > 1 ? `${qtd}× ` : ''}${ini.nome} no encontro`, 'sucesso');
}

// XP por ND (js/dados/xp-nd.js) e limiares de XP por nível de personagem (fácil, médio, difícil, mortal), as regras de montar encontros de D&D 5e.
export { XP_ND };
const LIMIARES = [null, [25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500], [250, 500, 750, 1100], [300, 600, 900, 1400], [350, 750, 1100, 1700], [450, 900, 1400, 2100], [550, 1100, 1600, 2400], [600, 1200, 1900, 2800], [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500], [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700], [1400, 2800, 4300, 6400], [1600, 3200, 4800, 7200], [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500], [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700]];
const PASSOS = [0.5, 1, 1.5, 2, 2.5, 3, 4];
const NIVEIS_DIF = ['fácil', 'médio', 'difícil', 'mortal'];

/** Nível de cada personagem: soma dos números escritos em "Classe e nível" (Guerreiro 3 / Mago 2 = 5). */
export const nivelDoPj = (p) => (String(p.classe).match(/\d+/g) || []).reduce((t, n) => t + Number(n), 0);
export function niveisDoGrupo() {
  const fixo = Math.round(Number(M.camp.nivelGrupo));
  const n = M.camp.pjs.length || 4;
  if (fixo >= 1) return Array(n).fill(Math.min(20, fixo));
  const lidos = M.camp.pjs.map(nivelDoPj).filter((x) => x >= 1);
  return lidos.length === M.camp.pjs.length && lidos.length ? lidos.map((x) => Math.min(20, x)) : [];
}
export function nivelMedio() {
  const n = niveisDoGrupo();
  return n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length) : 0;
}

export function dificuldade(e) {
  const niveis = niveisDoGrupo();
  const qtd = e.inimigos.reduce((t, i) => t + i.qtd, 0);
  const xp = e.inimigos.reduce((t, i) => t + i.qtd * i.xp, 0);
  if (!qtd) return null;
  let passo = qtd === 1 ? 1 : qtd === 2 ? 2 : qtd <= 6 ? 3 : qtd <= 10 ? 4 : qtd <= 14 ? 5 : 6;
  if (niveis.length && niveis.length < 3) passo += 1;
  if (niveis.length >= 6) passo -= 1;
  const ajustado = Math.round(xp * PASSOS[Math.max(0, Math.min(6, passo))]);
  if (!niveis.length) return { xp, ajustado, nivel: '', semGrupo: true };
  const lim = [0, 1, 2, 3].map((k) => niveis.reduce((t, n) => t + LIMIARES[n][k], 0));
  let k = -1;
  for (let j = 0; j < 4; j++) if (ajustado >= lim[j]) k = j;
  return { xp, ajustado, nivel: k < 0 ? 'trivial' : NIVEIS_DIF[k], lim, semInfo: e.inimigos.some((i) => !i.xp) };
}
export const xpDaSessao = (x) => x.encontros.reduce((t, e) => t + e.inimigos.reduce((u, i) => u + i.qtd * i.xp, 0), 0);
