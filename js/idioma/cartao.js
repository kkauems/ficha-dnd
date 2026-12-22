// Cartão de Ajustes para escolher o idioma. Trocar recarrega a página.
import { idiomaAtual, guardarIdioma } from './preferencia.js';
import { registrar } from '../nucleo/acoes.js';
import { salvarAgora } from '../nucleo/estado.js';

export function cartaoIdioma() {
  const atual = idiomaAtual();
  return `
    <section class="cartao" data-sem-traducao>
      <h2>Idioma · Language</h2>
      <div class="tags">
        ${[['pt', 'Português'], ['en', 'English']].map(([id, nome]) =>
          `<button class="tag todas" data-acao="idioma" data-idioma="${id}" aria-pressed="${atual === id}">${nome}</button>`).join('')}
      </div>
    </section>`;
}

registrar('idioma', (bt) => {
  if (bt.dataset.idioma === idiomaAtual()) return;
  salvarAgora();
  guardarIdioma(bt.dataset.idioma);
  const url = new URL(location.href);
  url.searchParams.delete('lang');
  location.replace(url);
});
