// Roteiro da sessão em jogo: as cenas em ordem, cada uma com o que abrir na hora.
// No computador fica no cartão da sessão da Mesa; no celular, no alto do Combate.

import { sinal } from '../nucleo/sinais.js';
import { esc, M, acao } from './estado.js';
import { mudou } from './dados.js';
import { sessaoDeHoje } from './diario.js';
import { cenaAtual, cenaPorUid } from './cenas-regras.js';
import { registrosDe, encontroDe, nomeDe } from './cenas.js';

/** A sessão em jogo: a escolhida, a de hoje ou a mais recente ainda não jogada. */
export function sessaoDaMesa() {
  const abertas = M.camp.sessoes.filter((x) => !x.jogada);
  const hoje = sessaoDeHoje(false)?.data;
  return abertas.find((x) => x.uid === M.camp.sessaoAtual) || (hoje && abertas.find((x) => x.data === hoje)) || abertas[0] || null;
}

function htmlCorpo(x, c) {
  const regs = registrosDe(c);
  const e = encontroDe(x, c);
  const naMesa = M.camp.combate.mapa?.cena === c.uid;
  return `
    ${c.notas.trim() ? `<p class="m-rot-notas" data-sem-traducao>${esc(c.notas.trim())}</p>` : ''}
    ${regs.map((r) => `
      <details class="m-rot-reg" data-chave="rot:${c.uid}:${r.uid}">
        <summary>${nomeDe(r.nome, 'Sem nome')}</summary>
        <p class="m-rot-notas">${nomeDe(r.texto.trim(), 'Sem anotações')}</p>
      </details>`).join('')}
    <div class="m-rot-botoes">
      ${c.mapa ? `<button type="button" class="botao pequeno" data-m="cena-mapa-abrir" data-uid="${c.uid}" ${naMesa ? 'disabled' : ''}>${naMesa ? 'Mapa na mesa' : 'Abrir mapa'}</button>` : ''}
      ${e?.inimigos.length ? `<button type="button" class="botao pequeno" data-m="encontro-combate" data-uid="${e.uid}">Levar ao combate</button>` : ''}
      <button type="button" class="botao pequeno" data-m="cena-feita" data-uid="${c.uid}">${c.feita ? 'Reabrir cena' : 'Concluir cena'}</button>
    </div>`;
}

export function htmlRoteiro(x) {
  if (!x.cenas.length) return '';
  const atual = cenaAtual(x);
  return `<ol class="m-roteiro">${x.cenas.map((c, i) => `
    <li class="${c === atual ? 'atual' : ''} ${c.feita ? 'feita' : ''}">
      <details data-chave="rot:${c.uid}${c === atual ? ':atual' : ''}" ${c === atual ? 'open' : ''}>
        <summary><span class="m-rot-n">${c.feita ? '✓' : i + 1}</span><span class="m-rot-t">${nomeDe(c.t, 'Cena sem texto')}</span>${c === atual ? sinal('Agora', 'sinal-vez') : ''}</summary>
        ${htmlCorpo(x, c)}
      </details>
    </li>`).join('')}</ol>`;
}

/** Celular: o roteiro no alto da aba Combate. */
export function cartaoRoteiro() {
  const x = sessaoDaMesa();
  if (M.larga || !x?.cenas.length) return '';
  return `
    <section class="cartao">
      <h2>Roteiro <small>${x.cenas.filter((c) => c.feita).length}/${x.cenas.length}</small></h2>
      ${htmlRoteiro(x)}
    </section>`;
}

acao('cena-feita', (alvo, uid) => {
  const c = cenaPorUid(M.camp, uid);
  c.feita = !c.feita;
  mudou();
});
