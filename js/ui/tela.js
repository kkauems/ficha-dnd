// Desenho da tela: escolhe a aba, mantém a barra de sub-abas, atualiza os números calculados e o topo.
import { textoOriginal } from '../idioma/original.js';
import * as Mestre from '../mestre.js';
import { guiaHTML } from '../guia.js';
import { cartaoNoSeuTurno } from '../abas/sessao-opcoes.js';
import { toast } from '../interface.js';
import { ficha, abaAtual, quandoTrocarFicha } from '../nucleo/estado.js';
import { magiaPorId } from '../nucleo/catalogo.js';
import { $, $$ } from '../nucleo/utilidades.js';
import { AUTO, personalizado, get, formatar, rotulo } from '../nucleo/calculos.js';
import { ajustarAlturas } from '../nucleo/campos.js';
import { sincronizarEfeitos } from '../combate/efeitos-ativos.js';
import { abaFicha } from '../abas/ficha.js';
import { abaPericias } from '../abas/pericias.js';
import { abaCaracteristicas } from '../abas/caracteristicas.js';
import { abaHistoria } from '../abas/historia.js';
import { abaCombate } from '../abas/combate.js';
import { abaMesa } from '../abas/mesa.js';
import { vivoTopo, vivoFim } from '../abas/mesa-sessao.js';
import { botaoAtacar } from '../abas/sessao-atacar.js';
import { abaCompanheiros } from '../abas/companheiros.js';
import { abaMagias } from '../abas/magias.js';
import { abaItens } from '../abas/itens.js';
import { abaAjustes } from '../abas/ajustes.js';
import { abaSessao, atualizarFaixa } from '../abas/sessao.js';
import { abaDiario } from '../abas/diario.js';
import { abaAjuda } from '../abas/ajuda.js';
import { subsDe, grupoDaAba } from './ordem.js';
import { prepararCartoes, ordenarCartoes } from './cartoes.js';
import { botaoOrganizar } from './organizar.js';
import { atualizarTopo } from './topo.js';
import { desenharLados, tirarRepetidos, emColunas, lateralFicha } from './computador.js';
import { lembrarFoco, prepararAbas } from './foco.js';

export const ABAS = {
  ficha: abaFicha, pericias: abaPericias, caracteristicas: abaCaracteristicas, historia: abaHistoria, combate: abaCombate, mesa: () => abaMesa({ topo: vivoTopo(), fim: vivoFim(), doAtaque: botaoAtacar }), companheiros: abaCompanheiros, magias: abaMagias, itens: abaItens, ajustes: abaAjustes, diario: abaDiario, sessao: abaSessao, guia: () => guiaHTML(cartaoNoSeuTurno()), ajuda: abaAjuda,
};

let estavaAcimaDaCarga = null;
quandoTrocarFicha(() => { estavaAcimaDaCarga = null; });

/** Atualiza só os números calculados, sem redesenhar os campos (mantém o foco). */
export function atualizarCalculos() {
  for (const el of $$('[data-calc]')) {
    const [tipo, arg] = el.dataset.calc.split(':');
    if (!AUTO[tipo]) continue;
    el.textContent = formatar(tipo, get(tipo, arg));
    el.classList.toggle('personalizado', personalizado(tipo, arg));
    // Número solto (fora de um botão ou rótulo): também abre o editor pelo teclado.
    if (!el.closest('button, a, label, summary')) {
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.setAttribute('aria-label', `${rotulo(tipo, arg)}: ${el.textContent}${personalizado(tipo, arg) ? ', personalizado' : ''}. Trocar o valor`);
    }
  }
  // Mesmo número só para ver (as colunas do computador): o clique rola em vez de abrir o editor.
  for (const el of $$('[data-mostra]')) {
    const [tipo, arg] = el.dataset.mostra.split(':');
    el.textContent = formatar(tipo, get(tipo, arg));
  }
  const pesoEl = $('[data-calc="peso"]');
  const acima = get('peso') > get('carga');
  if (pesoEl) pesoEl.classList.toggle('alerta', acima);
  if (acima && !estavaAcimaDaCarga && pesoEl) toast('Peso acima da capacidade de carga', 'aviso');
  estavaAcimaDaCarga = acima;
  atualizarTopo();
}

// Estado só da tela (não vai para o backup). Listas em modo de organizar: nucleo/campos.js.
// Descrições longas que a pessoa abriu ("ver mais"), para continuarem abertas ao redesenhar.
const descAbertas = new Set();

function subAbas() {
  const abas = subsDe(grupoDaAba(abaAtual));
  if (abas.length < 2) return '';
  return `
    <div class="sub-abas-fixas">
      <div class="sub-abas" role="tablist">
        <span class="sub-ind" aria-hidden="true"></span>
        ${abas.map(([id, nome]) => `<button role="tab" data-aba="${id}" aria-selected="${id === abaAtual}">${nome}</button>`).join('')}
      </div>
    </div>`;
}

/**
 * A barra de sub-abas fica na tela entre as trocas: só é refeita quando muda o grupo.
 * Dentro do grupo, só a marcação desliza até a aba escolhida.
 */
function atualizarSubAbas(barra) {
  const grupo = grupoDaAba(abaAtual);
  const nova = barra.dataset.grupo !== grupo;
  if (nova) {
    barra.innerHTML = subAbas();
    barra.dataset.grupo = grupo;
  }
  for (const b of $$('[role="tab"]', barra)) b.setAttribute('aria-selected', String(b.dataset.aba === abaAtual));
  prepararAbas(barra);
  moverIndicador(barra, !nova);
}
function moverIndicador(barra, animar) {
  const ind = $('.sub-ind', barra);
  const ativa = $('[aria-selected="true"]', barra);
  if (!ind || !ativa) return;
  if (!ativa.offsetWidth) { requestAnimationFrame(() => moverIndicador(barra, false)); return; }
  ind.classList.toggle('sem-anim', !animar);
  ind.style.width = `${ativa.offsetWidth}px`;
  ind.style.transform = `translateX(${ativa.offsetLeft}px)`;
  ind.classList.add('pronto');
  // Em tela estreita a barra rola de lado: mantém a aba escolhida à vista.
  const sa = ativa.parentElement;
  if (sa.scrollWidth > sa.clientWidth) {
    const alvo = Math.max(0, Math.min(ativa.offsetLeft - (sa.clientWidth - ativa.offsetWidth) / 2, sa.scrollWidth - sa.clientWidth));
    sa.scrollTo({ left: alvo, behavior: animar ? 'smooth' : 'auto' });
  }
}
window.addEventListener('resize', () => { const barra = $('#barra-sub'); if (barra) moverIndicador(barra, false); });

/** Magias salvas com o nome antigo passam a usar o nome da tradução oficial. */
function atualizarNomesMagias() {
  for (const m of ficha.magia.lista) {
    const s = magiaPorId.get(m.srd);
    if (s?.alt && m.nome === s.alt) m.nome = s.nome;
  }
}

/** Nome da página para o leitor de tela: título principal e, com sub-abas, o nome do painel. */
function nomearPagina(grupo) {
  const subs = subsDe(grupo);
  const nome = subs.find(([id]) => id === abaAtual)?.[1] || '';
  $('#titulo-pagina').textContent = `${nome}: ${ficha.nome || 'novo personagem'}`;
  const painel = $('#painel');
  painel.setAttribute('role', subs.length > 1 ? 'tabpanel' : 'region');
  painel.setAttribute('aria-label', nome);
}

export function render() {
  atualizarFaixa();
  window.FichaTema?.usar(Mestre.ativo() ? window.FichaTema.ler().corMestre : ficha.cor);
  if (Mestre.ativo()) return Mestre.render($('#conteudo'));
  const devolverFoco = lembrarFoco();
  atualizarNomesMagias();
  sincronizarEfeitos();
  const main = $('#conteudo');
  const rolagem = window.scrollY;
  const abertos = new Set($$('details[open][data-chave]', main).map((d) => d.dataset.chave));
  if (!$('#painel', main)) main.innerHTML = '<div id="barra-sub"></div><div id="painel" tabindex="-1"></div>';
  const grupo = grupoDaAba(abaAtual);
  desenharLados(grupo); // antes do resto: as colunas do computador mudam a largura do meio
  atualizarSubAbas($('#barra-sub', main));
  $('#painel', main).innerHTML = ABAS[abaAtual]();
  nomearPagina(grupo);
  for (const d of $$('details[data-chave]', main)) if (abertos.has(d.dataset.chave)) d.open = true;
  for (const b of $$('.aba')) b.setAttribute('aria-current', b.dataset.grupo === grupo ? 'page' : 'false');
  atualizarCalculos();
  prepararCartoes($('#painel', main));
  ordenarCartoes($('#painel', main));
  tirarRepetidos($('#painel', main));
  botaoOrganizar($('#painel', main), grupo);
  lateralFicha(main, $('#painel', main));
  emColunas($('#painel', main));
  ajustarAlturas($$('textarea', main));
  // Descrições longas (itens, ataques, recursos) mostram 3 linhas; um toque abre o resto.
  // Mede todas antes de pôr os botões, para a página ser recalculada uma vez só.
  const descricoes = $$('.desc-ataque', main).map((p) => {
    const aberta = descAbertas.has(textoOriginal(p));
    return { p, aberta, comBotao: aberta || p.scrollHeight > p.clientHeight + 2 };
  });
  for (const { p, aberta, comBotao } of descricoes) {
    if (aberta) p.classList.add('aberta');
    if (comBotao) p.insertAdjacentHTML('afterend', `<button type="button" class="link ver-mais" aria-expanded="${aberta}">${aberta ? 'ver menos' : 'ver mais'}</button>`);
  }
  devolverFoco();
  window.scrollTo(0, rolagem);
}

document.addEventListener('click', (ev) => {
  const bt = ev.target.closest('.ver-mais');
  const p = bt?.previousElementSibling;
  if (!p?.classList.contains('desc-ataque')) return;
  const abrir = !p.classList.contains('aberta');
  p.classList.toggle('aberta', abrir);
  bt.setAttribute('aria-expanded', String(abrir));
  bt.textContent = abrir ? 'ver menos' : 'ver mais';
  if (abrir) descAbertas.add(textoOriginal(p)); else descAbertas.delete(textoOriginal(p));
});
