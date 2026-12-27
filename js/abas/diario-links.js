// Cartão "Links importantes" do Diário. Os links ficam em ficha.ajuda.links (onde sempre foram salvos).
import { ficha } from '../nucleo/estado.js';
import { esc } from '../nucleo/utilidades.js';
import { campo, ordenavel } from '../nucleo/campos.js';
import { linha, fimDetalhe, excluirDaLista, adicionar, vazio, botaoVazio } from '../nucleo/linha.js';

const urlSegura = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '');

export function cartaoLinks() {
  const links = ficha.ajuda.links.map((l, i) => {
    const url = urlSegura(l.url);
    const nome = l.titulo.trim() || l.url.trim().replace(/^https?:\/\//i, '');
    return linha({
      chave: `link-${i}`, nome: esc(nome || 'Link sem nome'), digitado: Boolean(nome),
      apoio: l.titulo.trim() && l.url.trim() ? `<span data-sem-traducao>${esc(l.url.trim().replace(/^https?:\/\//i, ''))}</span>` : url ? '' : 'Falta o endereço',
      acoes: url ? `<a class="botao pequeno" href="${esc(url)}" target="_blank" rel="noopener" aria-label="Abrir ${esc(nome)}">Abrir</a>` : '',
      corpo: `
        ${campo(`ajuda.links.${i}.titulo`, { rotulo: 'Nome', placeholder: 'Mapa da campanha', rerender: true })}
        ${campo(`ajuda.links.${i}.url`, { rotulo: 'Endereço', tipo: 'url', placeholder: 'https://...', rerender: true })}
        ${fimDetalhe('', excluirDaLista('ajuda.links', i, 'Excluir link'))}`,
    });
  }).join('');
  const novo = 'data-acao="adicionar" data-lista="ajuda.links"';

  return `
    <section class="cartao">
      <h2>Links importantes <small>${ficha.ajuda.links.length || ''}</small>${adicionar(novo, 'link')}</h2>
      ${ordenavel('ajuda.links', links ? `<ul class="lista">${links}</ul>` : vazio('Regras, mapas e grupos da mesa ficam à mão aqui.', botaoVazio(novo, 'Adicionar link')))}
    </section>`;
}
