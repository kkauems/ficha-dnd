// Talentos (Livro do Jogador, raciais do Guia de Xanathar e do Caldeirão de Tasha) na aba Características: lista, janela de escolher e escolha do bônus (atributo, perícia).
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { LIVROS, filtrarFontes, livroLigado } from '../nucleo/fontes.js';
import { registrarLista, abrirEscolha, itemEscolha } from '../nucleo/janela-escolha.js';
import { ATRIBUTOS, PERICIAS } from '../regras.js';
import { toast } from '../interface.js';
import { usosHab } from './habilidades-usos.js';
import {
  TALENTOS, talentoPorId, bloqueioTalento, adicionarTalento, definirAtrTalento, definirPericiaTalento, removerTalento,
} from '../nucleo/talentos.js';
import { get } from '../nucleo/calculos.js';

const nomeAtr = (id) => (ATRIBUTOS.find((a) => a.id === id)?.sigla || id).toUpperCase();
const nomePericia = (id) => PERICIAS.find((p) => p.id === id)?.nome || id;

function opcoes(acao, uid, ids, atual, nome) {
  return `
    <div class="tags talento-opcoes" role="group" aria-label="${esc(nome)}">
      ${ids.map((id) => `<button type="button" class="botao ${atual === id ? 'destaque' : ''}" data-acao="${acao}" data-uid="${uid}" data-id="${id}" aria-pressed="${atual === id}">${atual === id ? '✓ ' : ''}${esc(acao === 'talento-atr' ? `+1 ${nomeAtr(id)}` : nomePericia(id))}</button>`).join('')}
    </div>`;
}

/** "Livro do Jogador, Guia de Xanathar e Caldeirão de Tasha": os livros ligados que têm talentos. */
const livrosDosTalentos = () => new Intl.ListFormat('pt-BR').format(
  ['Livro do Jogador', ...LIVROS.map((l) => l.fonte).filter((f) => livroLigado(f) && TALENTOS.some((t) => t.fonte === f))]);
const chaveDoTalento = (id) => `talento|${id}`;

/** Cartão "Talentos" da aba Características. */
export function cartaoTalentos() {
  const itens = ficha.talentos.map((x, i) => {
    const t = talentoPorId(x.id);
    if (!t) return '';
    return `
      <li class="magia hab">
        <div class="magia-topo">
          <b>${esc(t.nome)}</b>
          <button class="icone perigo" data-acao="talento-remover" data-uid="${x.uid}" aria-label="Remover ${esc(t.nome)}">✕</button>
        </div>
        <div class="tags"><span class="selo-hab">${esc(t.fonte || 'Livro do Jogador')}</span><span class="selo-hab">${esc(t.req)}</span></div>
        <p class="hab-resumo nota">${esc(t.resumo)}</p>
        ${t.atr ? opcoes('talento-atr', x.uid, t.atr, x.atr, 'Atributo aumentado') : ''}
        ${t.pericias ? opcoes('talento-pericia', x.uid, t.pericias, x.pericia, 'Perícia') : ''}
        ${usosHab(chaveDoTalento(t.id), t.nome, '', 'Talento', '')}
        <textarea data-campo="talentos.${i}.nota" rows="2" placeholder="Anotações (escolhas, dados do livro...)">${esc(x.nota)}</textarea>
      </li>`;
  }).join('');
  return `
    <section class="cartao">
      <h2>Talentos <small>${esc(livrosDosTalentos())}</small></h2>
      <ul class="lista-magias">${itens || '<li class="vazio">Nenhum talento. O bônus de atributo é somado ao escolher o atributo.</li>'}</ul>
      <button class="botao largo" data-acao="abrir-talentos">+ Escolher talento</button>
    </section>`;
}

registrarLista('talento', (confere) => {
  const meus = ficha.talentos.map((x) => x.id);
  return filtrarFontes(TALENTOS, meus).filter((t) => confere(t.nome, t.en, t.req, t.resumo)).map((t) => itemEscolha(
    'es-talento', t.id, t.nome, `${t.req}. ${t.resumo}`, { feito: meus.includes(t.id), bloqueio: bloqueioTalento(t, ficha) })).join('');
});

/** CON que muda pelo talento muda os PV de todos os níveis. */
function comPVDaCon(mudar) {
  const antes = get('mod', 'con');
  mudar();
  const dif = (get('mod', 'con') - antes) * get('nivelTotal');
  if (!dif) return;
  ficha.pv.max = Math.max(1, (Number(ficha.pv.max) || 0) + dif);
  ficha.pv.atual = Math.max(0, Math.min(ficha.pv.max, (Number(ficha.pv.atual) || 0) + Math.max(0, dif)));
  salvarAgora(ficha);
  desenhar();
  toast(`PV máximo ${dif > 0 ? '+' : '−'}${Math.abs(dif)} pela Constituição`, 'info');
}

registrar('abrir-talentos', () => abrirEscolha('talento', {
  titulo: 'Talento', sub: `${livrosDosTalentos()}. Pré-requisito de raça bloqueia; os outros pré-requisitos ficam por sua conta.`,
}));
registrar('es-talento', (alvo) => {
  const x = adicionarTalento(ficha, alvo.dataset.id);
  if (!x) return;
  salvarAgora(ficha);
  desenhar();
  document.querySelector('#escolha')?.close();
  toast(`${talentoPorId(x.id).nome} adicionado`, 'sucesso');
});
registrar('talento-atr', (alvo) => {
  const x = ficha.talentos.find((y) => y.uid === alvo.dataset.uid);
  comPVDaCon(() => { if (definirAtrTalento(ficha, alvo.dataset.uid, x?.atr === alvo.dataset.id ? '' : alvo.dataset.id)) { salvarAgora(ficha); desenhar(); } });
});
registrar('talento-pericia', (alvo) => {
  const x = ficha.talentos.find((y) => y.uid === alvo.dataset.uid);
  if (definirPericiaTalento(ficha, alvo.dataset.uid, x?.pericia === alvo.dataset.id ? '' : alvo.dataset.id)) { salvarAgora(ficha); desenhar(); }
});
registrar('talento-remover', (alvo) => {
  const x = ficha.talentos.find((y) => y.uid === alvo.dataset.uid);
  comPVDaCon(() => removerTalento(ficha, alvo.dataset.uid));
  if (x) ficha.recursos = ficha.recursos.filter((r) => r.hab !== chaveDoTalento(x.id)); // os usos saem junto
  salvarAgora(ficha);
  desenhar();
});
