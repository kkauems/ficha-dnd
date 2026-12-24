// O que acontece ao vivo na sessão do mestre, mostrado na Mesa: pedidos, vez, iniciativa, mapa,
// pistas, rolagens e quem está jogando. Entrar e sair fica na aba Sessão (js/abas/sessao.js).
import { pontoCor } from '../nucleo/cor.js';
import { CONDICOES } from '../regras.js';
import { desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { sinal } from '../nucleo/sinais.js';
import { S } from '../sessao/jogador.js';
import { ESTADOS, minhaVez } from '../sessao/publico.js';
import { ROL } from '../sessao/rolagens-jogador.js';
import { htmlRolagens } from '../sessao/rolagens.js';
import { htmlFeito } from '../sessao/feito.js';
import { htmlQuemVe } from '../dados-rolagem/mesa.js';
import { cartaoMapaSessao } from './sessao-mapa.js';
import { cartaoPedidos } from './sessao-pedidos.js';
import { cartaoPistas } from './sessao-pistas.js';
import { cartaoAcoesEnviadas } from './sessao-atacar.js';
import { cartaoTurno } from './sessao-turno.js';
import { botaoRecado } from './sessao-recado.js';
import { cartaoSessaoAberta } from './sessao-campanhas.js';

let anteriores = false; // "Última ação" aberta nas anteriores
registrar('sessao-feito', () => { anteriores = !anteriores; desenhar(); });
const POUCAS = 6; // rolagens à vista antes de "Ver mais"
const nomeCond = (id) => CONDICOES.find((c) => c.id === id)?.nome || id;

/** PV exatos ou, se o mestre preferiu, só o estado ("Ferido"). */
function vida(x) {
  if (x.pv === null) return x.estado ? `<span class="sv-estado ${x.estado}">${ESTADOS[x.estado]}</span>` : '';
  return `<span class="sv-pv ${x.estado}"><b>${x.pv}</b>/${x.max}${x.temp ? ` <i>+${x.temp}</i>` : ''}</span>`;
}
function etiquetas(x) {
  const t = [
    ...x.cond.map((id) => `<button type="button" class="tag todas" data-acao="regra-condicao" data-id="${id}">${esc(nomeCond(id))}</button>`),
    x.exaustao ? `<span class="tag todas">Exaustão ${x.exaustao}</span>` : '',
  ].filter(Boolean).join('');
  return t ? `<div class="sv-conds">${t}</div>` : '';
}
function linha(x, { vez = false } = {}) {
  const eu = x.conta && x.conta === S.conta;
  return `
    <li class="sv-linha ${vez ? 'vez' : ''} ${x.estado === 'caido' ? 'fora' : ''} ${x.aliado ? 'aliado' : x.tipo}" ${vez ? 'aria-current="true"' : ''}>
      <span class="sv-nome">${pontoCor(x.cor)}<b>${esc(x.nome)}</b>${eu ? ' <small>você</small>' : x.tipo === 'mon' ? ` <small>${x.aliado ? 'aliado' : 'inimigo'}</small>` : ''}${vez ? ` ${sinal('Na vez', 'sinal-vez')}` : ''}${x.classe ? `<small class="sv-classe">${esc(x.classe)}</small>` : ''}</span>
      ${vida(x)}${etiquetas(x)}
    </li>`;
}

function placar(m) {
  if (!m) return '<p class="sv-vez">Esperando o mestre…</p>';
  if (!m.emCombate) return '<p class="sv-vez">Fora de combate</p><p class="dica">Os inimigos e a ordem das vezes aparecem aqui quando o mestre começar o combate.</p>';
  const quem = m.lista.find((x) => x.id === m.vez);
  const minha = minhaVez(m, S.conta);
  return `
    <p class="sv-rodada">Rodada <b>${m.rodada}</b></p>
    <p class="sv-vez ${minha === 'agora' ? 'minha' : ''}">${minha === 'agora' ? 'É a sua vez' : quem ? `Vez de ${esc(quem.nome)}` : 'O combate vai começar'}</p>
    ${minha === 'proximo' ? '<p class="dica">Você é o próximo.</p>' : ''}`;
}

/** Aliados, inimigos e a ordem das vezes; sem inimigo à vista em combate, diz isso em vez de deixar o vazio. */
function iniciativa(m) {
  const semInimigo = m.emCombate && !m.lista.some((x) => x.tipo === 'mon' && !x.aliado);
  if (!m.lista.length && !semInimigo) return '';
  return `<section class="cartao">
      <h2>${m.emCombate ? 'Ordem de iniciativa' : 'Já em cena'}</h2>
      ${m.lista.length ? `<ol class="sv-lista">${m.lista.map((x) => linha(x, { vez: x.id === m.vez })).join('')}</ol>` : ''}
      ${semInimigo ? '<p class="dica abaixo">Nenhum inimigo à vista.</p>' : ''}
    </section>`;
}

/** As rolagens da mesa e quem vê as próximas da pessoa. */
function rolagens() {
  const quem = htmlQuemVe();
  const n = ROL.lista.length;
  return `
    <section class="cartao">
      <h2>Rolagens</h2>
      ${n ? htmlRolagens(ROL.lista.slice(0, ROL.todas ? n : POUCAS), { eu: S.conta, rotuloSecreta: 'só o mestre vê' }) : '<p class="dica">O que cada um rolar no app aparece aqui, para a mesa toda.</p>'}
      ${n > POUCAS ? `<button type="button" class="link" data-acao="sessao-rolagens" aria-expanded="${ROL.todas}">${ROL.todas ? 'Ver só as últimas' : `Ver mais ${n - POUCAS}`}</button>` : ''}
      ${quem ? `<div class="tags rl-quem" id="sv-quem" role="group" aria-label="Quem vê as suas próximas rolagens">${quem}</div>` : ''}
    </section>`;
}

/** No alto da Mesa: o pedido do mestre, a vez, a iniciativa e o mapa. */
export function vivoTopo() {
  if (S.fase === 'caiu') {
    return `
    <section class="cartao">
      <h2>Sessão ${esc(S.dados.nome)}</h2>
      <p class="dica erro" role="alert">${esc(S.msg)}</p>
      <button type="button" class="botao largo destaque" data-acao="sessao-voltar">Tentar de novo</button>
    </section>`;
  }
  if (S.fase !== 'dentro') return cartaoSessaoAberta();
  const m = S.mesa;
  return `
    ${cartaoPedidos()}
    <section class="cartao sv-placar">
      <h2>${esc(m?.nome || S.dados.nome || 'Sessão')} <small>${esc(S.dados.codigo)}</small></h2>
      ${placar(m)}
      ${botaoRecado()}
      ${S.semRede ? '<p class="dica erro">Sem internet. A mesa pode estar atrasada; o que você fizer vai quando a conexão voltar.</p>' : ''}
    </section>
    ${cartaoTurno()}
    ${cartaoAcoesEnviadas()}
    ${htmlFeito(m?.feito || [], anteriores, 'data-acao="sessao-feito"')}
    ${m ? iniciativa(m) : ''}
    ${cartaoMapaSessao()}`;
}

/** No pé da Mesa: cartas e pistas, rolagens e quem está na sessão. */
export function vivoFim() {
  if (S.fase !== 'dentro') return '';
  const m = S.mesa;
  return `
    ${cartaoPistas()}
    ${rolagens()}
    ${m ? `<section class="cartao"><h2>Quem está na sessão <small>${m.grupo.length}</small></h2><ul class="sv-lista">${m.grupo.map((x) => linha(x)).join('')}</ul></section>` : ''}`;
}

registrar('sessao-rolagens', () => { ROL.todas = !ROL.todas; desenhar(); });
