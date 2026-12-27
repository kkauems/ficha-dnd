// Aba Ajuda: links importantes, endereço da descrição das magias e créditos do SRD.
import { ficha } from '../nucleo/estado.js';
import { esc } from '../nucleo/utilidades.js';
import { campo, ordenavel } from '../nucleo/campos.js';
import { LINK_MAGIA_PADRAO, linkMagia } from '../magias/seletor.js';

const urlSegura = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '');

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
  const links = ficha.ajuda.links.map((l, i) => {
    const url = urlSegura(l.url);
    return `
      <li class="link-ajuda">
        <div class="link-campos">
          ${campo(`ajuda.links.${i}.titulo`, { placeholder: 'Nome do link', rerender: true })}
          ${campo(`ajuda.links.${i}.url`, { tipo: 'url', placeholder: 'https://...', rerender: true })}
        </div>
        <div class="link-acoes">
          ${url ? `<a class="botao" href="${esc(url)}" target="_blank" rel="noopener" aria-label="Abrir">↗</a>` : ''}
          <button class="icone perigo" data-acao="remover" data-lista="ajuda.links" data-i="${i}" aria-label="Remover link">✕</button>
        </div>
      </li>`;
  }).join('');

  return `
    <section class="cartao">
      <h2>Primeiros passos</h2>
      <p class="dica">Um tour curto pelo app, para quem está chegando.</p>
      <button type="button" class="botao largo" data-acao="tour">Fazer o tour</button>
      <button type="button" class="botao largo" data-acao="novidades">Ver o que mudou</button>
    </section>

    <section class="cartao">
      <h2>Links importantes</h2>
      ${ordenavel('ajuda.links', `<ul class="lista-links">${links || '<li class="vazio">Nenhum link ainda. Adicione regras, mapas, grupos da mesa…</li>'}</ul>`)}
      <button class="botao largo" data-acao="adicionar" data-lista="ajuda.links">+ Adicionar link</button>
    </section>

    <section class="cartao">
      <h2>Descrição das magias</h2>
      <p class="dica">Endereço aberto em “Ver descrição”. Use {nome} para o nome em português e {en} para o nome em inglês. Deixe vazio para usar uma busca no Google.</p>
      ${campo('ajuda.linkMagia', { tipo: 'url', placeholder: LINK_MAGIA_PADRAO })}
      <p class="dica abaixo">Teste: <a href="${esc(linkMagia('Bola de Fogo', 'Fireball'))}" target="_blank" rel="noopener">Bola de Fogo ↗</a></p>
    </section>

    ${cartaoCreditos()}`;
}
