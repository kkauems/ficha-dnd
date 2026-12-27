// "+ Adicionar" de uma lista com mais de uma origem (da lista, dos livros, em branco, conteúdo próprio):
// cada aba registra as opções da sua lista e a janela (js/ui/adicionar.js) as mostra.
import { adicionar, botaoVazio } from './linha.js';

export const origens = new Map();

/** fn(alvo) devolve [título da janela, [[atributos do botão, nome, explicação], ...]]. */
export function registrarOrigens(lista, fn) {
  if (origens.has(lista)) throw new Error(`Origens registradas duas vezes: ${lista}`);
  origens.set(lista, fn);
}

const atributos = (lista, extra) => `data-acao="abrir-adicionar" data-origens="${lista}" ${extra}`;

/** "+ Adicionar" do título e o botão do cartão vazio: os dois abrem a mesma janela. */
export const adicionarDe = (lista, oque, extra = '') => adicionar(atributos(lista, extra), oque);
export const vazioDe = (lista, texto, extra = '') => botaoVazio(atributos(lista, extra), texto);
