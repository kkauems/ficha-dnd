// Ações com alvo que os jogadores mandam na sessão ao vivo: o mestre vê se acertou, aplica o dano (ou não) e a
// resposta volta a quem agiu. Dano num personagem vira um pedido comum, que o jogador dele confirma.
import { julgarAtaque } from '../sessao/acoes.js';
import { $, esc, M, combPorUid, pjPorUid, acao, redesenhar } from './estado.js';
import { aplicarComAviso } from './area.js';
import { notarQuedas } from './registro-texto.js';
import { salvarCamp } from './dados.js';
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

/** Chegaram as ações de uma pessoa. Devolve as frases das novas. No modo automático resolve o que dá para julgar. */
export function receberAcoes(conta, quem, lista, primeira) {
  if (!daCampanha()) return [];
  const frases = [];
  for (const a of [...lista].reverse()) {
    if (acoes().some((x) => x.id === a.id && x.conta === conta)) continue;
    const nova = { ...a, conta, quem, res: '' };
    sessao.sess.acoes = [...acoes(), nova].slice(-GUARDADAS);
    frases.push(`${quem}: ${a.nome} em ${a.alvoNome}`);
    const x = combPorUid(a.alvo);
    const juizo = julgarAtaque(a, caDe(x));
    // Ao reabrir o app nada se aplica sozinho: o mestre confere.
    if (!primeira && sessao.sess.opcoes.acoes === 'auto' && x?.tipo === 'mon' && juizo && (juizo === 'errou' || a.dano !== null)) {
      resolver(nova, juizo === 'errou' ? 'errou' : 'aplicar');
    }
  }
  if (frases.length) sessao.guardar();
  return frases;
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
  const abertas = acoes().filter((a) => !a.res);
  if (!abertas.length) return '';
  return `
    <section class="cartao mv-acoes">
      <h2>Ações dos jogadores <small>${abertas.length}</small></h2>
      <ul>${abertas.map(htmlAcao).join('')}</ul>
    </section>`;
}

acao('vivo-acao', (alvo) => {
  const a = acoes().find((x) => x.id === alvo.dataset.id && !x.res);
  if (!a) return;
  const valor = $('input', alvo.closest('.mv-acao'))?.value;
  resolver(a, alvo.dataset.t, Math.max(0, Math.floor(Number(valor)) || 0));
  redesenhar();
});
