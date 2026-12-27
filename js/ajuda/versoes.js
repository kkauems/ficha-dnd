// Cartão "Histórico de versões" da aba Ajuda: o app desde o início, em grandes versões.
// Os textos estão em data/versoes.json. A versão atual não tem `itens`: mostra o que está em data/novidades.json.
import { carregarDados } from '../dados/carregar.js';
import { abaAtual, desenhar } from '../nucleo/estado.js';
import { esc } from '../nucleo/utilidades.js';
import { bloco, itens } from './secoes.js';

export const dataPorExtenso = (d, en) => new Date(`${d}T12:00`).toLocaleDateString(en ? 'en' : 'pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

/** As versões, recolhidas. Exportado para os testes. */
export function htmlVersoes(versoes, novidades, en) {
  const lingua = en ? 'en' : 'pt';
  return versoes.map((v) => {
    const lista = v.itens || novidades.filter((x) => x.id >= v.data).flatMap((x) => x.itens);
    return bloco(`${en ? 'Version' : 'Versão'} ${v.n}: ${v[lingua]}`,
      `<p class="dica">${esc(dataPorExtenso(v.data, en))}</p>${itens(lista.map((i) => i[lingua]))}`, `versao-${v.n}`);
  }).join('');
}

let dados = null;
function carregar() {
  Promise.all(['versoes', 'novidades'].map(carregarDados)).then((d) => {
    dados = d;
    if (abaAtual === 'ajuda') desenhar();
  }).catch(() => {}); // sem internet na primeira vez: tenta de novo ao voltar à aba
}

export function cartaoVersoes(en) {
  if (!dados) carregar();
  return `
    <section class="cartao">
      <h2>Histórico de versões</h2>
      <p class="dica">O que mudou no app desde o começo, da versão mais nova para a mais antiga.</p>
      <div data-sem-traducao>${dados ? htmlVersoes(...dados, en) : ''}</div>
    </section>`;
}
