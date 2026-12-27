// Cartões "Tempo livre" e "Treinamento" da aba Diário (Guia de Xanathar): atividades entre aventuras e progresso de treino.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { campo, texto } from '../nucleo/campos.js';
import { linha, juntar, leitura, fimDetalhe, linkExcluir, adicionar, vazio, botaoVazio } from '../nucleo/linha.js';
import { excluirComDesfazer } from '../ui/desfazer.js';
import { filtrarFontes, mostrarCartao } from '../nucleo/fontes.js';
import { registrarLista, abrirEscolha, itemEscolha } from '../nucleo/janela-escolha.js';
import { toast } from '../interface.js';
import {
  ATIVIDADES, atividadePorId, novaAtividade, custoAtividade, sortearComplicacao, novoTreino, avancarTreino, custoTreino,
} from '../nucleo/origens.js';
import { comDado } from '../dados-rolagem/manual.js';

const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function cartaoTempoLivre() {
  if (!mostrarCartao('Guia de Xanathar', ficha.diario.tempoLivre.length)) return '';
  const itens = ficha.diario.tempoLivre.map((x, i) => {
    const a = atividadePorId(x.atividade);
    if (!a) return '';
    return linha({
      chave: `tempo-${x.uid}`, nome: esc(a.nome), apoio: juntar(`${esc(String(x.dias))} d`, `${esc(String(custoAtividade(x)))} po`, x.complicacao ? 'com complicação' : ''),
      corpo: `
        ${leitura(a.resumo)}
        ${x.complicacao ? `<p><b>Complicação:</b> ${esc(x.complicacao)}</p>` : ''}
        <div class="grade-2">
          ${campo(`diario.tempoLivre.${i}.dias`, { rotulo: 'Dias', tipo: 'number', rerender: true })}
          ${campo(`diario.tempoLivre.${i}.custo`, { rotulo: 'Custo/dia (po)', tipo: 'number', rerender: true })}
          ${campo(`diario.tempoLivre.${i}.data`, { rotulo: 'Data', tipo: 'date', classe: 'largo' })}
        </div>
        ${texto(`diario.tempoLivre.${i}.resultado`, 'Resultado e anotações', 2)}
        ${fimDetalhe(`<button type="button" class="link" data-acao="tl-complicacao" data-i="${i}">Sortear complicação</button>`, linkExcluir(`data-acao="tl-remover" data-i="${i}"`, 'Excluir atividade'))}`,
    });
  }).join('');
  return `
    <section class="cartao">
      <h2>Tempo livre <small>${ficha.diario.tempoLivre.length || ''}</small>${adicionar('data-acao="abrir-tempo-livre"', 'atividade')}</h2>
      ${itens ? `<ul class="lista">${itens}</ul>` : vazio('Nenhuma atividade entre aventuras.', botaoVazio('data-acao="abrir-tempo-livre"', 'Adicionar atividade'))}
    </section>`;
}

export function cartaoTreinamento() {
  if (!mostrarCartao('Guia de Xanathar', ficha.diario.treinos.length)) return '';
  const passo = (i, dias, nome) => `<button type="button" class="botao" data-acao="treino-avancar" data-i="${i}" data-dias="${dias}">${nome}</button>`;
  const itens = ficha.diario.treinos.map((x, i) => linha({
    chave: `treino-${x.uid}`, classe: x.feito ? 'feita' : '', nome: esc(x.alvo.trim() || 'Treinamento sem nome'), digitado: Boolean(x.alvo.trim()),
    apoio: juntar(`${x.dias}/${x.meta} d${x.feito ? ' ✓' : ''}`, `${custoTreino(x)} po`),
    acoes: `<button type="button" class="botao pequeno" data-acao="treino-avancar" data-i="${i}" data-dias="1" aria-label="Mais um dia: ${esc(x.alvo.trim() || 'treinamento')}">+1 dia</button>`,
    corpo: `
      <progress max="${x.meta}" value="${x.dias}"></progress>
      <div class="botoes">${passo(i, -1, '−1 dia')}${passo(i, 1, '+1 dia')}${passo(i, 7, '+1 semana')}</div>
      <div class="grade-2">
        ${campo(`diario.treinos.${i}.alvo`, { rotulo: 'Idioma ou ferramenta', classe: 'largo', rerender: true })}
        ${campo(`diario.treinos.${i}.meta`, { rotulo: 'Dias necessários', tipo: 'number', rerender: true })}
        ${campo(`diario.treinos.${i}.custoDia`, { rotulo: 'Custo/dia (po)', tipo: 'number', rerender: true })}
      </div>
      ${fimDetalhe('', linkExcluir(`data-acao="treino-remover" data-i="${i}"`, 'Excluir treinamento'))}`,
  })).join('');
  return `
    <section class="cartao">
      <h2>Treinamento <small>${ficha.diario.treinos.length || ''}</small>${adicionar('data-acao="treino-novo"', 'treinamento')}</h2>
      <p class="dica">Aprender um idioma ou ferramenta com um instrutor: marque os dias dedicados. Prazo e custo são editáveis. Padrão: 250 dias a 1 po por dia (Livro do Jogador). Pelo Guia de Xanathar: 10 semanas de trabalho menos o mod. de Int (só se positivo), a 25 po por semana.</p>
      ${itens ? `<ul class="lista">${itens}</ul>` : vazio('Nenhum treinamento em andamento.', botaoVazio('data-acao="treino-novo"', 'Adicionar treinamento'))}
    </section>`;
}

const gravar = () => { salvarAgora(ficha); desenhar(); };
registrarLista('tempo-livre', (confere) => filtrarFontes(ATIVIDADES, []).filter((a) => confere(a.nome, a.en, a.resumo))
  .map((a) => itemEscolha('es-tempo-livre', a.id, a.nome, a.resumo)).join(''));
registrar('abrir-tempo-livre', () => abrirEscolha('tempo-livre', { titulo: 'Atividade', sub: 'O que o personagem faz entre aventuras.' }));
registrar('es-tempo-livre', (alvo) => {
  const x = novaAtividade(ficha, alvo.dataset.id, hoje());
  if (!x) return;
  gravar();
  document.querySelector('#escolha')?.close();
  toast(`Atividade registrada: ${atividadePorId(x.atividade).nome}`, 'sucesso');
});
registrar('tl-remover', (alvo) => {
  const i = Number(alvo.dataset.i);
  excluirComDesfazer(alvo, 'Atividade excluída', () => ficha.diario.tempoLivre.splice(i, 1));
});
registrar('tl-complicacao', (alvo) => {
  const x = ficha.diario.tempoLivre[Number(alvo.dataset.i)];
  const a = x && atividadePorId(x.atividade);
  if (a) comDado('Complicação', `1d${a.complicacoes.length}`, (v) => { sortearComplicacao(x, () => v); gravar(); });
});
registrar('treino-novo', () => {
  novoTreino(ficha);
  gravar();
  const campoNovo = $(`[data-campo="diario.treinos.${ficha.diario.treinos.length - 1}.alvo"]`);
  const linhaNova = campoNovo?.closest('details');
  if (linhaNova) linhaNova.open = true;
  campoNovo?.focus();
});
registrar('treino-remover', (alvo) => {
  const i = Number(alvo.dataset.i);
  excluirComDesfazer(alvo, 'Treinamento excluído', () => ficha.diario.treinos.splice(i, 1));
});
registrar('treino-avancar', (alvo) => {
  const x = ficha.diario.treinos[Number(alvo.dataset.i)];
  if (!x) return;
  const antes = x.feito;
  avancarTreino(x, Number(alvo.dataset.dias));
  gravar();
  if (x.feito && !antes) toast(`Treinamento concluído: ${x.alvo || 'sem nome'}`, 'sucesso');
});
