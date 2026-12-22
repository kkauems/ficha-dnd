// Tabelas do mestre com o conteúdo do Caldeirão de Tasha: ajudantes, conversa com criaturas, patronos do grupo,
// perigos naturais, regiões sobrenaturais e sessão zero. Aparecem só com o livro ligado nos Ajustes.

import { toast } from '../interface.js';
import { TASHA } from '../nucleo/fontes.js';
import { magiaPorId } from '../nucleo/catalogo.js';
import { AJUDANTES, DICA_AJUDANTE, ajudanteNoNivel, htmlAjudante, magiasDoAjudante } from '../nucleo/ajudantes.js';
import { CONVERSAS, PATRONOS, PERIGOS, EQUIVALENTES, REGIOES, FENOMENOS, SESSAO_ZERO, cdPesquisa, roteiroSessaoZero } from '../dados/mestre-tasha.js';
import { esc, M, acao, editor } from './estado.js';
import { mudou } from './dados.js';
import { nivelMedio } from './encontros.js';
import { guardarNoMundo } from './mundo.js';
import { abrirRegistro } from './desenho.js';
import { anotar, registroNovo } from './diario.js';
import { comDado, modoManual } from '../dados-rolagem/manual.js';

const est = { ajudante: AJUDANTES[0].id, nivel: 0, conversa: '', nd: '', patrono: '', perigo: '', regiao: '', sorteio: '' };
const por = (lista, id) => lista.find((x) => x.id === id) || null;
const opcoes = (lista, atual, vazio = 'Escolha') => `${vazio ? `<option value="">${vazio}</option>` : ''}${lista.map((x) => `<option value="${x.id}" ${x.id === atual ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}`;
const escolha = (rotulo, campo, lista, vazio) => `<label class="campo"><span>${rotulo}</span><select data-m-tce="${campo}">${opcoes(lista, est[campo], vazio)}</select></label>`;
const numero = (rotulo, campo, min, max, dica) => `<label class="campo"><span>${rotulo}</span><input type="number" inputmode="numeric" min="${min}" max="${max}" data-m-tce="${campo}" value="${est[campo] || ''}" placeholder="${dica}"></label>`;
const lista = (itens) => `<ul class="lista-simples">${itens.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
const botoes = (...b) => `<div class="botoes">${b.map(([a, t]) => `<button type="button" class="botao" data-m="${a}">${t}</button>`).join('')}</div>`;
const nivelAjudante = () => est.nivel || nivelMedio() || 1;

const cartaoAjudantes = () => `
    <section class="cartao">
      <h2>Ajudantes <small>Caldeirão de Tasha</small></h2>
      <p class="dica">Uma criatura de ND 1/2 ou menos que anda com o grupo e ganha níveis. O nível dela acompanha a média do grupo.</p>
      <div class="grade-2">${escolha('Classe', 'ajudante', AJUDANTES, '')}${numero('Nível', 'nivel', 1, 20, nivelMedio() || 1)}</div>
      <div class="m-reg im-texto m-espaco">
        <p>${esc(por(AJUDANTES, est.ajudante).resumo)}</p>
        ${htmlAjudante(est.ajudante, nivelAjudante())}
        <p class="dica">${DICA_AJUDANTE}</p>
        ${botoes(['tce-guardar-ajudante', 'Guardar no Mundo'])}
      </div>
      <p class="dica">O jogador que controla o ajudante escolhe a classe em Companheiros › Editar ficha.</p>
    </section>`;

function cartaoConversa() {
  const c = por(CONVERSAS, est.conversa);
  return `
    <section class="cartao">
      <h2>Conversar com criaturas <small>Caldeirão de Tasha</small></h2>
      <div class="grade-2">${escolha('Tipo', 'conversa', CONVERSAS)}${numero('Nível de desafio', 'nd', 0, 30, '0')}</div>
      ${c ? `
      <div class="m-reg m-espaco">
        <p class="m-dif"><b>${esc(c.pericia)} CD ${cdPesquisa(est.nd)}</b> para lembrar ou pesquisar o que ela quer.</p>
        ${lista(c.quer)}
        <p class="dica">Os desejos são ideias do app. Oferecer o certo pode melhorar a atitude dela ou dar vantagem no teste de Carisma.</p>
        ${botoes(['tce-guardar-conversa', 'Guardar no Mundo'], ['tce-anotar-conversa', 'Anotar na sessão'])}
      </div>` : '<p class="dica">Escolha o tipo da criatura para ver a perícia, a CD e o que ela costuma querer. Fração de ND conta como 0.</p>'}
    </section>`;
}

function cartaoPatronos() {
  const p = por(PATRONOS, est.patrono);
  return `
    <section class="cartao">
      <h2>Patronos do grupo <small>Caldeirão de Tasha</small></h2>
      ${escolha('Quem banca o grupo', 'patrono', PATRONOS)}
      ${p ? `
      <div class="m-reg m-espaco">
        <p>${esc(p.resumo)}</p>
        <p><b>O que oferece</b></p>${lista(p.vantagens)}
        <p><b>Missões para começar</b></p>${lista(p.missoes)}
        ${botoes(['tce-guardar-patrono', 'Guardar no Mundo'])}
      </div>` : '<p class="dica">Uma organização ou alguém poderoso que dá trabalho, apoio e um motivo para o grupo andar junto. Os valores ficam com você.</p>'}
    </section>`;
}

function cartaoPerigos() {
  const p = por(PERIGOS, est.perigo);
  return `
    <section class="cartao">
      <h2>Perigos naturais <small>Caldeirão de Tasha</small></h2>
      ${escolha('Perigo', 'perigo', PERIGOS)}
      ${p ? `<div class="m-reg m-espaco">${lista(p.regra)}</div>` : ''}
      <details class="m-espaco" data-chave="tce-equivalentes"><summary>Usar uma magia como perigo</summary>
        <p class="dica">Resolva o perigo com as regras da magia, sem conjurador. Escolha a CD pelo nível do grupo (a tabela de armadilhas serve). Toque para ler a magia.</p>
        <ul class="lista-simples">${EQUIVALENTES.map((e) => [e, magiaPorId.get(e.magia)]).filter(([, m]) => m).map(([e, m]) => `<li>${esc(e.nome)}: <button type="button" class="link" data-m="ver-magia" data-id="${esc(m.id)}">${esc(m.nome)}</button></li>`).join('')}</ul>
      </details>
    </section>`;
}

function cartaoRegioes() {
  const r = por(REGIOES, est.regiao);
  return `
    <section class="cartao">
      <h2>Regiões sobrenaturais <small>Caldeirão de Tasha</small></h2>
      ${escolha('Região', 'regiao', REGIOES)}
      ${r ? `
      <div class="m-reg m-espaco">
        <p>${esc(r.resumo)}</p>
        <button type="button" class="botao largo destaque" data-m="tce-sortear-regiao">🎲 Sortear acontecimento</button>
        ${est.sorteio ? `<p class="m-dif"><b>Acontece:</b> ${esc(est.sorteio)}.</p>` : ''}
        ${botoes(['tce-guardar-regiao', 'Guardar no Mundo'], ...(est.sorteio ? [['tce-anotar-regiao', 'Anotar na sessão']] : []))}
      </div>` : ''}
      <p class="dica">Bons momentos para sortear: o grupo entra ou passa uma hora ali, alguém conjura uma magia de 1º círculo ou maior, usa um item mágico ou perde mais da metade dos PV. Os acontecimentos são ideias do app.</p>
      <details data-chave="tce-fenomenos"><summary>Fenômenos mágicos</summary>
        <div class="im-texto">${FENOMENOS.map((f) => `<p><b>${esc(f.nome)}.</b> ${esc(f.resumo)}</p>`).join('')}</div>
      </details>
    </section>`;
}

const sessaoZero = () => M.camp.diario.find((d) => d.titulo.trim().toLowerCase() === 'sessão zero');
const cartaoSessaoZero = () => `
    <section class="cartao">
      <h2>Sessão zero <small>Caldeirão de Tasha</small></h2>
      <p class="dica">O que combinar com o grupo antes de começar. O botão cria o roteiro no Diário para você preencher durante a conversa.</p>
      ${SESSAO_ZERO.map((s) => `<details data-chave="tce-zero-${s.id}"><summary>${esc(s.nome)}</summary>${lista(s.itens)}</details>`).join('')}
      <button type="button" class="botao largo destaque m-espaco" data-m="tce-sessao-zero">${sessaoZero() ? 'Abrir a sessão zero no Diário' : 'Criar roteiro no Diário'}</button>
    </section>`;

/** [id, nome na escolha do topo, desenho, livro] */
export const CARTOES_TASHA = [
  ['ajudantes', 'Ajudantes', cartaoAjudantes, TASHA], ['conversa', 'Conversa', cartaoConversa, TASHA], ['patronos', 'Patronos', cartaoPatronos, TASHA],
  ['perigos', 'Perigos', cartaoPerigos, TASHA], ['regioes', 'Regiões', cartaoRegioes, TASHA], ['sessao-zero', 'Sessão zero', cartaoSessaoZero, TASHA],
];
/** Para a busca do mestre: deixa o item escolhido no cartão dele. */
export function escolherTasha(campo, id) { est[campo] = id; if (campo === 'regiao') est.sorteio = ''; }

acao('tce-guardar-ajudante', () => {
  const a = ajudanteNoNivel(est.ajudante, nivelAjudante());
  guardarNoMundo(`Ajudante (${a.def.nome.toLowerCase()})`, [`${a.def.nome} nível ${a.nivel}.`, ...a.caracs.map((c) => `${c.nome}: ${c.texto}`), a.magias ? `Magias: ${magiasDoAjudante(a.magias)}.` : ''].filter(Boolean).join('\n'), 'ajudante', 'npc');
});
const textoConversa = (c) => `${c.pericia} CD ${cdPesquisa(est.nd)} para saber o que quer. Ideias: ${c.quer.join('; ')}.`;
acao('tce-guardar-conversa', () => { const c = por(CONVERSAS, est.conversa); if (c) guardarNoMundo(`Conversa: ${c.nome.toLowerCase()}`, textoConversa(c), 'conversa'); });
acao('tce-anotar-conversa', () => { const c = por(CONVERSAS, est.conversa); if (c) toast(`Anotado em ${anotar(`Conversa com ${c.nome.toLowerCase()}: ${textoConversa(c)}`)}`, 'sucesso'); });
acao('tce-guardar-patrono', () => {
  const p = por(PATRONOS, est.patrono);
  if (p) guardarNoMundo(`Patrono: ${p.nome.toLowerCase()}`, `${p.resumo}\n\nOferece:\n${p.vantagens.map((v) => `- ${v}`).join('\n')}\n\nMissões:\n${p.missoes.map((v) => `- ${v}`).join('\n')}`, 'patrono', 'faccao');
});
acao('tce-sortear-regiao', () => {
  const r = por(REGIOES, est.regiao);
  if (!r) return;
  // No app não repete o que já está na tela; com o dado na mão, vale o número que saiu.
  const lista = modoManual() ? r.efeitos : r.efeitos.filter((e) => e !== est.sorteio);
  comDado('Acontecimento da região', `1d${lista.length}`, (v) => { est.sorteio = lista[v - 1]; M.ctx.render(); });
});
acao('tce-guardar-regiao', () => {
  const r = por(REGIOES, est.regiao);
  if (r) guardarNoMundo(`Região: ${r.nome.toLowerCase()}`, `${r.resumo}\n\nPode acontecer:\n${r.efeitos.map((v) => `- ${v}`).join('\n')}`, 'região', 'lugar');
});
acao('tce-anotar-regiao', () => {
  const r = por(REGIOES, est.regiao);
  if (r && est.sorteio) toast(`Anotado em ${anotar(`${r.nome}: ${est.sorteio}.`)}`, 'sucesso');
});
acao('tce-sessao-zero', () => {
  let d = sessaoZero();
  if (!d) {
    d = registroNovo({ titulo: 'Sessão zero', resumo: roteiroSessaoZero() });
    M.camp.diario.unshift(d);
    mudou();
  }
  abrirRegistro('diario', 'dia', d.uid);
});

editor((el, ev) => {
  const k = el.dataset?.mTce;
  if (!k) return false;
  if (ev.type !== 'change') return true;
  if (k === 'nivel' || k === 'nd') est[k] = Math.max(0, Math.min(k === 'nd' ? 30 : 20, Math.floor(Number(el.value)) || 0));
  else escolherTasha(k, el.value);
  M.ctx.render();
  return true;
});
