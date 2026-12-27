// Talentos (Livro do Jogador, raciais do Guia de Xanathar e do Caldeirão de Tasha) na aba Características: lista, janela de escolher e escolha do bônus (atributo, perícia).
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { LIVROS, filtrarFontes, livroLigado } from '../nucleo/fontes.js';
import { registrarLista, abrirEscolha, itemEscolha } from '../nucleo/janela-escolha.js';
import { ATRIBUTOS, PERICIAS } from '../regras.js';
import { toast } from '../interface.js';
import { texto } from '../nucleo/campos.js';
import { segmentado } from '../nucleo/botoes.js';
import { linha, juntar, leitura, fimDetalhe, linkExcluir, adicionar, vazio, botaoVazio } from '../nucleo/linha.js';
import { excluirComDesfazer } from '../ui/desfazer.js';
import { usosHab, usoNaLinha } from './habilidades-usos.js';
import {
  TALENTOS, talentoPorId, bloqueioTalento, adicionarTalento, definirAtrTalento, definirPericiaTalento, removerTalento,
} from '../nucleo/talentos.js';
import { get } from '../nucleo/calculos.js';

const nomeAtr = (id) => (ATRIBUTOS.find((a) => a.id === id)?.sigla || id).toUpperCase();
const nomePericia = (id) => PERICIAS.find((p) => p.id === id)?.nome || id;

/** Até quatro opções, o trilho; mais do que isso, etiquetas que quebram a linha. */
function opcoes(acao, uid, ids, atual, nome) {
  const itens = ids.map((id) => [`data-acao="${acao}" data-uid="${uid}" data-id="${id}"`, esc(acao === 'talento-atr' ? `+1 ${nomeAtr(id)}` : nomePericia(id)), atual === id]);
  return `<div class="campo"><span>${nome}</span>${ids.length <= 4 ? segmentado(nome, itens)
    : `<div class="tags seletor" role="group" aria-label="${esc(nome)}">${itens.map(([at, texto, sim]) => `<button type="button" class="tag todas" ${at} aria-pressed="${sim}">${texto}</button>`).join('')}</div>`}</div>`;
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
    const uso = usoNaLinha(chaveDoTalento(t.id), t.nome, '');
    const falta = (t.atr && !x.atr && 'escolha o atributo') || (t.pericias && !x.pericia && 'escolha a perícia');
    return linha({
      chave: `talento-${x.uid}`, nome: esc(t.nome), acoes: uso.acao,
      apoio: juntar(falta ? `<span class="aviso-lista">${falta}</span>` : '', x.atr ? `+1 ${nomeAtr(x.atr)}` : '', x.pericia ? esc(nomePericia(x.pericia)) : '', uso.apoio, esc(t.resumo)),
      corpo: `
        <p class="selos"><span class="selo">${esc(t.fonte || 'Livro do Jogador')}</span><span class="selo">${esc(t.req)}</span></p>
        ${leitura(t.resumo)}
        ${usosHab(chaveDoTalento(t.id), t.nome, '', 'Talento', '')}
        ${t.atr ? opcoes('talento-atr', x.uid, t.atr, x.atr, 'Atributo aumentado') : ''}
        ${t.pericias ? opcoes('talento-pericia', x.uid, t.pericias, x.pericia, 'Perícia') : ''}
        ${texto(`talentos.${i}.nota`, 'Anotações (escolhas, dados do livro...)', 2)}
        ${fimDetalhe('', linkExcluir(`data-acao="talento-remover" data-uid="${x.uid}"`, 'Excluir talento'))}`,
    });
  }).join('');
  return `
    <section class="cartao">
      <h2>Talentos <small>${ficha.talentos.length || ''}</small>${adicionar('data-acao="abrir-talentos"', 'talento')}</h2>
      ${itens ? `<ul class="lista">${itens}</ul>` : vazio(`Nenhum talento. Os da lista vêm de: ${esc(livrosDosTalentos())}.`, botaoVazio('data-acao="abrir-talentos"', 'Escolher talento'))}
    </section>`;
}

registrarLista('talento', (confere) => {
  const meus = ficha.talentos.map((x) => x.id);
  return filtrarFontes(TALENTOS, meus).filter((t) => confere(t.nome, t.en, t.req, t.resumo)).map((t) => itemEscolha(
    'es-talento', t.id, t.nome, `${t.req}. ${t.resumo}`, { feito: meus.includes(t.id), bloqueio: bloqueioTalento(t, ficha) })).join('');
});

/** CON que muda pelo talento muda os PV de todos os níveis. */
function comPVDaCon(mudar, avisar = true) {
  const antes = get('mod', 'con');
  mudar();
  const dif = (get('mod', 'con') - antes) * get('nivelTotal');
  if (!dif) return;
  ficha.pv.max = Math.max(1, (Number(ficha.pv.max) || 0) + dif);
  ficha.pv.atual = Math.max(0, Math.min(ficha.pv.max, (Number(ficha.pv.atual) || 0) + Math.max(0, dif)));
  if (!avisar) return;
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
  if (!x) return;
  excluirComDesfazer(alvo, `${talentoPorId(x.id)?.nome || 'Talento'} excluído`, () => {
    comPVDaCon(() => removerTalento(ficha, x.uid), false);
    ficha.recursos = ficha.recursos.filter((r) => r.hab !== chaveDoTalento(x.id)); // os usos saem junto
  });
});
