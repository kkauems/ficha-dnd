// Regras de referência do guia rápido (data/regras-resumo.json): ações, cobertura, luz, carga, viagem e perigos.
import { carregarDados } from './dados/carregar.js';

export const REGRAS_RESUMO = await carregarDados('regras-resumo');

/** Corpo HTML de uma seção: lista de termo e texto. */
export const corpoRegra = (r) => `<dl class="guia-glossario">${r.itens.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join('')}</dl>`;
