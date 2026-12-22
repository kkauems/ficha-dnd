// Cartão "O mestre pede": rolar o teste pedido (no app ou no dado da mesa). E "Do mestre": o que já entrou na ficha.
// Quem guarda e responde é js/sessao/pedidos-jogador.js.
import { comSinal } from '../regras.js';
import { ic } from '../icones.js';
import { lerPersonagem } from '../armazenamento.js';
import { ficha } from '../nucleo/estado.js';
import { toast } from '../interface.js';
import { registrar } from '../nucleo/acoes.js';
import { get } from '../nucleo/calculos.js';
import { esc } from '../nucleo/utilidades.js';
import { S } from '../sessao/jogador.js';
import { detalheDoPedido, fraseDoPedido } from '../sessao/pedidos.js';
import { pendentes, responderTeste, rolarPedido } from '../sessao/pedidos-jogador.js';
import { registros } from '../sessao/do-mestre.js';
import { atacarPorPedido } from './sessao-atacar.js';

const RECENTE = 6 * 3600 * 1000; // o que foi de outra sessão não volta a aparecer

function bonus(q) {
  const [tipo, arg] = q.split(':');
  return comSinal(tipo === 'iniciativa' ? get('iniciativa') : get(tipo === 'atributo' ? 'mod' : tipo, arg));
}

function botoes(p, primeiro) {
  if (p.q === 'acerto' || p.q === 'dano') return `<button type="button" class="botao ${primeiro ? 'destaque' : ''}" data-acao="pedido-atacar" data-id="${esc(p.id)}">${ic('dado')} Escolher ataque</button>`;
  return `<button type="button" class="botao ${primeiro ? 'destaque' : ''}" data-acao="pedido-rolar" data-id="${esc(p.id)}">${ic('dado')} Rolar ${bonus(p.q)}</button>
    <span class="sv-dado"><input type="number" inputmode="numeric" placeholder="Total" aria-label="Total tirado no dado da mesa: ${esc(fraseDoPedido(p))}">
    <button type="button" class="botao" data-acao="pedido-dado" data-id="${esc(p.id)}">Mandar</button></span>`;
}

/** Como o cartão e a faixa se chamam: só entregas é "O mestre entrega". */
export const tituloDosPedidos = (lista) => (lista.every((p) => p.tipo === 'item') ? 'O mestre entrega' : 'O mestre pede');

/** O que já entrou na ficha, do mais novo para o mais antigo. */
function cartaoFeito() {
  const lista = S.fase === 'dentro' && S.dados.ficha === ficha.id ? registros().filter((r) => r.frase && !r.desfeito && Date.now() - r.em < RECENTE).slice(0, 3) : [];
  if (!lista.length) return '';
  return `
    <section class="cartao">
      <h2>Do mestre</h2>
      <ul class="sv-acoes">${lista.map((r) => `<li><span>${r.tipo === 'item' ? 'Entregou' : r.tipo === 'cond' ? 'Condição' : 'Na ficha'}</span><b>${esc(r.frase)}</b></li>`).join('')}</ul>
    </section>`;
}

export function cartaoPedidos() {
  const lista = pendentes();
  if (!lista.length) return cartaoFeito();
  const outra = S.dados.ficha !== ficha.id;
  return `
    <section class="cartao sv-pedidos">
      <h2>${tituloDosPedidos(lista)} ${lista.length > 1 ? `<small>${lista.length}</small>` : ''}</h2>
      <ul>${lista.map((p, i) => `
        <li><p><b>${esc(fraseDoPedido(p))}</b>${detalheDoPedido(p) ? ` <small>${esc(detalheDoPedido(p))}</small>` : ''}</p>
          ${outra || p.tipo !== 'teste' ? '' : `<div class="botoes">${botoes(p, i === 0)}</div>`}</li>`).join('')}</ul>
      ${outra ? `<p class="dica">Abra a ficha de ${esc(lerPersonagem(S.dados.ficha)?.nome || 'quem está na sessão')} para receber.</p>` : '<p class="dica abaixo">Role no app ou digite o total do dado da mesa.</p>'}
    </section>${cartaoFeito()}`;
}

registrar('pedido-rolar', (alvo) => rolarPedido(alvo.dataset.id));
registrar('pedido-atacar', (alvo) => atacarPorPedido(pendentes().find((p) => p.id === alvo.dataset.id)));
registrar('pedido-dado', (alvo) => {
  const campo = alvo.parentElement.querySelector('input');
  const v = Math.floor(Number(campo.value));
  if (campo.value === '' || !Number.isFinite(v)) return campo.focus();
  responderTeste(alvo.dataset.id, v);
  toast('Resultado mandado ao mestre', 'sucesso');
});
