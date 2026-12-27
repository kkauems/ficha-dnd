// Concentração, condições (com a folha de regras) e exaustão.
import { termo, infoTermo } from '../nucleo/termo.js';
import { CONDICOES, EXAUSTAO } from '../regras.js';
import { rodadasDe } from '../efeitos.js';
import { ic } from '../icones.js';
import { toast } from '../interface.js';
import * as Mestre from '../mestre.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { MAGIAS, magiaPorId } from '../nucleo/catalogo.js';
import { avancarTempo } from './efeitos-ativos.js';
import { pvMaxEfetivo, INCAPACITAM } from './vida.js';

/** Magia em concentração: a da lista da ficha com esse nome, se houver. */
function magiaConcentrada() {
  const nome = ficha.concentracao.trim().toLowerCase();
  if (!nome) return null;
  const m = ficha.magia.lista.find((x) => (x.nome || '').trim().toLowerCase() === nome);
  return m?.srd ? magiaPorId.get(m.srd) : MAGIAS.find((x) => x.nome.toLowerCase() === nome) || null;
}

/** Quantas rodadas (6 s) cabem na duração: "até 1 minuto" = 10. */
const rodadasDaDuracao = rodadasDe;

function cartaoConcentracao() {
  const ativa = ficha.concentracao.trim();
  const s = magiaConcentrada();
  const total = rodadasDaDuracao(s?.duracao);
  const rodada = Number(ficha.concRodada) || 1;
  const nomes = [...new Set(ficha.magia.lista.map((m) => (m.nome || '').trim()).filter(Boolean))];
  const deConc = ficha.magia.lista
    .filter((m) => !m.oculta && m.srd && magiaPorId.get(m.srd)?.conc)
    .map((m) => m.nome.trim()).filter((n, i, a) => n && a.indexOf(n) === i);
  if (ativa) {
    const passou = total && rodada > total;
    return `
    <section class="cartao conc-cartao ativa">
      <h2>Concentração ${infoTermo('concentracao', 'concentração')}</h2>
      <div class="conc-ativa">
        <span class="conc-icone" aria-hidden="true">${ic('brilho')}</span>
        <div class="conc-nome">
          <b>${esc(ativa)}</b>
          <small>${esc(s?.duracao || 'Duração não informada')}</small>
        </div>
      </div>
      <div class="conc-rodadas">
        <span>Rodada <b>${rodada}</b>${total && total <= 100 ? ` de ${total}` : ''}${passou ? ' · <em>a duração acabou</em>' : ''}</span>
        <button class="botao pequeno" data-acao="conc-rodada" data-d="-1" aria-label="Voltar uma rodada" ${rodada <= 1 ? 'disabled' : ''}>−</button>
        <button class="botao pequeno" data-acao="conc-rodada" data-d="1">+1 rodada</button>
      </div>
      <div class="botoes">
        <button class="botao" data-acao="rolar" data-tipo="resist" data-arg="con">${ic('dado')} Teste CON <small data-calc="resist:con"></small></button>
        <button class="botao perigo" data-acao="encerrar-concentracao">Encerrar</button>
      </div>
      <p class="dica abaixo">Levou dano? A CD é 10 ou metade do dano, o que for maior. Cair a 0 PV ou ficar incapacitado encerra a concentração.</p>
    </section>`;
  }
  return `
    <section class="cartao conc-cartao">
      <h2>Concentração ${infoTermo('concentracao', 'concentração')}</h2>
      <p class="dica">Você não está concentrado em nenhuma magia.${deConc.length ? ` Conjure pela Mesa (botão ${ic('brilho')} em Magias prontas) ou marque aqui sem gastar espaço:` : ''}</p>
      ${deConc.length ? `<div class="tags conc-opcoes">${deConc.map((n) => `<button class="tag todas" data-acao="concentrar" data-nome="${esc(n)}">${ic('brilho')} ${esc(n)}</button>`).join('')}</div>` : ''}
      <details class="conc-outra" data-chave="conc-outra">
        <summary>Outra magia</summary>
        <div class="concentracao">
          <input data-campo="concentracao" data-rerender list="lista-concentracao" value="" placeholder="Nome da magia" autocomplete="off" aria-label="Magia em concentração">
        </div>
        <datalist id="lista-concentracao">${nomes.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      </details>
    </section>`;
}

let regraAberta = null; // id da condição mostrada na folha de regras, ou null para todas

export function abrirRegraCondicao(id) {
  regraAberta = CONDICOES.some((c) => c.id === id) ? id : null;
  desenharRegra();
  const dlg = $('#regra');
  if (!dlg.open) dlg.showModal();
}

function desenharRegra() {
  const lista = regraAberta ? CONDICOES.filter((c) => c.id === regraAberta) : CONDICOES;
  const regras = (c) => `<ul>${c.regra.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  $('#rg-titulo').textContent = regraAberta ? lista[0].nome : 'Regras das condições';
  $('#rg-texto').innerHTML = regraAberta
    ? regras(lista[0])
    : `${lista.map((c) => `<h3>${c.nome}${ficha.condicoes.includes(c.id) && !Mestre.ativo() ? ' <small class="ativa">ativa</small>' : ''}</h3>${regras(c)}`).join('')}
      <h3>Exaustão</h3><p>Os efeitos somam: cada nível traz o seu e os dos níveis abaixo. Um descanso longo, com comida e água, tira 1 nível.</p>
      <ol>${EXAUSTAO.slice(1).map((x) => `<li>${x}</li>`).join('')}</ol>`;
  const tem = regraAberta && ficha.condicoes.includes(regraAberta);
  $('#rg-acoes').innerHTML = regraAberta && Mestre.ativo()
    ? '<button type="button" class="botao largo" data-acao="regra-condicao">Ver todas</button>'
    : regraAberta
    ? `<button type="button" class="botao ${tem ? '' : 'destaque'}" data-acao="condicao" data-id="${regraAberta}">${tem ? 'Tirar condição' : 'Marcar condição'}</button>
       <button type="button" class="botao" data-acao="regra-condicao">Ver todas</button>`
    : '';
}

export function cartaoEstado() {
  const ativas = CONDICOES.filter((c) => ficha.condicoes.includes(c.id));
  const ex = ficha.exaustao;
  return `
    ${cartaoConcentracao()}
    <section class="cartao">
      <h2>Condições ${ativas.length ? `<small>${ativas.length} ativa${ativas.length > 1 ? 's' : ''}</small>` : ''} <button class="link" data-acao="regra-condicao">Ver regras</button></h2>
      <div class="tags condicoes">
        ${CONDICOES.map((c) => `<span class="tag cond" role="button" tabindex="0" data-acao="condicao" data-id="${c.id}" aria-pressed="${ficha.condicoes.includes(c.id)}">${c.nome}</span>`).join('')}
      </div>
      ${ativas.length ? `<ul class="efeitos">${ativas.map((c) => `<li><button class="efeito-regra" data-acao="regra-condicao" data-id="${c.id}"><b>${c.nome}:</b> ${c.efeito} <span class="ver-regra">ver regra</span></button></li>`).join('')}</ul>` : ''}

      <h3>${termo('exaustao', 'Exaustão')}</h3>
      <div class="linha-exaustao">
        <div class="contador">
          <button class="icone" data-acao="exaustao" data-delta="-1" aria-label="Diminuir exaustão">−</button>
          <b class="valor-exaustao ${ex ? 'alerta' : ''}">${ex}</b>
          <button class="icone" data-acao="exaustao" data-delta="1" aria-label="Aumentar exaustão">+</button>
        </div>
        <p class="dica">${ex ? EXAUSTAO.slice(1, ex + 1).join(' ') : EXAUSTAO[0]}</p>
      </div>
    </section>`;
}


// ---------- ações ----------

registrar('fim-concentracao', () => {
  ficha.concentracao = '';
  toast('Concentração encerrada', 'info');
  salvarAgora(ficha);
  desenhar();
});

registrar('condicao', (alvo) => {
  const id = alvo.dataset.id;
  const tinha = ficha.condicoes.includes(id);
  ficha.condicoes = tinha ? ficha.condicoes.filter((c) => c !== id) : [...ficha.condicoes, id];
  if (!tinha && INCAPACITAM.includes(id) && ficha.concentracao) {
    const perdida = ficha.concentracao;
    ficha.concentracao = '';
    toast(`Concentração em ${perdida} perdida.`, 'aviso', { essencial: true, duracao: 7000, acao: { texto: 'Desfazer', aoClicar: () => { ficha.concentracao = perdida; salvarAgora(ficha); desenhar(); } } });
  }
  if (!tinha && id === 'inconsciente' && ficha.forma) {
    const forma = ficha.forma;
    ficha.forma = null;
    toast(`Inconsciente: a forma de ${forma.nome} acabou.`, 'aviso', { essencial: true, duracao: 7000, acao: { texto: 'Desfazer', aoClicar: () => { ficha.forma = forma; salvarAgora(ficha); desenhar(); } } });
  }
  if ($('#regra').open) desenharRegra();
  salvarAgora(ficha);
  desenhar();
});

registrar('regra-condicao', (alvo) => abrirRegraCondicao(alvo.dataset.id));

registrar('exaustao', (alvo) => {
  const antes = ficha.exaustao;
  ficha.exaustao = Math.min(6, Math.max(0, antes + Number(alvo.dataset.delta)));
  if (ficha.exaustao === antes) return;
  ficha.pv.atual = Math.min(ficha.pv.atual, pvMaxEfetivo());
  if (ficha.exaustao >= 6) ficha.concentracao = '';
  if (ficha.exaustao > antes) toast(`Exaustão ${ficha.exaustao}: ${EXAUSTAO[ficha.exaustao]}`, ficha.exaustao >= 6 ? 'erro' : 'aviso');
  salvarAgora(ficha);
  desenhar();
});

registrar('concentrar', (alvo) => {
  const antes = ficha.concentracao.trim();
  ficha.concentracao = alvo.dataset.nome;
  ficha.concRodada = 1;
  if (antes && antes !== ficha.concentracao) toast(`${antes} encerrada: só dá para manter uma concentração.`, 'aviso');
  salvarAgora(ficha);
  desenhar();
});

registrar('conc-rodada', (alvo) => {
  const d = Number(alvo.dataset.d);
  ficha.concRodada = Math.max(1, (Number(ficha.concRodada) || 1) + d);
  const fim = avancarTempo(d);
  if (fim.length) toast(fim.join(' '), 'info', { duracao: 7000, essencial: true });
  salvarAgora(ficha);
  desenhar();
});

registrar('encerrar-concentracao', () => {
  toast(`Concentração em ${ficha.concentracao} encerrada`, 'info');
  ficha.concentracao = '';
  salvarAgora(ficha);
  desenhar();
});
