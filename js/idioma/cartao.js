// Cartão de Ajustes para escolher o idioma. Trocar recarrega a página.
import { idiomaAtual, guardarIdioma } from './preferencia.js';
import { registrar } from '../nucleo/acoes.js';
import { segmentado } from '../nucleo/botoes.js';
import { salvarAgora } from '../nucleo/estado.js';

export function cartaoIdioma() {
  const atual = idiomaAtual();
  return `
    <section class="cartao" data-sem-traducao>
      <h2>Idioma · Language</h2>
      ${segmentado('Idioma · Language', [['pt', 'Português'], ['en', 'English']].map(([id, nome]) => [`data-acao="idioma" data-idioma="${id}"`, nome, atual === id]))}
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
