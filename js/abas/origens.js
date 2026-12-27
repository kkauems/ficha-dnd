// Cartão "Origem do personagem" da aba História: tabelas de sorteio (Guia de Xanathar) com anotação própria.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { filtrarFontes, mostrarCartao } from '../nucleo/fontes.js';
import { ORIGENS, tabelaPorId, sortearOrigem, sortearTodas, removerOrigem } from '../nucleo/origens.js';
import { ic } from '../icones.js';
import { texto } from '../nucleo/campos.js';
import { linha, leitura, fimDetalhe, linkExcluir } from '../nucleo/linha.js';
import { excluirComDesfazer } from '../ui/desfazer.js';
import { comDado, modoManual } from '../dados-rolagem/manual.js';

export function cartaoOrigens() {
  const tabelas = filtrarFontes(ORIGENS, ficha.historia.origem.map((x) => x.tabela));
  if (!mostrarCartao('Guia de Xanathar', ficha.historia.origem.length)) return '';
  const linhas = tabelas.map((t) => {
    const i = ficha.historia.origem.findIndex((x) => x.tabela === t.id);
    const x = ficha.historia.origem[i];
    return linha({
      chave: `origem-${t.id}`, nome: esc(t.nome), apoio: x ? esc(x.texto) : 'Sem resultado ainda',
      acoes: `<button type="button" class="botao pequeno" data-acao="origem-sortear" data-id="${t.id}" aria-label="${x ? 'Sortear de novo' : 'Sortear'}: ${esc(t.nome)}">${x ? 'Refazer' : 'Sortear'}</button>`,
      corpo: x ? `
        ${leitura(x.texto)}
        ${texto(`historia.origem.${i}.nota`, 'Detalhes que você inventou a partir disso', 2)}
        ${fimDetalhe('', linkExcluir(`data-acao="origem-remover" data-uid="${x.uid}"`, 'Excluir resultado'))}` : '<p class="dica">Sorteie para ter um ponto de partida e anote aqui os detalhes.</p>',
    });
  }).join('');
  return `
    <section class="cartao">
      <h2>Origem do personagem <small>Guia de Xanathar</small></h2>
      <p class="dica">Sorteie ou escolha pontos da vida do seu personagem antes da aventura. Edite as anotações como quiser.</p>
      ${modoManual() ? '' : `<div class="botoes">
        <button type="button" class="botao" data-acao="origem-sortear-tudo">${ic('dado')} Sortear o que falta</button>
        <button type="button" class="botao" data-acao="origem-refazer-tudo">Refazer tudo</button>
      </div>`}
      <ul class="lista">${linhas}</ul>
    </section>`;
}

const gravar = () => { salvarAgora(ficha); desenhar(); };
registrar('origem-sortear', (alvo) => {
  const t = tabelaPorId(alvo.dataset.id);
  if (t) comDado(t.nome, `1d${t.entradas.length}`, (v) => { sortearOrigem(ficha, t.id, () => v); gravar(); });
});
registrar('origem-sortear-tudo', () => { sortearTodas(ficha); gravar(); });
registrar('origem-refazer-tudo', () => { sortearTodas(ficha, true); gravar(); });
registrar('origem-remover', (alvo) => {
  const { uid } = alvo.dataset;
  excluirComDesfazer(alvo, 'Resultado excluído', () => removerOrigem(ficha, uid));
});
