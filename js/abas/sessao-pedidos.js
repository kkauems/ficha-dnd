// Cartão "O mestre pede" da aba Sessão: rolar o teste pedido, levar o dano ou receber a cura.
// Quem guarda e responde é js/sessao/pedidos-jogador.js.
import { comSinal } from '../regras.js';
import { ic } from '../icones.js';
import { lerPersonagem } from '../armazenamento.js';
import { ficha } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { get } from '../nucleo/calculos.js';
import { esc } from '../nucleo/utilidades.js';
import { S } from '../sessao/jogador.js';
import { detalheDoPedido, fraseDoPedido } from '../sessao/pedidos.js';
import { aplicarPedido, pendentes, recusarPedido, rolarPedido } from '../sessao/pedidos-jogador.js';

function bonus(q) {
  const [tipo, arg] = q.split(':');
  return comSinal(tipo === 'iniciativa' ? get('iniciativa') : get(tipo === 'atributo' ? 'mod' : tipo, arg));
}

function botoes(p, primeiro) {
  const nao = (texto) => `<button type="button" class="botao" data-acao="pedido-nao" data-id="${esc(p.id)}">${texto}</button>`;
  if (p.tipo === 'teste') return `<button type="button" class="botao ${primeiro ? 'destaque' : ''}" data-acao="pedido-rolar" data-id="${esc(p.id)}">${ic('dado')} Rolar ${bonus(p.q)}</button>${nao('Não rolar')}`;
  const aplicar = (v, classe, texto) => `<button type="button" class="botao ${classe}" data-acao="pedido-aplicar" data-v="${v}" data-id="${esc(p.id)}">${texto}</button>`;
  if (p.tipo === 'dano') return `${aplicar('tudo', 'perigo', `Levar ${p.qtd}`)}${p.qtd > 1 ? aplicar('metade', 'perigo', `Metade, ${Math.floor(p.qtd / 2)}`) : ''}${nao('Não levar')}`;
  return `${aplicar('tudo', 'sucesso', `Receber ${p.qtd}`)}${nao('Não receber')}`;
}

export function cartaoPedidos() {
  const lista = pendentes();
  if (!lista.length) return '';
  const outra = S.dados.ficha !== ficha.id;
  return `
    <section class="cartao sv-pedidos">
      <h2>O mestre pede ${lista.length > 1 ? `<small>${lista.length}</small>` : ''}</h2>
      <ul>${lista.map((p, i) => `
        <li><p><b>${esc(fraseDoPedido(p))}</b>${detalheDoPedido(p) ? ` <small>${detalheDoPedido(p)}</small>` : ''}</p>
          ${outra ? '' : `<div class="botoes">${botoes(p, i === 0)}</div>`}</li>`).join('')}</ul>
      ${outra ? `<p class="dica">Abra a ficha de ${esc(lerPersonagem(S.dados.ficha)?.nome || 'quem está na sessão')} para responder.</p>` : '<p class="dica abaixo">Nada muda na sua ficha até você tocar. O mestre recebe a resposta.</p>'}
    </section>`;
}

registrar('pedido-rolar', (alvo) => rolarPedido(alvo.dataset.id));
registrar('pedido-aplicar', (alvo) => aplicarPedido(alvo.dataset.id, alvo.dataset.v === 'metade'));
registrar('pedido-nao', (alvo) => recusarPedido(alvo.dataset.id));
