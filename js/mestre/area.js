// PV dos inimigos na Mesa: dano, metade e cura em um ou em vários de uma vez (dano em área), com desfazer.

import { anotar, nomeNaMesa } from './feito.js';
import { abrirCartaoDe } from '../ui/cartoes.js';
import { toast } from '../interface.js';
import { $, esc, M, combPorUid, acao } from './estado.js';
import { mudou } from './dados.js';
import { fora } from './entradas.js';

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
export function aplicarComAviso(uids, tipo, qtd, aoDesfazer) {
  if (!uids.length || !qtd) return false;
  const r = aplicarEmVarios(uids, tipo, qtd);
  if (!r.quantos) return false;
  mudou();
  const valor = tipo === 'metade' ? Math.floor(qtd / 2) : qtd;
  const alvo = r.quantos === 1 ? combPorUid(uids[0]).nome : `${r.quantos} inimigos`;
  const caiu = r.cairam.length ? ` ${r.quantos === 1 ? 'Caiu.' : `${r.cairam.length === 1 ? 'Caiu' : 'Caíram'}: ${r.cairam.join(', ')}.`}` : '';
  toast(`${valor} de ${tipo === 'cura' ? 'cura' : 'dano'} em ${alvo}.${caiu}`, 'info', { acao: { texto: 'Desfazer', aoClicar: () => { if (!M.camp) return; r.desfazer(); aoDesfazer?.(); mudou(); } } });
  return true;
}

/** O dano ou a cura que o próprio mestre aplica: vai também para a "Última ação". */
export function aplicarAnotando(uids, tipo, qtd) {
  const nomes = uids.map(nomeNaMesa).filter(Boolean).join(', ');
  const valor = tipo === 'metade' ? Math.floor(qtd / 2) : qtd;
  const tirar = anotar({ a: nomes, r: `${tipo === 'cura' ? 'Curou' : 'Dano'}: ${valor}` }, uids);
  if (!aplicarComAviso(uids, tipo, qtd, tirar)) { tirar(); return false; }
  return true;
}

let noCirculo = []; // personagens dentro do último círculo marcado no mapa: o dano deles é com os jogadores
/** Marca só os inimigos de pé entre os uids (círculo do mapa). */
export function marcarSo(uids) {
  const dentro = uids.map(combPorUid).filter(Boolean);
  M.area = new Set(dentro.filter((x) => x.tipo === 'mon' && !fora(x)).map((x) => x.uid));
  noCirculo = dentro.filter((x) => x.tipo === 'pj').map((x) => ({ nome: x.nome, ref: x.ref }));
}
export const botaoArea = () => `<button type="button" class="botao pequeno" data-m="area-alternar" aria-pressed="${Boolean(M.area)}">Dano em área <kbd>A</kbd></button>`;
export function htmlArea() {
  if (!M.area) return '';
  const n = M.area.size;
  const naSessao = noCirculo.filter((x) => M.aoVivo?.(x.ref));
  const dica = n || noCirculo.length
    ? `${n} marcado${n === 1 ? '' : 's'}. ${noCirculo.length ? `Também no círculo: ${noCirculo.map((x) => esc(x.nome)).join(', ')}. ` : ''}Metade é para quem passou no teste.`
    : M.camp.combate.mapa ? 'Arraste no mapa a partir do centro da área, ou clique nas peças e nos cartões.' : M.larga ? 'Marque os inimigos nos cartões ou o grupo inteiro na iniciativa.' : 'Marque os inimigos nos cartões ou na iniciativa.';
  return `
    <div class="mm-area">
      <input id="m-area-qtd" type="number" inputmode="numeric" min="0" placeholder="0" aria-label="Valor do dano">
      <button type="button" class="botao perigo" data-m="area-aplicar" data-t="dano">Dano</button>
      <button type="button" class="botao perigo" data-m="area-aplicar" data-t="metade">Metade</button>
      <button type="button" class="botao sucesso" data-m="area-aplicar" data-t="cura">Cura</button>
      <p class="dica" aria-live="polite">${dica}</p>
      ${naSessao.length ? `<button type="button" class="link" data-m="vivo-pv" data-refs="${naSessao.map((x) => x.ref).join(',')}">Enviar o dano a ${naSessao.map((x) => esc(x.nome)).join(', ')}</button>` : ''}
    </div>`;
}

acao('area-alternar', () => {
  M.area = M.area ? null : new Set();
  noCirculo = [];
  M.ctx.render();
  abrirCartaoDe($('#m-area-qtd'));
  if (M.area && M.larga) $('#m-area-qtd')?.focus({ preventScroll: true }); // no celular o teclado cobriria quem falta marcar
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
  noCirculo = [];
  M.area.clear(); // o valor fica no campo: dá para marcar quem passou no teste e tocar em Metade
  aplicarAnotando(uids, alvo.dataset.t, qtd);
});
