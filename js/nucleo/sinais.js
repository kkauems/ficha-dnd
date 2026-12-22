// Estados em palavras. A cor nunca é a única pista: o leitor de tela sempre lê o sinal, e quem liga
// "Cores e sinais para daltônicos" (Ajustes, cartão Acessibilidade) também o vê na tela (css/acessibilidade.css).
import { esc } from './utilidades.js';

/** Etiqueta de estado: invisível no visual comum, lida pelo leitor de tela, visível com os sinais ligados. */
export const sinal = (texto, classe = '') => (texto ? `<span class="sinal ${classe}">${esc(texto)}</span>` : '');

/** '' | 'baixo' (até a metade) | 'critico' (até um quarto) | 'caido' (0 PV). */
export function nivelPV(pv, max) {
  const n = Number(pv) || 0;
  const m = Number(max) || 0;
  if (n <= 0) return m > 0 ? 'caido' : '';
  if (!m) return '';
  return n / m <= 0.25 ? 'critico' : n / m <= 0.5 ? 'baixo' : '';
}

// "Caído" é a condição e "Ferido" é o que a sessão ao vivo mostra aos jogadores; aqui as palavras são outras.
const PALAVRAS = { baixo: 'PV baixo', critico: 'PV crítico', caido: 'Sem PV' };
export const palavraPV = (pv, max) => PALAVRAS[nivelPV(pv, max)] || '';
export const sinalPV = (pv, max) => sinal(palavraPV(pv, max), `sinal-${nivelPV(pv, max)}`);
