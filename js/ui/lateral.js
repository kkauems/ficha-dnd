// Painel lateral do computador, na ficha e no modo mestre: o que se abre num cartão aparece ao lado,
// um por vez, e o cartão fica como estava, marcado. No celular abre no próprio lugar.
import { $, $$, esc } from '../nucleo/utilidades.js';

let atual = null; // data-chave do que está no painel
let tela = null; // a configuração de quem desenhou por último (ficha ou mestre)
let removendo = null; // quantos havia na lista quando se tocou em "Remover"

const prefixo = (chave) => chave.split('-')[0];
const contar = (escopo, chave) => $$(tela.seletor, escopo).filter((d) => prefixo(d.dataset.chave) === prefixo(chave)).length;

function painelLateral(main) {
  let lado = $('#lateral', main);
  if (!lado) {
    lado = Object.assign(document.createElement('aside'), { id: 'lateral', hidden: true });
    lado.setAttribute('aria-label', 'Detalhes');
    main.append(lado);
  }
  return lado;
}

function esvaziar(lado) {
  lado.innerHTML = '';
  lado.hidden = true;
  document.body.classList.remove('com-lateral');
}

function descartar(d) {
  d.open = false;
  tela.aoFechar?.(d.dataset.chave);
}

/** Mestre: o cartão inteiro vai para o painel, e um igual, só com o título, fica no lugar. */
function levarCartao(lado, d) {
  const sec = d.closest('section');
  const cartao = document.createElement('section');
  cartao.className = 'cartao m-reg lateral-aqui';
  cartao.dataset.cartao = atual;
  cartao.innerHTML = `<button type="button" data-lateral="fechar" aria-expanded="true">${$(':scope > summary', d).innerHTML}</button>`;
  sec.before(cartao);
  lado.append(sec);
}

/** Ficha: só o que estava recolhido vai para o painel; no lugar fica um botão. */
function levarDetalhe(lado, d) {
  const resumo = $(':scope > summary', d);
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'lateral-aqui';
  botao.dataset.lateral = 'fechar';
  botao.setAttribute('aria-expanded', 'true');
  botao.innerHTML = resumo.innerHTML;
  const nome = $('input[data-campo$=".nome"]', d.closest('li') || d)?.value?.trim();
  const caixa = document.createElement('section');
  caixa.className = 'cartao';
  if (nome) caixa.innerHTML = `<h2 data-sem-traducao>${esc(nome)}</h2>`;
  d.classList.toggle('com-titulo', Boolean(nome));
  d.before(botao);
  caixa.append(d);
  lado.append(caixa);
}

/**
 * Leva o que está aberto em `escopo` para o painel. `redesenho`: a página inteira foi refeita
 * (numa lista filtrada, o que sumiu dela continua no painel).
 */
export function aplicarLateral(main, escopo, config, redesenho = true) {
  tela = config;
  const lado = painelLateral(main);
  const rolagem = lado.scrollTop;
  if (!tela.ativo()) { atual = null; return esvaziar(lado); }
  const abertos = $$(tela.seletor, escopo).filter((d) => d.open);
  // Um só por vez: quem acabou de ser aberto ganha do que já estava no painel.
  let d = abertos.find((x) => x.dataset.chave !== atual) || abertos[0];
  // Depois de "Remover", a mesma posição já é de outro item: fecha.
  if (d && removendo && d.dataset.chave === atual && contar(escopo, atual) < removendo) { descartar(d); d = null; }
  removendo = null;
  if (!d) {
    if (redesenho) { atual = null; esvaziar(lado); }
    return;
  }
  for (const outro of abertos) if (outro !== d && outro.open) descartar(outro);
  const mesmo = atual === d.dataset.chave;
  atual = d.dataset.chave;
  lado.innerHTML = '<button type="button" class="icone lateral-x" data-lateral="fechar" aria-label="Fechar">✕</button>';
  if (tela.cartaoInteiro) levarCartao(lado, d); else levarDetalhe(lado, d);
  lado.hidden = false;
  document.body.classList.add('com-lateral');
  lado.scrollTop = mesmo ? rolagem : 0;
}

function fechar() {
  if (!atual) return;
  const chave = atual;
  const d = $(`#lateral details[data-chave="${chave}"]`);
  if (d) descartar(d);
  atual = null;
  tela.redesenhar();
  $(`#painel details[data-chave="${chave}"] > summary`)?.focus({ preventScroll: true });
}

const aberto = () => atual && document.body.classList.contains('com-lateral');

document.addEventListener('click', (ev) => {
  if (ev.target.closest?.('[data-lateral="fechar"]')) return fechar();
  if (aberto() && ev.target.closest?.('[data-acao="remover"]')) removendo = contar($('#conteudo'), atual);
}, true);

document.addEventListener('toggle', (ev) => {
  const d = ev.target;
  if (!tela?.ativo() || !d.isConnected || !d.matches?.(tela.seletor)) return;
  if (d.open && d.closest('#painel')) {
    for (const x of $$('#lateral details[data-chave]').filter((y) => y.matches(tela.seletor))) descartar(x);
    atual = d.dataset.chave;
    tela.redesenhar();
    $('#lateral summary')?.focus({ preventScroll: true });
  } else if (!d.open && d.dataset.chave === atual && d.closest('#lateral')) fechar();
}, true);

document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || ev.defaultPrevented || !aberto() || $('dialog[open]')) return;
  ev.preventDefault();
  fechar();
});
