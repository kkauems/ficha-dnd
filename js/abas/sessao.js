// Aba Sessão: o jogador entra com o código do mestre e acompanha o combate e o grupo ao vivo.
// A conexão fica em js/sessao/jogador.js; aqui só o desenho e os botões.
import { CONDICOES } from '../regras.js';
import * as Mestre from '../mestre.js';
import { ficha, abaAtual, desenhar, irPara } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { sinal } from '../nucleo/sinais.js';
import { confirmar } from '../interface.js';
import { lerPersonagem } from '../armazenamento.js';
import { nuvemConfigurada } from '../nuvem/config.js';
import { S, entrar, sair, usarFichaAberta, voltar, aoMudarSessao } from '../sessao/jogador.js';
import { ESTADOS, minhaVez } from '../sessao/publico.js';
import { ROL } from '../sessao/rolagens-jogador.js';
import { htmlRolagens } from '../sessao/rolagens.js';
import { htmlQuemVe } from '../dados-rolagem/mesa.js';
import { cartaoMapaSessao } from './sessao-mapa.js';
import { cartaoPedidos, tituloDosPedidos } from './sessao-pedidos.js';
import { cartaoPistas } from './sessao-pistas.js';
import { pendentes } from '../sessao/pedidos-jogador.js';
import { fraseDoPedido } from '../sessao/pedidos.js';
import { cartaoCampanhas, cartaoConviteCampanha } from './sessao-campanhas.js';
import { avisarTurno, ajustarTela, destravarSom, prefAviso, salvarPrefAviso, seguraTela, vibra } from '../sessao/aviso-turno.js';
import { C } from '../sessao/campanhas.js';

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
      <span class="sv-nome"><b>${esc(x.nome)}</b>${eu ? ' <small>você</small>' : x.tipo === 'mon' ? ` <small>${x.aliado ? 'aliado' : 'inimigo'}</small>` : ''}${vez ? ` ${sinal('Na vez', 'sinal-vez')}` : ''}${x.classe ? `<small class="sv-classe">${esc(x.classe)}</small>` : ''}</span>
      ${vida(x)}${etiquetas(x)}
    </li>`;
}

function fora(chamando) {
  const entrando = S.fase === 'entrando';
  return `
    <section class="cartao">
      <h2>Entrar com um código</h2>
      <p class="dica">Peça ao mestre o código de 4 letras. O da sessão vale para hoje: você acompanha a rodada, a vez e as condições de todos. O mestre vê os PV, a CA e as condições de <strong>${esc(ficha.nome || 'seu personagem')}</strong>, sem poder mudar a sua ficha. O da campanha deixa o mestre com a sua ficha sempre em dia.</p>
      <div class="sv-entrar">
        <input id="sv-codigo" class="sv-codigo" value="${esc(S.codigo)}" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Código da sessão" ${entrando ? 'disabled' : ''}>
        <button type="button" class="botao ${chamando ? '' : 'destaque'}" data-acao="sessao-entrar" ${entrando ? 'disabled' : ''}>${entrando ? 'Entrando…' : 'Entrar'}</button>
      </div>
      ${S.msg ? `<p class="dica erro" role="alert">${esc(S.msg)}</p>` : ''}
      <p class="dica abaixo">É o mestre? Toque no nome no alto da tela, abra a campanha e use “Abrir sessão” no Combate.</p>
    </section>`;
}

function placar(m) {
  if (!m) return '<p class="sv-vez">Esperando o mestre…</p>';
  if (!m.emCombate) return '<p class="sv-vez">Fora de combate</p><p class="dica">Quando o mestre começar um combate, a ordem de iniciativa aparece aqui.</p>';
  const quem = m.lista.find((x) => x.id === m.vez);
  const minha = minhaVez(m, S.conta);
  return `
    <p class="sv-rodada">Rodada <b>${m.rodada}</b></p>
    <p class="sv-vez ${minha === 'agora' ? 'minha' : ''}">${minha === 'agora' ? 'É a sua vez' : quem ? `Vez de ${esc(quem.nome)}` : 'O combate vai começar'}</p>
    ${minha === 'proximo' ? '<p class="dica">Você é o próximo.</p>' : ''}`;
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

/** Como o celular chama quando chega a vez. */
function aviso() {
  const p = prefAviso();
  return `
      <label class="marcador"><input type="checkbox" id="sv-aviso-ligado" ${p.ligado ? 'checked' : ''}><span>Avisar quando for a minha vez</span></label>
      ${p.ligado ? `
      <label class="marcador"><input type="checkbox" id="sv-aviso-som" ${p.som ? 'checked' : ''}><span>Tocar um som</span></label>${seguraTela() ? `
      <label class="marcador"><input type="checkbox" id="sv-aviso-tela" ${p.tela ? 'checked' : ''}><span>Manter a tela ligada no combate</span></label>` : ''}
      <p class="dica">Aparece uma faixa na tela${vibra() ? ' e o celular vibra' : '. O iPhone não deixa sites vibrarem, e o som não sai no modo silencioso'}. Só funciona com o app aberto e a tela ligada. <button type="button" class="link" data-acao="aviso-testar">Testar</button></p>` : ''}`;
}

export function abaSessao() {
  if (!nuvemConfigurada()) return '<section class="cartao"><h2>Sessão</h2><p class="dica">A sessão ao vivo precisa da nuvem, que não está configurada nesta cópia do app.</p></section>';
  const chamando = S.fase === 'fora' && C.lista.some((m) => C.abertas[m.sala]); // o mestre abriu a sessão: ela vem primeiro
  return `${cartaoConviteCampanha()}${chamando ? cartaoCampanhas() : ''}${C.convite && S.fase === 'fora' ? '' : sessao(chamando)}${chamando ? '' : cartaoCampanhas()}`;
}

function sessao(chamando) {
  if (S.fase === 'caiu') {
    return `
    <section class="cartao">
      <h2>Sessão ${esc(S.dados.nome)} <small>${esc(S.dados.codigo)}</small></h2>
      <p class="dica erro" role="alert">${esc(S.msg)}</p>
      <div class="botoes">
        <button type="button" class="botao destaque" data-acao="sessao-voltar">Tentar de novo</button>
        <button type="button" class="botao" data-acao="sessao-sair">Sair da sessão</button>
      </div>
    </section>`;
  }
  if (S.fase !== 'dentro') return fora(chamando);
  const m = S.mesa;
  const minha = lerPersonagem(S.dados.ficha);
  const outra = S.dados.ficha !== ficha.id;
  return `
    ${cartaoPedidos()}
    <section class="cartao sv-placar">
      <h2>${esc(m?.nome || S.dados.nome || 'Sessão')} <small>${esc(S.dados.codigo)}</small></h2>
      ${placar(m)}
      ${S.semRede ? '<p class="dica erro">Sem internet. A mesa pode estar atrasada; o que você fizer vai quando a conexão voltar.</p>' : ''}
    </section>
    ${cartaoPistas()}
    ${cartaoMapaSessao()}
    ${m?.lista.length ? `<section class="cartao"><h2>Ordem de iniciativa</h2><ol class="sv-lista">${m.lista.map((x) => linha(x, { vez: x.id === m.vez })).join('')}</ol></section>` : ''}
    ${rolagens()}
    ${m ? `<section class="cartao"><h2>Quem está na sessão <small>${m.grupo.length}</small></h2><ul class="sv-lista">${m.grupo.map((x) => linha(x)).join('')}</ul></section>` : ''}
    <section class="cartao">
      <h2>Sua participação</h2>
      <p class="dica">Você está com <strong>${esc(minha?.nome || 'Sem nome')}</strong>. Mudanças de PV, CA e condições na ficha chegam ao mestre sozinhas.${S.em ? ` Mesa atualizada às ${new Date(S.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.` : ''}</p>
      ${aviso()}
      ${outra ? `<button type="button" class="botao largo" data-acao="sessao-trocar">Usar ${esc(ficha.nome || 'a ficha aberta')} na sessão</button>` : ''}
      <button type="button" class="botao largo perigo" data-acao="sessao-sair">Sair da sessão</button>
    </section>`;
}

registrar('sessao-entrar', () => { destravarSom(); entrar($('#sv-codigo')?.value); });
registrar('aviso-testar', () => { destravarSom(); avisarTurno(); });
document.addEventListener('change', (ev) => {
  const chave = { 'sv-aviso-ligado': 'ligado', 'sv-aviso-som': 'som', 'sv-aviso-tela': 'tela' }[ev.target.id];
  if (!chave) return;
  salvarPrefAviso({ [chave]: ev.target.checked });
  destravarSom();
  ajustarTela();
  desenhar();
});
registrar('sessao-voltar', () => { destravarSom(); voltar(); });
registrar('sessao-trocar', () => usarFichaAberta());
registrar('sessao-rolagens', () => { ROL.todas = !ROL.todas; desenhar(); });
registrar('sessao-abrir-aba', () => irPara('sessao'));
registrar('sessao-sair', async () => {
  if (await confirmar({ titulo: 'Sair da sessão?', texto: 'O mestre deixa de ver a sua ficha ao vivo. Para voltar, use o código de novo.', botao: 'Sair' })) sair();
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.id === 'sv-codigo') { ev.preventDefault(); entrar(ev.target.value); }
});

/** Faixa acima do menu, nas outras abas: o que o mestre pediu ou, em combate, de quem é a vez. Um toque leva à sessão. */
export function atualizarFaixa() {
  let el = $('#sv-faixa');
  const m = S.mesa;
  const pedidos = S.fase === 'dentro' ? pendentes() : [];
  const mostrar = S.fase === 'dentro' && (m?.emCombate || pedidos.length) && !Mestre.ativo() && abaAtual !== 'sessao';
  if (!mostrar) { if (el) el.hidden = true; return; }
  if (!el) {
    el = document.createElement('button');
    el.id = 'sv-faixa';
    el.type = 'button';
    el.className = 'sv-faixa';
    el.dataset.acao = 'sessao-abrir-aba';
    document.body.append(el);
  }
  el.hidden = false;
  if (pedidos.length) {
    el.classList.add('minha');
    el.innerHTML = `<small>${tituloDosPedidos(pedidos)}</small><b>${esc(fraseDoPedido(pedidos[0]))}${pedidos.length > 1 ? ` e mais ${pedidos.length - 1}` : ''}</b>`;
    return;
  }
  const minha = minhaVez(m, S.conta);
  const quem = m.lista.find((x) => x.id === m.vez);
  el.classList.toggle('minha', minha === 'agora');
  el.innerHTML = `<small>Rodada ${m.rodada}</small><b>${minha === 'agora' ? 'É a sua vez' : minha === 'proximo' ? 'Você é o próximo' : quem ? `Vez de ${esc(quem.nome)}` : 'Combate'}</b>`;
}
aoMudarSessao(atualizarFaixa);
