// Painel lateral da ficha no computador: o detalhe de uma linha (js/nucleo/linha.js) aparece ao lado,
// um por vez, e a linha fica marcada na lista. No celular abre no próprio lugar.
import { $, $$ } from '../nucleo/utilidades.js';

let atual = null; // data-chave do que está no painel
let tela = null; // a configuração de quem desenhou
let removendo = null; // quantos havia na lista quando se tocou em "Remover"

const prefixo = (chave) => chave.split('-')[0];
const contar = (escopo, chave) => (escopo ? $$(tela.seletor, escopo).filter((d) => prefixo(d.dataset.chave) === prefixo(chave)).length : 0);

const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

// Na tela larga o detalhe entra na própria coluna de estado, abaixo dos PV; na menor, numa coluna igual a ela.
function painelLateral(main) {
  let lado = $('#lateral');
  if (!lado) {
    lado = Object.assign(document.createElement('aside'), { id: 'lateral', hidden: true });
    lado.setAttribute('aria-label', 'Detalhes');
  }
  const coluna = document.body.classList.contains('com-estado') ? $('#lado-estado') : main;
  if (lado.parentElement !== coluna) coluna.append(lado);
  return lado;
}

// Voltar do aparelho: com o detalhe ao lado aberto, fecha o detalhe em vez de sair do app.
const noHistorico = () => Boolean(globalThis.history?.state?.detalhe);
let saindo = false; // o voltar é assíncrono: pedir duas vezes sairia do app

function sairDoHistorico() {
  if (saindo || !noHistorico()) return;
  saindo = true;
  history.back();
}

function esvaziar(lado) {
  lado.innerHTML = '';
  lado.hidden = true;
  document.body.classList.remove('com-lateral');
}

function descartar(d) {
  d.open = false;
}

/** Só o que estava recolhido vai para o painel, com o nome e o apoio da linha no alto; a linha fica marcada. */
function levarDetalhe(lado, d) {
  const resumo = $(':scope > summary', d);
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'linha-aqui';
  botao.dataset.lateral = 'fechar';
  botao.setAttribute('aria-expanded', 'true');
  botao.innerHTML = resumo.innerHTML;
  const nome = $('.linha-nome', resumo);
  const apoio = $('.linha-apoio', resumo);
  const caixa = document.createElement('section');
  caixa.className = 'cartao';
  caixa.innerHTML = `
    <div class="detalhe-alto">
      <div><h2 ${nome.hasAttribute('data-sem-traducao') ? 'data-sem-traducao' : ''}>${nome.innerHTML}</h2>${apoio ? `<p class="dica">${apoio.innerHTML}</p>` : ''}</div>
      <button type="button" class="fechar-x" data-lateral="fechar" aria-label="Fechar">${X}</button>
    </div>`;
  d.before(botao);
  caixa.append(d);
  lado.append(caixa);
}

/** Leva o que está aberto em `escopo` para o painel. */
export function aplicarLateral(main, escopo, config) {
  tela = config;
  const lado = painelLateral(main);
  const solto = lado.parentElement === main;
  const rolador = solto ? lado : lado.parentElement;
  const rolagem = solto ? lado.scrollTop : Number(rolador.dataset.rolagem || 0);
  if (!tela.ativo()) { atual = null; return esvaziar(lado); }
  // As colunas são redesenhadas do zero: o que estava no painel continua aberto.
  const meu = atual && $(`details[data-chave="${atual}"]`, escopo);
  if (meu) meu.open = true;
  const abertos = $$(tela.seletor, escopo).filter((d) => d.open);
  // Um só por vez: quem acabou de ser aberto ganha do que já estava no painel.
  let d = abertos.find((x) => x.dataset.chave !== atual) || abertos[0];
  // Depois de "Remover", a mesma posição já é de outro item: fecha.
  if (d && removendo && d.dataset.chave === atual && contar(escopo, atual) < removendo) { descartar(d); d = null; }
  removendo = null;
  if (!d) {
    atual = null;
    sairDoHistorico();
    return esvaziar(lado);
  }
  for (const outro of abertos) if (outro !== d && outro.open) descartar(outro);
  const mesmo = atual === d.dataset.chave;
  atual = d.dataset.chave;
  lado.innerHTML = '';
  levarDetalhe(lado, d);
  lado.hidden = false;
  if (!noHistorico()) history.pushState({ detalhe: true }, '');
  document.body.classList.add('com-lateral');
  rolador.scrollTop = mesmo ? rolagem : 0;
}

function fechar() {
  if (!atual) return;
  const chave = atual;
  const d = $(`#lateral details[data-chave="${chave}"]`);
  if (d) descartar(d);
  atual = null;
  sairDoHistorico();
  tela.redesenhar();
  $(`#painel details[data-chave="${chave}"] > summary`)?.focus({ preventScroll: true });
}

const aberto = () => atual && document.body.classList.contains('com-lateral');

document.addEventListener('click', (ev) => {
  if (ev.target.closest?.('[data-lateral="fechar"]')) return fechar();
  if (aberto() && ev.target.closest?.('[data-acao="remover"]')) removendo = contar($('#painel'), atual) + contar($('#lateral'), atual);
}, true);

document.addEventListener('toggle', (ev) => {
  const d = ev.target;
  if (!tela?.ativo() || !d.isConnected || !d.matches?.(tela.seletor)) return;
  if (d.open && d.closest('#painel')) {
    for (const x of $$('#lateral details[data-chave]').filter((y) => y.matches(tela.seletor))) descartar(x);
    atual = d.dataset.chave;
    // Item recém-adicionado: o foco já está no campo do nome e vai com ele; senão, começa pelo X.
    const campo = d.contains(document.activeElement) && document.activeElement.dataset.campo;
    tela.redesenhar();
    ((campo && $(`#lateral [data-campo="${campo}"]`)) || $('#lateral .fechar-x'))?.focus({ preventScroll: true });
  } else if (!d.open && d.dataset.chave === atual && d.closest('#lateral')) fechar();
}, true);

globalThis.addEventListener?.('popstate', () => {
  // Voltou de uma janela aberta por cima: a entrada do detalhe continua ali.
  if (saindo) {
    saindo = false;
    if (aberto() && !noHistorico()) history.pushState({ detalhe: true }, ''); // abriu outro nesse meio-tempo
    return;
  }
  if (!noHistorico() && aberto() && !$('dialog[open]')) fechar();
});

document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || ev.defaultPrevented || !aberto() || $('dialog[open]')) return;
  ev.preventDefault();
  fechar();
});
