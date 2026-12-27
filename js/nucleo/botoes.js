// Controles que se repetem no app (design system, "Componentes"). A tela chama a função e só posiciona a peça;
// o desenho mora em css/pecas.css. Quem precisar de um contador ou de uma escolha entre poucas opções usa daqui.
import { ic } from '../icones.js';
import { esc } from './utilidades.js';

const icone = (desenho, [atributos, rotulo, desligado]) =>
  `<button type="button" class="icone" ${atributos} aria-label="${esc(rotulo)}" ${desligado ? 'disabled' : ''}>${ic(desenho)}</button>`;

/**
 * Contador − valor +. `menos` e `mais` são [atributos do botão, rótulo em palavras, desligado?];
 * `valor` é o HTML do meio: um <b> ou um campo.
 */
export const contador = (menos, valor, mais) => `<div class="contador">${icone('menos', menos)}${valor}${icone('mais', mais)}</div>`;

/** Subir e descer um item da lista: [atributos, rótulo, desligado?] de cada seta. */
export const setasDeOrdem = (subir, descer) => icone('seta-cima', subir) + icone('seta-baixo', descer);

/** Aproximar e afastar o mapa. */
export const botoesDeZoom = (menos, mais) => icone('menos', menos) + icone('mais', mais);

const trilho = (papel, rotulo, botoes) => `<div class="segmentado" role="${papel}" ${rotulo ? `aria-label="${esc(rotulo)}"` : ''}>${botoes.join('')}</div>`;

/** Escolha de uma entre poucas opções (2 a 4). `opcoes`: [atributos do botão, nome, escolhida?]. */
export const segmentado = (rotulo, opcoes) => trilho('group', rotulo,
  opcoes.map(([atributos, nome, escolhida]) => `<button type="button" ${atributos} aria-pressed="${Boolean(escolhida)}">${nome}</button>`));

/** O mesmo trilho quando a escolha troca de página ou de parte: sub-abas. */
export const subAbas = (rotulo, opcoes) => trilho('tablist', rotulo,
  opcoes.map(([atributos, nome, aberta]) => `<button type="button" role="tab" ${atributos} aria-selected="${Boolean(aberta)}">${nome}</button>`));
