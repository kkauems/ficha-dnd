// Mesa do mestre no computador: ordem de iniciativa, grade de cartões (personagens e inimigos), sessão,
// notas e a ficha de quem está na vez, tudo à vista. No celular, a aba Combate continua como em combate.js.

import { textoForma } from './cartao-sessao.js';
import { corHex } from '../nucleo/cor.js';
import { CONDICOES } from '../regras.js';
import { ic } from '../icones.js';
import { sinal, sinalPV } from '../nucleo/sinais.js';
import { $, esc, M, pjPorUid, sessaoPorUid, acao, acoes, editor, desenhos } from './estado.js';
import './combate.js';
import { mudou } from './dados.js';
import { entradas, entradaDe, daVez, escolhido, fora } from './entradas.js';
import { dificuldade } from './encontros.js';
import { htmlRoteiro, sessaoDaMesa } from './roteiro.js';
import { sessaoDeHoje } from './diario.js';
import { irPara, abrirRegistro } from './desenho.js';
import { retrato } from './retrato.js';
import { htmlPainel, htmlPainelDoGrupo } from './painel.js';
import { cartaoAoVivo } from './cartao-sessao.js';
import { cartaoAgora } from './agora.js';
import { cartaoAcoes } from './ao-vivo-acoes.js';
import { cartaoRecados } from './ao-vivo-recados.js';
import { cartaoFeito } from './feito.js';
import { marcaDeTroca, linkVoltarOrdem } from './ordem.js';
import { cartaoRolagens } from './ao-vivo-rolagens.js';
import { botaoArea, htmlArea } from './area.js';
import { cartaoMapa, htmlNoMapa, mapaAmplo, mapaAtual } from './mapa.js';

const nivelPv = (x) => (x.pv <= 0 ? 'zero' : x.pv <= x.pvMax / 2 ? 'meio' : '');
const nomeCond = (k) => CONDICOES.find((c) => c.id === k)?.nome;

// ---- ordem de iniciativa ----
function linhaOrdem(e, vez) {
  const uids = e.membros.map((x) => x.uid);
  const x = e.membros.find((y) => !fora(y)) || e.membros[0];
  const dePe = e.membros.filter((y) => !fora(y)).length;
  const grupo = e.membros.length > 1;
  const sub = grupo ? `${dePe} de ${e.membros.length} de pé` : fora(x) ? 'Fora de combate' : x.cond.map(nomeCond).filter(Boolean).join(', ');
  const ativa = vez && uids.includes(vez.uid);
  const marca = M.area && x.tipo === 'mon';
  return `
    <li ${corCartao(x.tipo === 'pj' ? pjPorUid(x.ref) : null)} class="mm-linha ${x.tipo} ${ativa ? 'vez' : ''} ${dePe ? '' : 'fora'}" ${ativa ? 'aria-current="true"' : ''}>
      <input class="m-ini" type="number" inputmode="numeric" data-m-ini="${x.uid}" ${grupo ? `data-uids="${uids.join(' ')}"` : ''} value="${e.ini}" placeholder="–" aria-label="Iniciativa de ${esc(e.nome)}">
      <button type="button" data-m="${marca ? 'area-grupo' : 'painel'}" data-uid="${x.uid}" ${marca ? `data-uids="${uids.join(' ')}" aria-pressed="${uids.some((u) => M.area.has(u))}"` : ''}>
        <b>${esc(e.nome)}${grupo ? ` <small>×${e.membros.length}</small>` : ''}</b>${ativa ? sinal('Na vez', 'sinal-vez') : ''}${sub ? `<small>${esc(sub)}</small>` : ''}${marcaDeTroca(x.uid) ? `<small>${marcaDeTroca(x.uid)}</small>` : ''}
      </button>
    </li>`;
}

function colunaOrdem(vez) {
  const lista = entradas();
  return `
    <section class="cartao mm-ordem" data-rola="ordem">
      <h2>Iniciativa ${vez ? `<small>Rodada ${M.camp.combate.rodada}</small>` : ''}</h2>
      <ol>${lista.map((e) => linhaOrdem(e, vez)).join('')}</ol>
      <div class="botoes">
        <button type="button" class="botao" data-m="add-grupo" ${M.camp.pjs.length ? '' : 'disabled'}>+ Grupo</button>
        <button type="button" class="botao" data-m="add-monstro">+ Criatura</button>
      </div>
      <div class="mm-links">
        ${linkVoltarOrdem()}
        <button type="button" class="link" data-m="limpar-ini">Apagar iniciativas</button>
        <button type="button" class="link perigo" data-m="encerrar">Encerrar combate</button>
      </div>
    </section>`;
}

// ---- grade de cartões ----
function cartaoCombatente(x, vez, sel) {
  const p = x.tipo === 'pj' ? pjPorUid(x.ref) : null;
  const vivo = p && M.aoVivo?.(x.ref); // PV, CA e condições da ficha do jogador, se ele entrou na sessão
  const { pv, pvMax } = vivo || x;
  const marca = M.area && x.tipo === 'mon';
  const marcado = marca && M.area.has(x.uid);
  const conds = [...new Set([...x.cond, ...(vivo?.cond || [])])].map(nomeCond).filter(Boolean);
  const ca = vivo?.ca || (p ? p.ca : x.ca);
  const linha = p ? [!vivo && p.pvMax && `PV máx. ${esc(p.pvMax)}`, p.perc && `Perc. ${esc(p.perc)}`].filter(Boolean).join(' · ') : '';
  return `
    <button type="button" ${corCartao(p)} class="mm-card ${x.aliado ? 'aliado' : x.tipo} ${vez?.uid === x.uid ? 'vez' : ''} ${!M.area && sel?.uid === x.uid ? 'sel' : ''} ${fora(x) ? 'fora' : ''} ${marcado ? 'marcado' : ''}"
      data-m="${marca ? 'area-marcar' : 'painel'}" data-uid="${x.uid}" ${M.area ? (marca ? `aria-pressed="${marcado}"` : 'disabled') : ''}>
      ${x.ini !== '' ? `<span class="mm-ini" title="Iniciativa">${x.ini}</span>` : ''}
      ${ca ? `<span class="mm-ca" title="Classe de armadura"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z"/></svg><span class="so-leitor">CA </span>${esc(ca)}</span>` : ''}
      ${retrato(x)}
      <b class="mm-nome">${esc(x.nome)}</b>
      ${vez?.uid === x.uid ? sinal('Na vez', 'sinal-vez') : ''}${marcado ? sinal('Marcado', 'sinal-marcado') : ''}
      ${(x.tipo === 'mon' || vivo) && pvMax ? `<span class="mm-vida ${nivelPv({ pv, pvMax })}"><span class="so-leitor">PV </span><b>${pv}</b>/${pvMax}</span><span class="mm-barra ${nivelPv({ pv, pvMax })}"><i style="width:${Math.max(0, Math.min(100, Math.round((pv / pvMax) * 100)))}%"></i></span>${sinalPV(pv, pvMax)}` : ''}
      ${linha ? `<span class="mm-sub">${linha}</span>` : ''}
      ${x.aliado ? '<span class="mm-sub">Aliado</span>' : ''}
      ${vivo?.forma ? `<span class="mm-sub">${textoForma(vivo.forma)}</span>` : ''}
      ${x.oculto ? '<span class="mm-sub">Escondido</span>' : ''}
      ${conds.length ? `<span class="mm-conds">${conds.map((c) => `<span>${c}</span>`).join('')}</span>` : ''}
    </button>`;
}

/** A cor do personagem pinta o cartão e o retrato dele. */
const corCartao = (p) => { const hex = corHex(p?.cor); return hex ? `style="--cor-pj:${hex}"` : ''; };

/** Fora do combate, o grupo continua à vista: os cartões do Grupo, que levam ao cadastro. */
const cartaoDoGrupo = (p) => `
  <button type="button" ${corCartao(p)} class="mm-card pj ${M.sel === `pj:${p.uid}` ? 'sel' : ''}" data-m="ficha-pj" data-uid="${p.uid}">
    ${p.ca ? `<span class="mm-ca"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z"/></svg><span class="so-leitor">CA </span>${esc(p.ca)}</span>` : ''}
    ${retrato(p)}
    <b class="mm-nome">${esc(p.nome || 'Sem nome')}</b>
    <span class="mm-sub">${[p.perc && `Perc. ${esc(p.perc)}`, p.intu && `Intu. ${esc(p.intu)}`, p.inv && `Inv. ${esc(p.inv)}`].filter(Boolean).join(' · ') || esc(p.classe)}</span>
  </button>`;

function cartaoGrade(vez, sel) {
  const todos = entradas().flatMap((e) => e.membros);
  const pjs = todos.filter((x) => x.tipo === 'pj');
  const mons = todos.filter((x) => x.tipo === 'mon');
  return `
    <section class="cartao mm-grade-cartao">
      <h2>Personagens</h2>
      ${pjs.length ? `<div class="mm-grade">${pjs.map((x) => cartaoCombatente(x, vez, sel)).join('')}</div>`
        : M.camp.pjs.length ? `<div class="mm-grade">${M.camp.pjs.map(cartaoDoGrupo).join('')}</div>`
          : '<p class="dica">Cadastre os personagens na aba Grupo.</p>'}
    </section>
    ${mons.length ? `
    <section class="cartao mm-grade-cartao">
      <h2>${mons.some((x) => x.aliado) ? 'Inimigos e aliados' : 'Inimigos'} ${botaoArea()}</h2>
      <div class="mm-grade inimigos">${mons.map((x) => cartaoCombatente(x, vez, sel)).join('')}</div>
    </section>` : ''}`;
}

// ---- sessão e notas ----
function cartaoSessao() {
  const x = sessaoDaMesa();
  const abertas = M.camp.sessoes.filter((y) => !y.jogada);
  if (!x) return `
    <section class="cartao">
      <h2>Plano da sessão</h2>
      <p class="dica">Nenhuma sessão planejada. Cenas, encontros e tesouros planejados aparecem aqui durante o jogo.</p>
      <button type="button" class="botao" data-m="nova-sessao-mesa">+ Planejar sessão</button>
    </section>`;
  return `
    <section class="cartao">
      <h2>${esc(x.titulo || 'Plano da sessão')} <button type="button" class="link" data-m="abrir-sessao" data-uid="${x.uid}">Editar</button></h2>
      ${abertas.length > 1 ? `<label class="campo"><span>Sessão em jogo</span><select data-m-mesa="sessao">${abertas.map((y) => `<option value="${y.uid}" ${y === x ? 'selected' : ''}>${esc(y.titulo || 'Sessão')}</option>`).join('')}</select></label>` : ''}
      ${x.objetivo.trim() ? `<p class="mm-notas">${esc(x.objetivo.trim())}</p>` : ''}
      ${htmlRoteiro(x)}
      ${x.encontros.length ? `<h3>Encontros</h3><ul class="mm-encontros">${x.encontros.map((e) => { const d = dificuldade(e); return `<li><span><b>${esc(e.nome)}</b><small>${e.inimigos.map((i) => `${i.qtd}× ${esc(i.nome)}`).join(', ') || 'Sem inimigos'}${d?.nivel ? ` · ${d.nivel}` : ''}</small></span><button type="button" class="botao pequeno" data-m="encontro-combate" data-uid="${e.uid}" ${e.inimigos.length ? '' : 'disabled'}>Ao combate</button></li>`; }).join('')}</ul>` : ''}
      ${x.tesouros.trim() ? `<h3>Tesouros a entregar</h3><p class="mm-notas">${esc(x.tesouros.trim())}</p>` : ''}
      <div class="mm-links"><button type="button" class="link" data-m="sessao-jogada" data-uid="${x.uid}">Sessão jogada: ir ao diário</button></div>
    </section>`;
}

function cartaoNotas() {
  const linhas = (sessaoDeHoje(false)?.resumo || '').split('\n').map((l) => l.match(/^\[(\d\d:\d\d)\]\s*(.*)$/)).filter(Boolean).slice(-6).reverse();
  return `
    <section class="cartao">
      <h2>Notas de hoje</h2>
      <input id="m-nota" placeholder="O que aconteceu agora" autocomplete="off" aria-label="Nota rápida">
      ${linhas.length ? `<ul class="mm-lista-notas">${linhas.map(([, h, t]) => `<li><small>${h}</small> ${esc(t)}</li>`).join('')}</ul>` : '<p class="dica">Enter salva com o horário, no registro de hoje do Diário.</p>'}
    </section>`;
}

// O centro da Mesa em partes, para o mapa ficar à vista sem rolar. Sem escolha, o mapa quando há um.
const PARTES = [['mapa', 'Mapa'], ['combatentes', 'Combatentes'], ['sessao', 'Sessão e notas']];
const CH_PARTE = 'ficha-dnd:mesaParte';

const parteDaMesa = () => sessionStorage.getItem(CH_PARTE) || (mapaAtual() ? 'mapa' : 'combatentes');

function mesa() {
  const vez = daVez();
  const x = escolhido();
  const doGrupo = M.sel?.startsWith('pj:') && pjPorUid(M.sel.slice(3)); // personagem aberto fora do combate
  const temOrdem = M.camp.combate.lista.length > 0;
  const temFicha = Boolean(doGrupo || x);
  const mapa = mapaAtual(); // com mapa, ele vem antes dos cartões; sem, o convite para criar vem depois
  const fixo = `${cartaoRecados()}${cartaoAcoes()}${htmlArea()}`.trim(); // fica à vista enquanto a coluna rola
  const parte = parteDaMesa();
  const bloco = (id, html) => `<div class="mm-parte ${id}" id="mm-${id}" role="tabpanel" ${parte === id ? '' : 'hidden'}>${html}</div>`;
  // Coluna sem nada para mostrar não ocupa lugar.
  return `
    <div class="mm ${mapaAmplo() ? 'amplo' : ''} ${temOrdem ? '' : 'sem-ordem'} ${temFicha ? '' : 'sem-ficha'} ${parte === 'mapa' ? 'no-mapa' : ''}">
      ${temOrdem ? colunaOrdem(vez) : ''}
      <div class="mm-centro" data-rola="centro">
        ${cartaoAgora()}
        ${fixo ? `<div class="mm-fixo">${fixo}</div>` : ''}
        ${cartaoFeito().trim() ? `<div class="m-feito">${cartaoFeito()}</div>` : ""}
        <div class="mm-partes" role="tablist" aria-label="Partes da mesa">${PARTES.map(([id, nome]) => `<button type="button" role="tab" data-m="mesa-parte" data-id="${id}" aria-selected="${parte === id}" aria-controls="mm-${id}">${nome}</button>`).join('')}</div>
        ${bloco('mapa', cartaoMapa(vez, x))}
        ${bloco('combatentes', cartaoGrade(vez, x))}
        ${bloco('sessao', `<div class="mm-dupla">${cartaoAoVivo()}${cartaoRolagens()}${cartaoSessao()}${cartaoNotas()}</div>`)}
      </div>
      ${temFicha ? `<section class="cartao mm-ficha" data-rola="ficha" aria-label="Ficha do combatente">
        <div class="mm-ficha-corpo">${doGrupo ? htmlPainelDoGrupo(doGrupo) : `${htmlPainel(x)}${htmlNoMapa(x)}`}</div>
      </section>` : ''}
    </div>`;
}

/** Turno no topo, visível em todas as abas do mestre no computador. */
function topo() {
  const cb = M.camp.combate;
  if (!cb.lista.length) return '';
  const vez = daVez();
  // Na Mesa, o cartão do alto já tem o botão de começar; nas outras abas, e na parte Mapa, ele fica aqui.
  if (!vez) return M.aba === 'combate' && parteDaMesa() !== 'mapa' ? '' : '<button type="button" class="botao destaque" data-m="comecar">Começar combate <kbd>N</kbd></button>';
  return `
    <button type="button" class="mm-turno" data-m="ir-combate"><small>Rodada ${cb.rodada}, vez de</small><b>${esc(entradaDe(vez.uid).nome)}</b></button>
    <button type="button" class="botao" data-m="voltar-turno" aria-label="Voltar um turno">Voltar</button>
    <button type="button" class="botao destaque" data-m="proximo">Próximo turno <kbd>N</kbd></button>`;
}

const noCelular = desenhos.combate;
desenhos.combate = () => (M.larga ? mesa() : noCelular());
desenhos.topo = topo;

acao('mesa-parte', (alvo) => { sessionStorage.setItem(CH_PARTE, alvo.dataset.id); M.ctx.render(); });
acao('ficha-pj', (alvo, uid) => { M.sel = `pj:${uid}`; M.ctx.render(); });
acao('abrir-pj', (alvo, uid) => abrirRegistro('grupo', 'pj', uid));
acao('abrir-sessao', (alvo, uid) => abrirRegistro('preparo', 'ses', uid));
acao('nova-sessao-mesa', () => { irPara('preparo'); acoes['nova-sessao'](); });

editor((el, ev) => {
  if (el.dataset?.mMesa !== 'sessao') return false;
  if (ev.type === 'change' && sessaoPorUid(el.value)) { M.camp.sessaoAtual = el.value; mudou(); }
  return true;
});
