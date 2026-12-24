// Tabelas do mestre: armadilhas, encontros aleatórios (Guia de Xanathar) e itens mágicos (Xanathar e Tasha);
// os outros cartões do Caldeirão de Tasha ficam em referencia-tasha.js. As pílulas do topo mostram um cartão só.
// Tudo é consulta e sorteio; o que interessa pode ir para o Mundo (gancho) ou para o resumo da sessão.

import { alternarCartao } from '../ui/cartoes.js';
import { toast } from '../interface.js';
import { filtrarFontes, livroLigado } from '../nucleo/fontes.js';
import { esc, M, acao, editor, desenhos } from './estado.js';
import { nivelMedio } from './encontros.js';
import { irPara } from './desenho.js';
import { anotar } from './diario.js';
import { guardarNoMundo } from './mundo.js';
import { CARTOES_TASHA, escolherTasha } from './referencia-tasha.js';
import { CARTOES_ASTRAL, escolherNave } from './referencia-astral.js';
import { CARTOES_RICHTEN, escolherDominio } from './referencia-richten.js';
import {
  ARMADILHAS, AMBIENTES, ITENS_MAGICOS, RARIDADES, detalheItem, armadilhaPorId, ambientePorId, danoArmadilha, sortearEncontro,
  GRAVIDADES, CD_ARMADILHA, ATAQUE_ARMADILHA, FAIXAS_NIVEL, faixaDoNivel,
} from '../dados/referencia-mestre.js';
import { comDado } from '../dados-rolagem/manual.js';

const est = { armadilha: '', ambiente: AMBIENTES[0]?.id || '', nivel: 0, sorteio: null, buscaItem: '', raridade: '', so: '' };
const ITENS_VISIVEIS = 40; // a lista inteira passa de cem; busca e raridade mostram o resto
const nivelUsado = () => est.nivel || nivelMedio() || 1;
const nomeGravidade = (id) => GRAVIDADES.find(([g]) => g === id)?.[1] || id;

function cartaoArmadilhas() {
  const lista = filtrarFontes(ARMADILHAS, []);
  const a = armadilhaPorId(est.armadilha) || null;
  const f = faixaDoNivel(nivelUsado());
  return `
    <section class="cartao">
      <h2>Armadilhas <small>Guia de Xanathar</small></h2>
      <label class="campo"><span>Armadilha</span><select data-m-ref="armadilha"><option value="">Escolha uma</option>${lista.map((x) => `<option value="${x.id}" ${x.id === est.armadilha ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
      ${a ? `
      <div class="m-reg">
        <p><b>Gatilho:</b> ${esc(a.gatilho)}</p>
        <p>${esc(a.efeito)}</p>
        <p class="dica">Detectar CD ${a.cdDetectar} · Desarmar CD ${a.cdDesarmar} · Salvaguarda ${esc(a.salva)} · ${nomeGravidade(a.gravidade)}</p>
        <p class="m-dif"><b>Dano sugerido:</b> ${danoArmadilha(a, nivelUsado())} (nível ${nivelUsado()})</p>
        <div class="botoes">
          <button type="button" class="botao" data-m="ref-guardar-armadilha">Guardar no Mundo</button>
          <button type="button" class="botao" data-m="ref-anotar-armadilha">Anotar na sessão</button>
        </div>
      </div>` : '<p class="dica">Escolha uma para ver gatilho, efeito, CDs e dano.</p>'}
      <details class="m-espaco"><summary>Tabela de dano e CD por nível</summary>
        <p class="dica dica-rolar">Deslize a tabela para o lado para ver todas as colunas.</p>
        <table class="tabela-ref"><thead><tr><th>Nível</th>${GRAVIDADES.map(([, n]) => `<th>${n}</th>`).join('')}<th>CD</th><th>Ataque</th></tr></thead>
        <tbody>${FAIXAS_NIVEL.map(([x, y], i) => `<tr ${i === f ? 'class="atual"' : ''}><td>${x}-${y}</td>${GRAVIDADES.map(([, , d]) => `<td>${d[i]}</td>`).join('')}<td>${CD_ARMADILHA[i]}</td><td>${ATAQUE_ARMADILHA[i]}</td></tr>`).join('')}</tbody></table>
      </details>
    </section>`;
}

function cartaoEncontros() {
  const amb = ambientePorId(est.ambiente);
  const r = est.sorteio;
  return `
    <section class="cartao">
      <h2>Encontros aleatórios <small>Guia de Xanathar</small></h2>
      <div class="grade-2">
        <label class="campo"><span>Ambiente</span><select data-m-ref="ambiente">${AMBIENTES.map((x) => `<option value="${x.id}" ${x.id === est.ambiente ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
        <label class="campo"><span>Nível do grupo</span><input type="number" inputmode="numeric" min="1" max="20" data-m-ref="nivel" value="${est.nivel || ''}" placeholder="${nivelMedio() || 1}"></label>
      </div>
      <button type="button" class="botao largo destaque m-espaco" data-m="ref-sortear">🎲 Sortear encontro</button>
      ${r ? `<div class="m-reg"><p class="m-dif"><b>${esc(amb?.nome || '')} · níveis ${esc(r.faixa)} · ${r.indice}:</b> ${esc(r.texto)}</p>
        <div class="botoes"><button type="button" class="botao" data-m="ref-guardar-encontro">Guardar no Mundo</button><button type="button" class="botao" data-m="ref-anotar-encontro">Anotar na sessão</button></div></div>` : ''}
      <p class="dica">As entradas são ideias curtas; escolha os monstros e a dificuldade em Preparação.</p>
    </section>`;
}

const itensDaRaridade = () => filtrarFontes(ITENS_MAGICOS, []).filter((i) => !est.raridade || i.raridade === est.raridade);

function listaItens() {
  const termo = est.buscaItem.trim().toLowerCase();
  const itens = itensDaRaridade().filter((i) => !termo || `${i.nome} ${i.en} ${i.quem || ''} ${i.resumo}`.toLowerCase().includes(termo));
  const resto = itens.length - ITENS_VISIVEIS;
  return (itens.slice(0, ITENS_VISIVEIS).map((i) => `<li><b>${esc(i.nome)}</b> <small>${esc(detalheItem(i))}</small><br><small>${esc(i.resumo)}</small></li>`).join('') || '<li class="vazio">Nada encontrado.</li>')
    + (resto > 0 ? `<li class="vazio">Mais ${resto}: busque pelo nome ou escolha a raridade.</li>` : '');
}

function cartaoItens() {
  return `
    <section class="cartao">
      <h2>Itens mágicos <small>${filtrarFontes(ITENS_MAGICOS, []).length}</small></h2>
      <div class="grade-2">
        <label class="campo"><span>Buscar</span><input type="search" data-m-ref="busca-item" value="${esc(est.buscaItem)}" placeholder="Nome, classe ou efeito" autocomplete="off"></label>
        <label class="campo"><span>Raridade</span><select data-m-ref="raridade"><option value="">Todas</option>${RARIDADES.map((r) => `<option ${r === est.raridade ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      </div>
      <ul id="m-ref-itens" class="m-lista m-espaco">${listaItens()}</ul>
      <button type="button" class="botao m-espaco" data-m="ref-sortear-item">🎲 Item aleatório</button>
      <p class="dica">Os jogadores podem acrescentar estes itens no inventário (Itens › Item mágico da lista).</p>
    </section>`;
}

const CARTOES = [['armadilhas', 'Armadilhas', cartaoArmadilhas], ['encontros', 'Encontros', cartaoEncontros], ['itens', 'Itens mágicos', cartaoItens], ...CARTOES_TASHA, ...CARTOES_ASTRAL, ...CARTOES_RICHTEN];
desenhos.referencia = () => {
  const cartoes = CARTOES.filter(([, , , fonte]) => livroLigado(fonte));
  if (!cartoes.some(([id]) => id === est.so)) est.so = '';
  return `
    <section class="cartao">
      <p class="dica">${est.so ? 'Toque de novo para ver todas as tabelas.' : 'Toque numa tabela para ver só ela.'}</p>
      <div class="tags">${cartoes.map(([id, nome]) => `<button type="button" class="tag todas" data-m="ref-so" data-id="${id}" aria-pressed="${est.so === id}">${nome}</button>`).join('')}</div>
    </section>
    ${cartoes.filter(([id]) => !est.so || id === est.so).map(([, , desenho]) => desenho()).join('')}`;
};
acao('ref-so', (alvo) => { est.so = est.so === alvo.dataset.id ? '' : alvo.dataset.id; M.ctx.render(); });

/** Para a busca do mestre: abre a armadilha ou filtra o item na aba Tabelas. */
export function abrirArmadilha(id) { est.armadilha = id; mostrarTabelas('armadilhas'); }
export function abrirItemMagico(nome) { est.buscaItem = nome; est.raridade = ''; mostrarTabelas('itens'); }
export function abrirTasha(cartao, campo, id) { escolherTasha(campo, id); mostrarTabelas(cartao); }
export function abrirDominio(id) { escolherDominio(id); mostrarTabelas('dominios'); }
export function abrirNave(id) { escolherNave(id); mostrarTabelas('naves'); }
function mostrarTabelas(cartao) {
  est.so = cartao;
  if (M.aba === 'referencia') M.ctx.render(); else irPara('referencia');
  // Quem veio da busca quer ler: o cartão escolhido abre, mesmo que estivesse fechado.
  for (const sec of document.querySelectorAll('#painel section.recolhido')) alternarCartao(sec, true);
  setTimeout(() => window.scrollTo(0, 0), 80); // a janela da busca, ao fechar, devolve a página para onde estava
}

acao('ref-guardar-armadilha', () => {
  const a = armadilhaPorId(est.armadilha);
  if (a) guardarNoMundo(a.nome, `${a.gatilho} ${a.efeito} Detectar CD ${a.cdDetectar}, desarmar CD ${a.cdDesarmar}, dano ${danoArmadilha(a, nivelUsado())}.`, 'armadilha');
});
acao('ref-anotar-armadilha', () => {
  const a = armadilhaPorId(est.armadilha);
  if (a) toast(`Anotado em ${anotar(`Armadilha: ${a.nome} (detectar CD ${a.cdDetectar}, desarmar CD ${a.cdDesarmar}).`)}`, 'sucesso');
});
acao('ref-sortear', () => {
  const amb = ambientePorId(est.ambiente);
  if (!amb) return;
  const nivel = nivelUsado();
  let n = 0;
  sortearEncontro(amb, nivel, (total) => { n = total; return 1; }); // só para saber o tamanho da tabela
  comDado('Encontro aleatório', `1d${n}`, (v) => {
    est.sorteio = sortearEncontro(amb, nivel, () => v);
    M.ctx.render();
  });
});
acao('ref-guardar-encontro', () => {
  if (est.sorteio) guardarNoMundo(`Encontro: ${ambientePorId(est.ambiente).nome}`, est.sorteio.texto, 'encontro');
});
acao('ref-anotar-encontro', () => {
  if (est.sorteio) toast(`Anotado em ${anotar(`Encontro aleatório (${ambientePorId(est.ambiente).nome}): ${est.sorteio.texto}.`)}`, 'sucesso');
});
acao('ref-sortear-item', () => {
  const lista = itensDaRaridade();
  if (!lista.length) return;
  est.buscaItem = lista[Math.floor(Math.random() * lista.length)].nome;
  M.ctx.render();
});

editor((el, ev) => {
  const k = el.dataset?.mRef;
  if (!k) return false;
  if (k === 'busca-item') {
    if (ev.type === 'change') return true; // ao sair do campo: redesenhar aqui perderia o toque num resultado
    est.buscaItem = el.value;
    const ul = document.querySelector('#m-ref-itens');
    if (ul) ul.innerHTML = listaItens();
    return true;
  }
  if (ev.type !== 'change') return true;
  if (k === 'armadilha') est.armadilha = el.value;
  else if (k === 'ambiente') { est.ambiente = el.value; est.sorteio = null; }
  else if (k === 'raridade') est.raridade = el.value;
  else if (k === 'nivel') est.nivel = Math.max(0, Math.min(20, Math.round(Number(el.value)) || 0));
  M.ctx.render();
  return true;
});
