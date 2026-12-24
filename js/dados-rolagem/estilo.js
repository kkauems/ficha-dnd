// Cor e estilo dos dados de cada pessoa: opções, atributos do dado desenhado e a escolha em Ajustes.
import { esc } from '../nucleo/utilidades.js';
import { prefDados } from './preferencias.js';

// Cores próprias, iguais no tema claro e no escuro. Vazio = acompanha a cor de destaque.
export const CORES_DADOS = [
  ['#efe8d8', 'Marfim'], ['#22262e', 'Ônix'], ['#e3b54a', 'Ouro'], ['#c4314b', 'Rubi'], ['#23875a', 'Esmeralda'],
  ['#3563c4', 'Safira'], ['#7a4bd0', 'Ametista'], ['#c96f35', 'Cobre'], ['#7fd6e0', 'Gelo'], ['#e86fa8', 'Quartzo rosa'],
];
export const ESTILOS_DADOS = [['classico', 'Clássico'], ['liso', 'Liso'], ['metal', 'Metal'], ['marmore', 'Mármore'], ['gema', 'Gema']];

/** O que foi escolhido, conferido: um valor estranho no aparelho volta ao padrão. */
export function escolhaDados() {
  const p = prefDados();
  return {
    cor: /^#[0-9a-f]{6}$/i.test(p.cor) ? p.cor.toLowerCase() : '',
    estilo: ESTILOS_DADOS.some(([id]) => id === p.estilo) ? p.estilo : 'classico',
  };
}

/** Número claro ou escuro em cima da cor, o que tiver mais contraste (WCAG). */
export function textoSobre(hex) {
  const canal = (i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const luz = 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
  return luz > 0.2 ? '#16120a' : '#ffffff';
}

/** Atributos do elemento que desenha um dado (ver css/rolagem-mesa.css). */
export function atributosDado({ cor, estilo } = escolhaDados()) {
  return `data-dado="${estilo}"${cor ? ` style="--dado-cor:${cor};--dado-texto:${textoSobre(cor)}"` : ''}`;
}

/** Amostra, cores e estilos, para o cartão Aparência. */
export function htmlEscolhaDados() {
  const { cor, estilo } = escolhaDados();
  const livre = cor && !CORES_DADOS.some(([hex]) => hex === cor);
  return `
      <div class="dado-escolha">
        <span class="dado-amostra d20" ${atributosDado()} aria-hidden="true"><span>20</span></span>
        <span class="dado-amostra dano" ${atributosDado()} aria-hidden="true"><span>6</span></span>
      </div>
      <p class="dica">Cor dos dados</p>
      <div class="cores">
        <button type="button" class="tag todas" data-acao="dado-cor" data-cor="" aria-pressed="${!cor}">Igual ao destaque</button>
        ${CORES_DADOS.map(([hex, nome]) => `<button type="button" class="cor" style="--c:${hex}" data-acao="dado-cor" data-cor="${hex}" aria-pressed="${cor === hex}" aria-label="${nome}" title="${nome}"></button>`).join('')}
        <label class="cor cor-livre ${livre ? 'escolhida' : ''}" title="Outra cor" style="--c:${livre ? esc(cor) : 'transparent'}">
          <input type="color" id="dado-cor-livre" value="${livre ? esc(cor) : '#e0b84f'}" aria-label="Escolher outra cor para os dados">
          <span aria-hidden="true">+</span>
        </label>
      </div>
      <p class="dica abaixo">Estilo dos dados</p>
      <div class="tags">
        ${ESTILOS_DADOS.map(([id, nome]) => `<button type="button" class="tag todas" data-acao="dado-estilo" data-estilo="${id}" aria-pressed="${estilo === id}">${nome}</button>`).join('')}
      </div>`;
}
