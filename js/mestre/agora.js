// Cartão no alto da Mesa: diz o momento (montar, começar, vez de quem) e a próxima ação, com os avisos da
// sessão ao vivo. O título vai num <span>: é um aviso de estado, sem recolher nem mudar de lugar.

import { ic } from '../icones.js';
import { esc, M, combPorUid } from './estado.js';
import { ordenados } from './entradas.js';
import { avisosAoVivo } from './cartao-sessao.js';

const cartao = (titulo, corpo, lado = '') => `
  <section class="cartao m-agora">
    <h2><span>${titulo}</span>${lado}</h2>
    ${corpo}
  </section>`;

function montar() {
  const temGrupo = M.camp.pjs.length > 0;
  return cartao('Monte o combate', `
    <p class="dica">${temGrupo ? 'Ponha o grupo e os inimigos em cena.' : 'Cadastre os personagens do grupo ou já ponha as criaturas em cena.'}</p>
    <div class="botoes">
      ${temGrupo ? '<button type="button" class="botao destaque" data-m="add-grupo">+ Grupo</button>'
        : '<button type="button" class="botao destaque" data-m="aba" data-id="grupo">Cadastrar grupo</button>'}
      <button type="button" class="botao" data-m="add-monstro">+ Criatura</button>
    </div>`);
}

function comecar(avisos) {
  const sem = ordenados().filter((x) => x.ini === '');
  const mons = sem.some((x) => x.tipo === 'mon');
  return cartao('Comece o combate', `
    <p class="dica">${sem.length ? `Falta a iniciativa de ${sem.length === 1 ? esc(sem[0].nome) : `${sem.length} combatentes`}. Digite na ordem de iniciativa o que saiu no dado.` : 'A ordem está pronta.'}</p>
    ${avisos}
    <div class="botoes">
      ${mons ? `<button type="button" class="botao" data-m="rolar-ini">${ic('dado')} Rolar a dos inimigos</button>` : ''}
      <button type="button" class="botao destaque" data-m="comecar">Começar combate</button>
    </div>`);
}

/** No computador o turno fica no topo: durante o combate o cartão só aparece se houver aviso. */
export function cartaoAgora() {
  const cb = M.camp.combate;
  if (!cb.lista.length) return montar();
  const avisos = avisosAoVivo();
  const vez = cb.vez && combPorUid(cb.vez);
  if (!vez) return comecar(avisos);
  if (M.larga) return avisos ? cartao('Os jogadores', avisos) : '';
  return cartao(`Vez de <b>${esc(vez.nome)}</b>`, `
    ${avisos}
    <div class="botoes">
      <button type="button" class="botao" data-m="voltar-turno">‹ Voltar</button>
      <button type="button" class="botao destaque" data-m="proximo">Próximo turno ›</button>
    </div>`, ` <small>Rodada ${cb.rodada}</small>`);
}
