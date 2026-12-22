// Cartão "Seu turno" da sessão ao vivo: movimento que resta, ação, ação bônus, reação, as ações comuns e
// "Terminar turno". Tudo é opcional: quem joga na mesa física não precisa tocar em nada.
import { desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { toast } from '../interface.js';
import { acoesEnviadas } from '../sessao/acoes-jogador.js';
import { COMUNS, METROS, emMetros } from '../sessao/turno.js';
import { meu, minhaAgora, turnoAtual, mudarTurno, movimentoDoTurno, terminarTurno } from '../sessao/turno-jogador.js';
import { MAPA } from '../sessao/mapa-jogador.js';
import { avisoDoMovimento } from './sessao-mapa.js';
import { htmlOpcoes } from './sessao-opcoes.js';
import './sessao-magia.js';

const pilula = (acao, v, rotulo, ligado) => `<button type="button" class="tag todas" data-acao="${acao}" data-v="${v}" aria-pressed="${ligado}">${rotulo}</button>`;
const noMapa = () => Boolean(MAPA.dados?.mapa.pecas[meu()?.id]);

export function cartaoTurno() {
  if (!meu()) return '';
  const t = turnoAtual();
  const reacao = pilula('turno-usar', 'reacao', t.reacao ? 'Reação usada' : 'Reação', t.reacao);
  if (!minhaAgora()) return `<section class="cartao"><h2>Fora da sua vez</h2><div class="tags">${reacao}</div>${htmlOpcoes(['reacao'])}</section>`;
  const { total, resta } = movimentoDoTurno();
  const fim = t.fim && acoesEnviadas().find((a) => a.id === t.fim);
  return `
    <section class="cartao sv-turno">
      <h2>Seu turno</h2>
      <p class="sv-mov">Movimento: <b>${emMetros(resta)}</b> <small>de ${emMetros(total)}</small></p>
      ${avisoDoMovimento()}
      ${noMapa() ? '<p class="dica">Para andar, toque em “Mover” no mapa.</p>' : `<div class="botoes">
        <button type="button" class="botao pequeno" data-acao="turno-andar" data-v="1" ${resta < METROS ? 'disabled' : ''}>Andei ${emMetros(METROS)}</button>
        <button type="button" class="botao pequeno" data-acao="turno-andar" data-v="-1" ${t.manual ? '' : 'disabled'}>Voltar</button></div>`}
      <div class="tags" role="group" aria-label="O que já foi usado">
        ${pilula('turno-usar', 'acao', t.acao ? 'Ação usada' : 'Ação', Boolean(t.acao))}
        ${pilula('turno-usar', 'bonus', t.bonus ? 'Ação bônus usada' : 'Ação bônus', t.bonus)}
        ${reacao}
      </div>
      ${htmlOpcoes()}
      <details class="sv-comuns" data-chave="turno-comuns"><summary>Disparada, Esquivar e outras ações</summary>
        <div class="tags">${COMUNS.map(([id, nome]) => pilula('turno-comum', id, nome, t.acao === id)).join('')}</div></details>
      <button type="button" class="botao largo" data-acao="usar-em-alguem">Curar, pôr condição ou usar em alguém</button>
      ${fim && !fim.res ? '<p class="dica">Esperando o mestre passar a vez.</p>' : ''}
      ${fim?.res ? `<p class="dica">${fim.res}.</p>` : ''}
      <button type="button" class="botao largo destaque" data-acao="turno-fim">${fim && !fim.res ? 'Avisar de novo' : 'Terminar turno'}</button>
    </section>`;
}

registrar('turno-usar', (alvo) => {
  const t = turnoAtual();
  const v = alvo.dataset.v;
  if (v === 'acao') mudarTurno(t.acao ? { acao: '', disparada: false } : { acao: 'ação' });
  else mudarTurno({ [v]: !t[v] });
  desenhar();
});
registrar('turno-comum', (alvo) => {
  const t = turnoAtual();
  const id = alvo.dataset.v;
  const tirar = t.acao === id;
  mudarTurno({ acao: tirar ? '' : id, disparada: !tirar && id === 'disparada' });
  desenhar();
});
registrar('turno-andar', (alvo) => {
  mudarTurno({ manual: Math.max(0, turnoAtual().manual + Number(alvo.dataset.v) * METROS) });
  desenhar();
});
registrar('turno-fim', () => {
  if (!terminarTurno()) return;
  desenhar();
  toast('Avisei o mestre que você terminou', 'sucesso');
});
