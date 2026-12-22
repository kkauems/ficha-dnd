// Cartões "Tempo livre" e "Treinamento" da aba Diário (Guia de Xanathar): atividades entre aventuras e progresso de treino.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { campo, texto } from '../nucleo/campos.js';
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
    return `
      <li class="diario-item">
       <div class="diario-corpo">
        <div class="magia-topo">
          <b>${esc(a.nome)}</b>
          <span class="nota">${esc(String(x.dias))} d · ${esc(String(custoAtividade(x)))} po</span>
          <button class="icone perigo" data-acao="tl-remover" data-i="${i}" aria-label="Remover ${esc(a.nome)}">✕</button>
        </div>
        <p class="nota">${esc(a.resumo)}</p>
        <div class="grade-2">
          ${campo(`diario.tempoLivre.${i}.dias`, { rotulo: 'Dias', tipo: 'number', rerender: true })}
          ${campo(`diario.tempoLivre.${i}.custo`, { rotulo: 'Custo/dia (po)', tipo: 'number', rerender: true })}
          ${campo(`diario.tempoLivre.${i}.data`, { rotulo: 'Data', tipo: 'date', classe: 'largo' })}
        </div>
        <div class="tags"><button class="botao" data-acao="tl-complicacao" data-i="${i}">🎲 Complicação</button></div>
        ${x.complicacao ? `<p class="hab-resumo">⚠ ${esc(x.complicacao)}</p>` : ''}
        ${texto(`diario.tempoLivre.${i}.resultado`, 'Resultado e anotações', 2)}
       </div>
      </li>`;
  }).join('');
  return `
    <section class="cartao">
      <h2>Tempo livre <small>Guia de Xanathar</small></h2>
      <ul class="diario-lista">${itens || '<li class="vazio">Nenhuma atividade entre aventuras.</li>'}</ul>
      <button class="botao largo" data-acao="abrir-tempo-livre">+ Atividade</button>
    </section>`;
}

export function cartaoTreinamento() {
  if (!mostrarCartao('Guia de Xanathar', ficha.diario.treinos.length)) return '';
  const itens = ficha.diario.treinos.map((x, i) => `
    <li class="diario-item${x.feito ? ' feita' : ''}">
     <div class="diario-corpo">
      <div class="magia-topo">
        <b>${esc(x.alvo.trim() || 'Treinamento')}</b>
        <span class="nota">${x.dias}/${x.meta} d${x.feito ? ' ✓' : ''} · ${custoTreino(x)} po</span>
        <button class="icone perigo" data-acao="treino-remover" data-i="${i}" aria-label="Remover treinamento">✕</button>
      </div>
      <progress max="${x.meta}" value="${x.dias}"></progress>
      <div class="grade-2">
        ${campo(`diario.treinos.${i}.alvo`, { rotulo: 'Idioma ou ferramenta', classe: 'largo', rerender: true })}
        ${campo(`diario.treinos.${i}.meta`, { rotulo: 'Dias necessários', tipo: 'number', rerender: true })}
        ${campo(`diario.treinos.${i}.custoDia`, { rotulo: 'Custo/dia (po)', tipo: 'number', rerender: true })}
      </div>
      <div class="tags">
        <button class="botao" data-acao="treino-avancar" data-i="${i}" data-dias="1">+1 dia</button>
        <button class="botao" data-acao="treino-avancar" data-i="${i}" data-dias="7">+1 semana</button>
        <button class="botao" data-acao="treino-avancar" data-i="${i}" data-dias="-1">−1 dia</button>
      </div>
     </div>
    </li>`).join('');
  return `
    <section class="cartao">
      <h2>Treinamento <small>Guia de Xanathar</small></h2>
      <p class="dica">Aprender um idioma ou ferramenta com um instrutor: marque os dias dedicados. Prazo e custo são editáveis. Padrão: 250 dias a 1 po por dia (Livro do Jogador). Pelo Guia de Xanathar: 10 semanas de trabalho menos o mod. de Int (só se positivo), a 25 po por semana.</p>
      <ul class="diario-lista">${itens || '<li class="vazio">Nenhum treinamento em andamento.</li>'}</ul>
      <button class="botao largo" data-acao="treino-novo">+ Novo treinamento</button>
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
registrar('tl-remover', (alvo) => { ficha.diario.tempoLivre.splice(Number(alvo.dataset.i), 1); gravar(); });
registrar('tl-complicacao', (alvo) => {
  const x = ficha.diario.tempoLivre[Number(alvo.dataset.i)];
  const a = x && atividadePorId(x.atividade);
  if (a) comDado('Complicação', `1d${a.complicacoes.length}`, (v) => { sortearComplicacao(x, () => v); gravar(); });
});
registrar('treino-novo', () => { novoTreino(ficha); gravar(); });
registrar('treino-remover', (alvo) => { ficha.diario.treinos.splice(Number(alvo.dataset.i), 1); gravar(); });
registrar('treino-avancar', (alvo) => {
  const x = ficha.diario.treinos[Number(alvo.dataset.i)];
  if (!x) return;
  const antes = x.feito;
  avancarTreino(x, Number(alvo.dataset.dias));
  gravar();
  if (x.feito && !antes) toast(`Treinamento concluído: ${x.alvo || 'sem nome'}`, 'sucesso');
});
