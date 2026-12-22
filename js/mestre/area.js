// PV dos inimigos na mesa do computador: dano, metade e cura em um ou em vários de uma vez (dano em área),
// com desfazer. No celular, o PV continua um a um pela janela do combatente (folha.js).

import { toast } from '../interface.js';
import { $, M, combPorUid, acao } from './estado.js';
import { mudou } from './dados.js';

/** Muda o PV sem passar de 0 nem do máximo. tipo: dano | metade | cura. */
export function aplicarPv(x, tipo, qtd) {
  if (tipo === 'cura') x.pv = Math.min(x.pvMax || Infinity, x.pv + qtd);
  else x.pv = Math.max(0, x.pv - (tipo === 'metade' ? Math.floor(qtd / 2) : qtd));
}

/** Aplica em vários inimigos. Devolve {quantos, cairam: [nomes], desfazer()}. */
export function aplicarEmVarios(uids, tipo, qtd) {
  const alvos = uids.map(combPorUid).filter((x) => x?.tipo === 'mon');
  const antes = new Map(alvos.map((x) => [x.uid, x.pv]));
  for (const x of alvos) aplicarPv(x, tipo, qtd);
  return {
    quantos: alvos.length,
    cairam: alvos.filter((x) => x.pv === 0 && antes.get(x.uid) > 0).map((x) => x.nome),
    desfazer: () => { for (const [uid, pv] of antes) { const x = combPorUid(uid); if (x) x.pv = pv; } },
  };
}

/** Aplica, redesenha e avisa com o botão Desfazer. */
export function aplicarComAviso(uids, tipo, qtd) {
  if (!uids.length || !qtd) return false;
  const r = aplicarEmVarios(uids, tipo, qtd);
  if (!r.quantos) return false;
  mudou();
  const valor = tipo === 'metade' ? Math.floor(qtd / 2) : qtd;
  const alvo = r.quantos === 1 ? combPorUid(uids[0]).nome : `${r.quantos} inimigos`;
  const caiu = r.cairam.length ? ` ${r.quantos === 1 ? 'Caiu.' : `${r.cairam.length === 1 ? 'Caiu' : 'Caíram'}: ${r.cairam.join(', ')}.`}` : '';
  toast(`${valor} de ${tipo === 'cura' ? 'cura' : 'dano'} em ${alvo}.${caiu}`, 'info', { acao: { texto: 'Desfazer', aoClicar: () => { if (!M.camp) return; r.desfazer(); mudou(); } } });
  return true;
}

acao('area-alternar', () => {
  M.area = M.area ? null : new Set();
  M.ctx.render();
  if (M.area) $('#m-area-qtd')?.focus({ preventScroll: true });
});
acao('area-marcar', (alvo, uid) => {
  if (!M.area) return;
  if (M.area.has(uid)) M.area.delete(uid); else M.area.add(uid);
  M.ctx.render();
});
// Marca o grupo inteiro (só quem está de pé); se já estava todo marcado, desmarca.
acao('area-grupo', (alvo) => {
  if (!M.area) return;
  const uids = alvo.dataset.uids.split(' ').filter((uid) => combPorUid(uid)?.pv > 0);
  const todos = uids.every((uid) => M.area.has(uid));
  for (const uid of uids) if (todos) M.area.delete(uid); else M.area.add(uid);
  M.ctx.render();
});
acao('area-aplicar', (alvo) => {
  const campo = $('#m-area-qtd');
  const qtd = Math.max(0, Math.floor(Number(campo?.value) || 0));
  if (!M.area?.size) return toast('Marque os inimigos na grade ou na ordem', 'aviso');
  if (!qtd) { toast('Escreva o valor do dano', 'aviso'); return campo?.focus(); }
  const uids = [...M.area];
  M.area.clear(); // o valor fica no campo: dá para marcar quem passou no teste e tocar em Metade
  aplicarComAviso(uids, alvo.dataset.t, qtd);
});
