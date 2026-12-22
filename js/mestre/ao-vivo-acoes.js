// Ações com alvo que os jogadores mandam na sessão ao vivo: o mestre vê se acertou, aplica o dano (ou não) e a
// resposta volta a quem agiu. Dano num personagem vira um pedido comum, que o jogador dele confirma.
import { toast } from '../interface.js';
import { julgarAtaque } from '../sessao/acoes.js';
import { colocar } from '../mapa/regras.js';
import { emMetros, METROS } from '../sessao/turno.js';
import { $, esc, M, combPorUid, pjPorUid, acao, redesenhar } from './estado.js';
import { aplicarComAviso } from './area.js';
import { notarQuedas } from './registro-texto.js';
import { mudou, salvarCamp } from './dados.js';
import { proximoTurno } from './combate.js';
import { AV, contaDoCartao } from './ao-vivo.js';
import { avisar, pedir } from './ao-vivo-pedidos.js';

const GUARDADAS = 60; // mais que o que cabe nos documentos de todos: resolvida não volta como nova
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

/** Fecha a ação. `tipo`: aplicar, metade ou errou. */
export function resolver(a, tipo, dano = a.dano) {
  const x = combPorUid(a.alvo);
  const qtd = tipo === 'errou' ? 0 : Math.max(0, tipo === 'metade' ? Math.floor((dano || 0) / 2) : dano || 0);
  let texto = tipo === 'errou' ? 'Errou' : qtd ? `Acertou: ${qtd} de dano` : 'Acertou';
  if (qtd && x?.tipo === 'mon') {
    if (aplicarComAviso([x.uid], 'dano', qtd)) { notarQuedas(); salvarCamp(); }
    if (x.pvMax && x.pv <= 0) texto += '. Caiu';
  } else if (qtd && x?.tipo === 'pj') {
    const conta = contaDoCartao(x.ref);
    if (conta && AV.participantes.some((p) => p.conta === conta)) pedir([{ conta, nome: x.nome }], { tipo: 'dano', qtd, dt: a.dt });
  }
  a.res = texto;
  sessao.guardar();
  avisar(a.conta);
}

function responder(a, texto) {
  a.res = texto;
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
  const { mapa } = M.camp.combate;
  if (!daVez(a) || !mapa?.pecas[a.alvo]) return responder(a, 'Não moveu: a vez já passou');
  const antes = [...mapa.pecas[a.alvo]];
  colocar(mapa, a.alvo, a.casa[0], a.casa[1]);
  responder(a, `Andou ${emMetros(a.passos * METROS)}`);
  mudou();
  toast(`${a.quem} andou ${emMetros(a.passos * METROS)}`, 'info', { duracao: 6000, acao: { texto: 'Desfazer', aoClicar: () => {
    if (!M.camp?.combate.mapa?.pecas[a.alvo]) return;
    colocar(M.camp.combate.mapa, a.alvo, antes[0], antes[1]);
    responder(a, 'Não moveu: o mestre desfez');
    mudou();
  } } });
}

/** Chegaram as ações de uma pessoa. Devolve as frases das novas. No modo automático resolve o que dá para julgar. */
export function receberAcoes(conta, quem, lista, primeira) {
  if (!daCampanha()) return [];
  const frases = [];
  for (const a of [...lista].reverse()) {
    if (acoes().some((x) => x.id === a.id && x.conta === conta)) continue;
    const nova = { ...a, conta, quem, res: '' };
    sessao.sess.acoes = [...acoes(), nova].slice(-GUARDADAS);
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
    if (!primeira && sessao.sess.opcoes.acoes === 'auto' && x?.tipo === 'mon' && juizo && (juizo === 'errou' || a.dano !== null)) {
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

function htmlAcao(a) {
  const x = combPorUid(a.alvo);
  const ca = caDe(x);
  const juizo = julgarAtaque(a, ca);
  const dado = [a.acerto !== null && `ataque ${a.acerto}`, a.natural && `${a.natural} natural`, a.certo && 'acerta sempre', ca && `CA ${esc(ca)}`].filter(Boolean).join(' · ');
  return `
    <li class="mv-acao" data-acao-id="${esc(a.id)}">
      <p><b>${esc(a.quem)}</b>: ${esc(a.nome)} em <b>${esc(x?.nome || a.alvoNome)}</b></p>
      <p class="mv-juizo ${juizo || ''}">${juizo === 'acertou' ? 'Acertou' : juizo === 'errou' ? 'Errou' : 'Você decide se acertou'}${dado ? ` <small>${dado}</small>` : ''}</p>
      <label class="campo mv-dano"><span>Dano${a.dt ? ` (${esc(a.dt)})` : ''}</span><input type="number" inputmode="numeric" min="0" value="${a.dano ?? ''}"></label>
      <div class="botoes">
        <button type="button" class="botao ${juizo === 'errou' ? '' : 'perigo'}" data-m="vivo-acao" data-t="aplicar" data-id="${esc(a.id)}">Aplicar</button>
        <button type="button" class="botao" data-m="vivo-acao" data-t="metade" data-id="${esc(a.id)}">Metade</button>
        <button type="button" class="botao" data-m="vivo-acao" data-t="errou" data-id="${esc(a.id)}">Errou</button>
      </div>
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
  const valor = $('input', alvo.closest('.mv-acao'))?.value;
  resolver(a, alvo.dataset.t, Math.max(0, Math.floor(Number(valor)) || 0));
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
