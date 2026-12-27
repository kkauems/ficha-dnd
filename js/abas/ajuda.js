// Aba Ajuda: tour, atalho do Guia rápido, explicação de todas as páginas, créditos do SRD e histórico de versões.
import { blocosPaginas, bloco, itens } from '../ajuda/secoes.js';
import * as fichaPt from '../ajuda/ficha-pt.js';
import * as fichaEn from '../ajuda/ficha-en.js';
import { cartaoVersoes } from '../ajuda/versoes.js';
import { idiomaAtual } from '../idioma/preferencia.js';

export function cartaoCreditos() {
  return `
    <section class="cartao">
      <h2>Créditos</h2>
      <p class="dica">Esta ficha usa material do System Reference Document 5.1 (“SRD 5.1”) da Wizards of the Coast LLC, disponível em
        <a href="https://dnd.wizards.com/resources/systems-reference-document" target="_blank" rel="noopener">dnd.wizards.com</a>,
        sob a licença <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noopener">CC-BY-4.0</a>.
        Dados obtidos via 5e-bits/5e-database. Nomes traduzidos para o português por esta ficha; podem diferir da tradução oficial.</p>
    </section>`;
}

export function abaAjuda() {
  const en = idiomaAtual() === 'en';
  const textos = en ? fichaEn : fichaPt;
  return `
    <section class="cartao">
      <h2>Primeiros passos</h2>
      <p class="dica">Um tour curto pelo app, para quem está chegando.</p>
      <button type="button" class="botao largo" data-acao="tour">Fazer o tour</button>
    </section>

    <section class="cartao">
      <h2>Regras do jogo</h2>
      <p class="dica">O Guia rápido explica como jogar D&amp;D e traz as regras para consultar na mesa.</p>
      <button type="button" class="botao largo" data-acao="ajuda-guia">Abrir o Guia rápido</button>
    </section>

    <section class="cartao">
      <h2>Como usar cada página</h2>
      <p class="dica">O botão “?” mostra a explicação da página em que você está. Aqui estão todas.</p>
      ${bloco(en ? 'On every page' : 'Em todas as páginas', itens(textos.GERAL), 'ajuda-geral')}
      ${blocosPaginas(textos, 'ajuda', en)}
    </section>

    ${cartaoCreditos()}

    ${cartaoVersoes(en)}`;
}
