// Peças pequenas do conteúdo próprio para as outras telas: a etiqueta "Próprio" e o botão de criar.
// Sem outros módulos do app aqui, para qualquer aba poder importar.
/** Etiqueta que diferencia o conteúdo próprio do que vem dos livros (texto fixo: 'Próprio' ou 'Própria'). */
export const seloProprio = (texto = 'Próprio') => `<span class="selo-proprio">${texto}</span>`;

/** Linha com o botão de criar, no fim das janelas de escolher da lista. `tipo`: tipo do item (ex.: 'Arma'). */
export const linhaCriar = (cat, texto, tipo = '') =>
  `<li class="pp-criar-aqui"><button type="button" class="link" data-acao="proprio-criar" data-cat="${cat}" ${tipo ? `data-tipo="${tipo}"` : ''}>${texto}</button></li>`;
