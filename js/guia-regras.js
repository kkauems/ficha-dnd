// Regras de consulta do guia rápido: data/regras-resumo.json, mais as condições e a exaustão de regras.json.
import { carregarDados } from './dados/carregar.js';
import { CONDICOES, EXAUSTAO } from './regras.js';

const RESUMO = await carregarDados('regras-resumo');

const CONDICAO_E_EXAUSTAO = [
  { id: 'condicoes', titulo: 'Condições', itens: CONDICOES.map((c) => [c.nome, c.regra]) },
  { id: 'exaustao', titulo: 'Exaustão', itens: [
    ['Como soma', 'Os efeitos somam: cada nível traz o seu e os dos níveis abaixo. Um descanso longo, com comida e água, tira 1 nível.'],
    ...EXAUSTAO.slice(1).map((efeito, i) => [`Nível ${i + 1}`, efeito]),
  ] },
];

// Condições e exaustão entram logo depois de cobertura, junto do que se consulta no combate.
const corte = RESUMO.findIndex((r) => r.id === 'cobertura') + 1;
export const REGRAS_RESUMO = [...RESUMO.slice(0, corte), ...CONDICAO_E_EXAUSTAO, ...RESUMO.slice(corte)];

const texto = (d) => (Array.isArray(d) ? `<ul>${d.map((x) => `<li>${x}</li>`).join('')}</ul>` : d);

/** Corpo HTML de uma seção: lista de termo e texto (o texto pode ser uma lista de frases). */
export const corpoRegra = (r) => `<dl class="guia-glossario">${r.itens.map(([t, d]) => `<dt>${t}</dt><dd>${texto(d)}</dd>`).join('')}</dl>`;
