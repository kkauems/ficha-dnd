// Ações com alvo que os jogadores mandam na sessão ao vivo: o mestre vê se acertou, aplica o dano (ou não) e a
// resposta volta a quem agiu. Dano, cura e condição num personagem entram direto na ficha dele.
import { CONDICOES } from '../regras.js';
import { toast } from '../interface.js';
import { julgarAtaque, juntarAcao } from '../sessao/acoes.js';
import { colocar } from '../mapa/regras.js';
import { mapaVisto, mesmoTerreno } from '../mapa/rascunho.js';
import { emMetros, METROS, movimento } from '../sessao/turno.js';
import { $, esc, M, combPorUid, pjPorUid, acao, redesenhar } from './estado.js';
import { nomeAtr } from '../nucleo/utilidades.js';
import { aplicarComAviso } from './area.js';
import { anotar, nomeNaMesa } from './feito.js';
import { notarQuedas } from './registro-texto.js';
import { mudou, salvarCamp } from './dados.js';
import { proximoTurno } from './combate.js';
import { AV, contaDoCartao } from './ao-vivo.js';
import { avisar, condicaoAoVivo, pedir } from './ao-vivo-pedidos.js';

let sessao = null; // { sess (a de ao-vivo.js: acoes = [{ conta, quem, res, ...ação }]), guardar() }

export function abrirAcoes(nova) { sessao = nova; }
export function esquecerAcoes() { sessao = null; }

const acoes = () => sessao?.sess.acoes || [];
const daCampanha = () => Boolean(sessao) && M.camp?.id === sessao.sess.camp;

/** CA do alvo: a da ficha ao vivo, a do cartão do Grupo ou a da criatura. */
function caDe(x) {
  if (!x) return '';
  if (x.tipo !== 'pj') return x.ca;
  return M.aoVivo?.(x.ref)?.ca || pjPorUid(x.ref)?.ca || '';
}

const nomeCond = (id) => CONDICOES.find((c) => c.id === id)?.nome || id;
/** A conta de quem joga com o personagem, se está na sessão. */
function naSessao(x) {
  const conta = x?.tipo === 'pj' && contaDoCartao(x.ref);
  return conta && AV.participantes.some((p) => p.conta === conta) ? conta : '';
}

/** PV no alvo: criatura muda aqui; personagem recebe na ficha. */
function darPv(x, tipo, qtd, dt = '') {
  if (!qtd || !x) return;
  if (x.tipo === 'mon') {
    if (aplicarComAviso([x.uid], tipo, qtd)) { notarQuedas(); salvarCamp(); }
    return;
  }
  const conta = naSessao(x);
  if (conta) pedir([{ conta, nome: x.nome }], { tipo, qtd, dt, daAcao: true });
}

/**
 * Fecha a ação. `tipo`: aplicar, metade ou errou (no teste de resistência: falhou, passou com metade, passou).
 * `valor`: o dano ou a cura que o mestre deixou no campo.
 */
export function resolver(a, tipo, valor = a.tipo === 'cura' ? a.qtd : a.dano) {
  const x = combPorUid(a.alvo);
  const nao = tipo === 'errou';
  if (a.tipo === 'cura') {
    const qtd = nao ? 0 : Math.max(0, valor || 0);
    darPv(x, 'cura', qtd);
    return responder(a, nao ? 'Não funcionou' : `Curou ${qtd}`);
  }
  if (a.tipo === 'cond') {
    if (!nao && x) {
      if (!x.cond.includes(a.cond)) x.cond = [...x.cond, a.cond];
      if (x.tipo === 'pj') condicaoAoVivo(x.ref, x.nome, a.cond, true, true);
      mudou();
    }
    return responder(a, nao ? 'Resistiu' : `Condição: ${nomeCond(a.cond)}`);
  }
  if (a.tipo === 'aviso') return responder(a, 'O mestre viu');
  const qtd = nao ? 0 : Math.max(0, tipo === 'metade' ? Math.floor((valor || 0) / 2) : valor || 0);
  const antes = a.cd ? (tipo === 'aplicar' ? 'Falhou' : 'Passou') : nao ? 'Errou' : 'Acertou';
  darPv(x, 'dano', qtd, a.dt);
  let texto = qtd ? `${antes}: ${qtd} de dano` : antes;
  if (qtd && x?.tipo === 'mon' && x.pvMax && x.pv <= 0) texto += '. Caiu';
  return responder(a, texto);
}

function responder(a, texto) {
  a.res = texto;
  if (a.tipo === 'mover') { if (!texto.startsWith('Não')) anotar({ q: a.quem, r: texto }, [a.alvo]); }
  else if (a.tipo !== 'fim') anotar({ q: a.quem, o: a.nome, a: nomeNaMesa(a.alvo) || a.alvoNome, r: texto }, [a.alvo]);
  sessao.guardar();
  avisar(a.conta);
}
/** A ação de turno é da vez que está em jogo, e de quem a mandou. */
function daVez(a) {
  const { combate } = M.camp;
  const x = combPorUid(a.alvo);
  return x?.tipo === 'pj' && contaDoCartao(x.ref) === a.conta && combate.vez === a.alvo && combate.rodada === a.rodada;
}

/** O movimento entra direto, na vez de quem anda, a menos que o mestre tenha travado. Dá para desfazer. */
function mover(a) {
  if (sessao.sess.opcoes.movimento === 'travado') return responder(a, 'Não moveu: o mestre travou o movimento');
  const mapa = mapaVisto(M.camp.combate); // a jogada vale no mapa que a pessoa vê
  if (!daVez(a) || !mapa?.pecas[a.alvo]) return responder(a, 'Não moveu: a vez já passou');
  // Confere de novo aqui: o aparelho do jogador pode ter outra versão do mapa (ou ter sido adulterado).
  // Só a própria peça entra na conta, para uma casa com inimigo escondido não se denunciar pela recusa.
  const antes = [...mapa.pecas[a.alvo]];
  const feito = movimento({ ...mapa, pecas: { [a.alvo]: antes } }, a.alvo, a.casa, Infinity);
  if (feito.erro !== undefined) return responder(a, 'Não moveu: o caminho não está livre');
  a.passos = feito.passos;
  andar(a.alvo, feito.casa);
  responder(a, `Andou ${emMetros(a.passos * METROS)}`);
  mudou();
  toast(`${a.quem} andou ${emMetros(a.passos * METROS)}`, 'info', { duracao: 6000, acao: { texto: 'Desfazer', aoClicar: () => {
    if (!M.camp || !mapaVisto(M.camp.combate)?.pecas[a.alvo]) return;
    andar(a.alvo, antes);
    responder(a, 'Não moveu: o mestre desfez');
    mudou();
  } } });
}
/** Move só esta peça: no mapa dos jogadores e, se o terreno for o mesmo, no rascunho do mestre, sem enviar o resto. */
function andar(uid, [x, y]) {
  const visto = mapaVisto(M.camp.combate);
  const { mapa } = M.camp.combate;
  colocar(visto, uid, x, y);
  if (mapa !== visto && mesmoTerreno(mapa, visto) && mapa.pecas[uid]) colocar(mapa, uid, x, y);
}

/** Chegaram as ações de uma pessoa. Devolve as frases das novas. No modo automático resolve o que dá para julgar. */
export function receberAcoes(conta, quem, lista, primeira) {
  if (!daCampanha()) return [];
  const frases = [];
  for (const a of [...lista].reverse()) {
    if (acoes().some((x) => x.id === a.id && x.conta === conta)) continue;
    const nova = { ...a, conta, quem, res: '' };
    sessao.sess.acoes = juntarAcao(acoes(), nova);
    if (a.tipo === 'mover') { mover(nova); continue; }
    if (a.tipo === 'fim') {
      if (daVez(nova)) frases.push(`${quem} terminou o turno`);
      else nova.res = 'A vez já tinha passado';
      continue;
    }
    frases.push(`${quem}: ${a.nome} em ${a.alvoNome}`);
    const x = combPorUid(a.alvo);
    const juizo = julgarAtaque(a, caDe(x));
    // Ao reabrir o app nada se aplica sozinho: o mestre confere.
    if (!primeira && !a.tipo && sessao.sess.opcoes.acoes === 'auto' && x?.tipo === 'mon' && juizo && (juizo === 'errou' || a.dano !== null)) {
      resolver(nova, juizo === 'errou' ? 'errou' : 'aplicar');
    }
  }
  sessao.guardar();
  return frases;
}

function htmlFim(a) {
  return `
    <li class="mv-acao">
      <p><b>${esc(a.quem)}</b> terminou o turno <small>${esc(a.nome)}</small></p>
      <div class="botoes">
        <button type="button" class="botao destaque" data-m="vivo-fim" data-id="${esc(a.id)}">Passar a vez</button>
        <button type="button" class="botao" data-m="vivo-fim" data-id="${esc(a.id)}" data-v="nao">Ainda não</button>
      </div>
    </li>`;
}

const botao = (a, t, rotulo, classe = '') => `<button type="button" class="botao ${classe}" data-m="vivo-acao" data-t="${t}" data-id="${esc(a.id)}">${rotulo}</button>`;
const quemEmQuem = (a, x) => `<p><b>${esc(a.quem)}</b>: ${esc(a.nome)} em <b>${esc(x?.nome || a.alvoNome)}</b></p>`;
const campoValor = (rotulo, v) => `<label class="campo mv-dano"><span>${rotulo}</span><input type="number" inputmode="numeric" min="0" value="${v ?? ''}"></label>`;

/** Cura, condição ou só um aviso. */
function htmlEfeito(a, x) {
  const corpo = a.tipo === 'cura' ? `${campoValor('Cura', a.qtd || '')}<div class="botoes">${botao(a, 'aplicar', 'Curar', 'sucesso')}${botao(a, 'errou', 'Não')}</div>`
    : a.tipo === 'cond' ? `<p class="mv-juizo">${esc(nomeCond(a.cond))}</p><div class="botoes">${botao(a, 'aplicar', 'Aplicar', 'perigo')}${botao(a, 'errou', 'Resistiu')}</div>`
      : `<div class="botoes">${botao(a, 'aplicar', 'Visto')}</div>`;
  return `<li class="mv-acao">${quemEmQuem(a, x)}${corpo}</li>`;
}

function htmlAcao(a) {
  const x = combPorUid(a.alvo);
  if (a.tipo) return htmlEfeito(a, x);
  const ca = caDe(x);
  const juizo = julgarAtaque(a, ca);
  const dado = [a.acerto !== null && `ataque ${a.acerto}`, a.natural && `${a.natural} natural`, a.certo && 'acerta sempre', !a.cd && ca && `CA ${esc(ca)}`].filter(Boolean).join(' · ');
  const titulo = a.cd ? `Resistência de ${esc(nomeAtr(a.atr))}, CD ${a.cd}` : juizo === 'acertou' ? 'Acertou' : juizo === 'errou' ? 'Errou' : 'Você decide se acertou';
  return `
    <li class="mv-acao">
      ${quemEmQuem(a, x)}
      <p class="mv-juizo ${juizo || ''}">${titulo}${dado ? ` <small>${dado}</small>` : ''}</p>
      ${campoValor(`Dano${a.dt ? ` (${esc(a.dt)})` : ''}`, a.dano)}
      <div class="botoes">${a.cd ? `${botao(a, 'aplicar', 'Falhou', 'perigo')}${botao(a, 'metade', 'Passou: metade')}${botao(a, 'errou', 'Passou: nada')}`
    : `${botao(a, 'aplicar', 'Aplicar', juizo === 'errou' ? '' : 'perigo')}${botao(a, 'metade', 'Metade')}${botao(a, 'errou', 'Errou')}`}</div>
    </li>`;
}

/** Cartão das ações que esperam o mestre, da mais antiga para a mais nova. */
export function cartaoAcoes() {
  if (!daCampanha()) return '';
  // Aviso de fim de turno some quando a vez passa por outro caminho.
  const abertas = acoes().filter((a) => !a.res && (a.tipo !== 'fim' || daVez(a)));
  if (!abertas.length) return '';
  return `
    <section class="cartao mv-acoes">
      <h2>Ações dos jogadores <small>${abertas.length}</small></h2>
      <ul>${abertas.map((a) => (a.tipo === 'fim' ? htmlFim(a) : htmlAcao(a))).join('')}</ul>
    </section>`;
}

acao('vivo-acao', (alvo) => {
  const a = acoes().find((x) => x.id === alvo.dataset.id && !x.res);
  if (!a) return;
  const campo = $('input', alvo.closest('.mv-acao'));
  resolver(a, alvo.dataset.t, campo ? Math.max(0, Math.floor(Number(campo.value)) || 0) : undefined);
  redesenhar();
});
acao('vivo-fim', (alvo) => {
  const a = acoes().find((x) => x.id === alvo.dataset.id && !x.res);
  if (!a) return;
  if (alvo.dataset.v === 'nao') { responder(a, 'O mestre pediu para esperar'); return redesenhar(); }
  const passar = daVez(a);
  responder(a, 'Turno encerrado');
  if (!passar) return redesenhar();
  M.sel = null;
  proximoTurno(1, M.larga);
  mudou();
});
