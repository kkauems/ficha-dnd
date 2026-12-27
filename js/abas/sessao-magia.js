// Magia conjurada numa sessão ao vivo: depois de gastar o espaço, escolher em quem e o que acontece. Dano usa a
// janela de ataque; cura, condição e o resto vão como pedido ao mestre. Fechar a janela deixa tudo na conversa.
import { CONDICOES } from '../regras.js';
import { ic } from '../icones.js';
import * as Mestre from '../mestre.js';
import { ficha, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, $$, esc } from '../nucleo/utilidades.js';
import { segmentado } from '../nucleo/botoes.js';
import { get } from '../nucleo/calculos.js';
import { toast } from '../interface.js';
import { aoConjurar } from '../magias/conjurar.js';
import { curaNoCirculo } from '../magias/cura.js';
import { comDado } from '../dados-rolagem/manual.js';
import { S } from '../sessao/jogador.js';
import { mandarAcao } from '../sessao/acoes-jogador.js';
import { minhaAgora, turnoAtual, mudarTurno } from '../sessao/turno-jogador.js';
import { abrir as abrirAtaque } from './sessao-atacar.js';

/** Todos na ordem de iniciativa, inclusive a própria pessoa e quem caiu (é quem mais precisa de cura). */
const todos = () => S.mesa?.lista || [];
const jogando = () => S.fase === 'dentro' && !Mestre.ativo() && ficha.id === S.dados.ficha && Boolean(S.mesa?.emCombate) && todos().length > 0;

let atual = null; // { nome, alvos: Set, efeito, expr }

const pilula = (acao, v, rotulo, ligado) => `<button type="button" class="tag todas" data-acao="${acao}" data-v="${esc(v)}" aria-pressed="${ligado}">${esc(rotulo)}</button>`;

/** A janela de usar em alguém: `nome` da magia ou habilidade; `expr`, os dados de cura. */
export function abrirUso({ nome = '', expr = '', efeito = 'aviso' } = {}) {
  if (!jogando()) return;
  atual = { nome, expr, efeito, alvos: new Set() };
  $('#at-titulo').textContent = nome || 'Usar em alguém';
  $('#at-corpo').innerHTML = `
    ${nome ? '' : '<label class="campo"><span>O que você usa</span><input id="us-nome" autocomplete="off" placeholder="Magia, habilidade ou item"></label>'}
    <div class="cj-alvos"><b>Em quem? <small>pode marcar vários</small></b>
      <div class="tags" role="group" aria-label="Alvos">${todos().map((x) => pilula('us-alvo', x.id, x.conta === S.conta ? 'Você' : x.nome, false)).join('')}</div></div>
    <div class="cj-alvos"><b>O que acontece?</b>
      ${segmentado('O que acontece', [['cura', 'Cura'], ['cond', 'Condição'], ['aviso', 'Outra coisa']].map(([v, n]) => [`data-acao="us-efeito" data-v="${v}"`, n, v === efeito]))}</div>
    <div id="us-cura" class="at-numero" ${efeito === 'cura' ? '' : 'hidden'}>
      <label class="campo"><span>Cura${expr ? ` (${esc(expr)})` : ''}</span><input id="us-qtd" type="number" inputmode="numeric" min="0"></label>
      ${expr ? `<button type="button" class="botao" data-acao="us-rolar">${ic('dado')} Rolar</button>` : ''}
    </div>
    <label class="campo" id="us-cond" ${efeito === 'cond' ? '' : 'hidden'}><span>Condição</span><select id="us-qual">${CONDICOES.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></label>
    <button type="button" class="botao largo destaque" data-acao="us-mandar">Enviar ao mestre</button>`;
  if (!$('#atacar').open) $('#atacar').showModal();
}

aoConjurar(({ nome, srd, circulo, ataque, expr }) => {
  if (!jogando()) return;
  if (ataque) return abrirAtaque(ataque.uid, null, { expr });
  if (srd && /pessoal/i.test(srd.alcance || '')) return;
  // A classe da magia na lista manda; sem ela, a primeira que conjura.
  const daMagia = ficha.magia.lista.find((m) => m.srd === srd?.id)?.classeUid;
  const conj = ficha.classes.find((c) => c.uid === daMagia && c.conj !== 'nenhuma') || ficha.classes.find((c) => c.conj !== 'nenhuma');
  const cura = srd ? curaNoCirculo(srd.id, Number(srd.nivel), circulo, Number(get('mod', conj?.atrConj)) || 0) : '';
  abrirUso({ nome, expr: cura, efeito: cura ? 'cura' : 'aviso' });
});

registrar('usar-em-alguem', () => abrirUso());
registrar('us-alvo', (alvo) => {
  const v = alvo.dataset.v;
  if (atual.alvos.has(v)) atual.alvos.delete(v); else atual.alvos.add(v);
  alvo.setAttribute('aria-pressed', String(atual.alvos.has(v)));
});
registrar('us-efeito', (alvo) => {
  atual.efeito = alvo.dataset.v;
  $$('[data-acao="us-efeito"]').forEach((b) => b.setAttribute('aria-pressed', String(b === alvo)));
  $('#us-cura').hidden = atual.efeito !== 'cura';
  $('#us-cond').hidden = atual.efeito !== 'cond';
});
registrar('us-rolar', () => comDado(`Cura: ${atual.nome}`, atual.expr, (total) => { $('#us-qtd').value = total; }));
registrar('us-mandar', () => {
  const nome = atual.nome || $('#us-nome').value.trim();
  if (!nome) return toast('Diga o que você usa.', 'aviso');
  const marcados = todos().filter((x) => atual.alvos.has(x.id));
  if (!marcados.length) return toast('Escolha o alvo.', 'aviso');
  const qtd = $('#us-qtd').value;
  if (atual.efeito === 'cura' && qtd === '') return toast('Role ou digite o resultado.', 'aviso');
  for (const x of marcados) mandarAcao({ tipo: atual.efeito, alvo: x.id, alvoNome: x.nome, nome, qtd, cond: $('#us-qual').value, rodada: S.mesa.rodada });
  if (minhaAgora() && !turnoAtual().acao) mudarTurno({ acao: 'ação' });
  $('#atacar').close();
  desenhar();
  toast(`Mandado ao mestre: ${nome} em ${marcados.map((x) => x.nome).join(', ')}`, 'sucesso');
});
