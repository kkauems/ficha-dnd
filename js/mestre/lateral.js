// O painel lateral (js/ui/lateral.js) nas abas do mestre fora a Mesa: personagem, anotação e sessão.
import { aplicarLateral } from '../ui/lateral.js';
import { M } from './estado.js';

const config = {
  seletor: 'section.m-reg > details[data-chave], section.m-sessao > details[data-chave]',
  cartaoInteiro: true,
  ativo: () => M.larga && M.aba !== 'combate',
  aoFechar: (chave) => M.abertas.delete(chave.split(':')[1]),
  redesenhar: () => M.ctx.render(),
};

export const lateralMestre = (main, escopo, redesenho) => aplicarLateral(main, escopo, config, redesenho);
