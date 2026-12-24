// Vez e ordem dos turnos: dar a vez a alguém e mudar quando um combatente age (ação preparada, adiar),
// só nesta rodada ou em todas. A iniciativa digitada não muda; as contas estão em movimentos.js.

import { toast } from '../interface.js';
import { $, esc, M, combPorUid, acao } from './estado.js';
import { mudou } from './dados.js';
import { desfazivel } from './desfazer.js';
import { ordenados, entradas, entradaDe, fora } from './entradas.js';
import { comTroca, semTrocas, trocaDe } from './movimentos.js';

const nomeDe = (uid) => (M.larga ? entradaDe(uid)?.nome : combPorUid(uid)?.nome) || '';

/** Texto curto para a linha da ordem de quem está fora do lugar da iniciativa. */
export function marcaDeTroca(uid) {
  const cb = M.camp.combate;
  const t = trocaDe(cb.movidos, uid, cb.rodada);
  if (!t) return '';
  return t.rodada ? 'Ordem trocada nesta rodada' : 'Ordem trocada';
}

export function linkVoltarOrdem() {
  const cb = M.camp.combate;
  return (cb.movidos || []).some((m) => !m.rodada || m.rodada === cb.rodada)
    ? '<button type="button" class="link" data-m="ordem-voltar">Voltar à ordem da iniciativa</button>' : '';
}

/** Muda quando o bloco age. Se era a vez dele e ele foi para depois, a vez passa a quem ficou na frente. */
export function moverNaOrdem(uids, depois, soNestaRodada) {
  const cb = M.camp.combate;
  const antes = ordenados();
  cb.movidos = comTroca(cb.movidos, { uids, depois, rodada: soNestaRodada ? cb.rodada : 0 }, cb.rodada);
  if (!uids.includes(cb.vez)) return;
  const agora = ordenados();
  const era = antes.findIndex((x) => x.uid === cb.vez);
  const vinham = new Set(antes.slice(era + 1).filter((x) => !uids.includes(x.uid) && !fora(x)).map((x) => x.uid));
  const passou = agora.slice(0, agora.findIndex((x) => x.uid === cb.vez)).find((x) => vinham.has(x.uid));
  if (passou) cb.vez = passou.uid;
}

/** Bloco da ficha do combatente (painel do computador e janela do celular). */
export function htmlOrdem(x) {
  const cb = M.camp.combate;
  const linhas = M.larga ? entradas().map((e) => ({ nome: e.nome, uids: e.membros.map((y) => y.uid) }))
    : ordenados().map((y) => ({ nome: y.nome, uids: [y.uid] }));
  const i = linhas.findIndex((l) => l.uids.includes(x.uid));
  const outros = linhas.filter((_, k) => k !== i);
  const seguinte = linhas[i + 1]?.uids.at(-1) || '';
  const darVez = cb.vez && cb.vez !== x.uid && !fora(x);
  if (!darVez && !outros.length) return '';
  return `
    <div class="m-troca">
      <h3 class="pers-secao">Vez e ordem</h3>
      ${darVez ? `<button type="button" class="botao largo" data-m="dar-vez" data-uid="${x.uid}">Dar a vez agora</button>
      <p class="dica">A ordem segue a partir de quem recebe a vez.</p>` : ''}
      ${outros.length ? `
      <label class="campo"><span>Agir depois de</span><select class="m-depois">
        <option value="">No começo da ordem</option>
        ${outros.map((l) => `<option value="${l.uids.at(-1)}" ${l.uids.at(-1) === seguinte ? 'selected' : ''} data-sem-traducao>${esc(l.nome)}</option>`).join('')}
      </select></label>
      <div class="botoes">
        <button type="button" class="botao" data-m="ordem-mover" data-uid="${x.uid}" data-v="rodada">Só nesta rodada</button>
        <button type="button" class="botao" data-m="ordem-mover" data-uid="${x.uid}" data-v="sempre">Em todas as rodadas</button>
      </div>` : ''}
      ${trocaDe(cb.movidos, x.uid, cb.rodada) ? `<button type="button" class="link" data-m="ordem-voltar" data-uid="${x.uid}">Voltar ao lugar da iniciativa</button>` : ''}
    </div>`;
}

const blocoDe = (uid) => (M.larga ? entradaDe(uid).membros.map((x) => x.uid) : [uid]);

acao('dar-vez', (alvo, uid) => {
  if (!combPorUid(uid)) return;
  desfazivel(`Vez de ${nomeDe(uid)}`, () => M.camp, 'combate', () => { M.camp.combate.vez = uid; });
});
acao('ordem-mover', (alvo, uid) => {
  if (!combPorUid(uid)) return;
  const depois = $('.m-depois', alvo.closest('.m-troca')).value;
  const nome = nomeDe(uid);
  const frase = depois ? `${nome} age depois de ${nomeDe(depois)}` : `${nome} age no começo da ordem`;
  desfazivel(frase, () => M.camp, 'combate', () => moverNaOrdem(blocoDe(uid), depois, alvo.dataset.v === 'rodada'));
});
/** Com `uid`, só ele volta ao lugar; sem, todos. */
acao('ordem-voltar', (alvo, uid) => {
  if (!uid) return desfazivel('Ordem da iniciativa de volta', () => M.camp, 'combate', () => { M.camp.combate.movidos = []; });
  const cb = M.camp.combate;
  cb.movidos = semTrocas(cb.movidos, blocoDe(uid), (m) => !m.rodada || m.rodada === cb.rodada);
  toast('De volta ao lugar da iniciativa', 'sucesso');
  mudou();
});
