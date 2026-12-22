// Dados de verdade: a pessoa rola na mesa e digita o que saiu; o app soma o resto.
// Vale para a janela de rolagem (rolagem.js) e, por `comDado`, para quem só precisa de um número.
import { esc } from '../nucleo/utilidades.js';
import { prefDados } from './preferencias.js';
import { rolarExpressao } from './sorteio.js';

export const modoManual = () => Boolean(prefDados().manual);

let abrirJanela = null; // rolagem.js se registra aqui, para os módulos de regras não importarem a janela
export const registrarJanela = (fn) => { abrirJanela = fn; };

/** Entrega a `usar` o total de `expr` ("1d8", "1d4+4"): sorteado aqui ou digitado na janela de rolagem. */
export function comDado(titulo, expr, usar) {
  if (modoManual() && abrirJanela && /d\d/i.test(expr)) return abrirJanela({ tipo: 'pedir', titulo, expr, aoResultado: usar });
  return usar(rolarExpressao(expr).total);
}

/**
 * Dados digitados, na ordem em que a rolagem os pede. `campos` anota o que há para digitar;
 * enquanto não houver `valores`, cada dado vale o mínimo (a conta é descartada).
 */
export function dadosDigitados(valores) {
  const campos = [];
  const pegar = (rotulo, min, max) => {
    campos.push({ rotulo, min, max });
    return valores?.[campos.length - 1] ?? min;
  };
  return {
    campos,
    d20: (rotulo) => pegar(rotulo, 1, 20),
    grupo: (depois) => (qtd, faces) => pegar(`${qtd > 1 ? `Soma de ${qtd}d${faces}` : `O que saiu no d${faces}`}${depois}`, qtd, qtd * faces),
  };
}

export const htmlCampos = (campos) => `${campos.map((c) => `
  <label class="campo"><span>${esc(c.rotulo)}</span><input type="number" inputmode="numeric" min="${c.min}" max="${c.max}" autocomplete="off"></label>`).join('')}
  <button type="button" class="botao destaque largo" data-acao="rl-confirmar">Ver resultado</button>`;

/** Confere o que foi digitado: { valores } ou { erro: índice do primeiro campo fora do intervalo }. */
export function lerCampos(campos, textos) {
  const valores = [];
  for (const [k, c] of campos.entries()) {
    const n = Number(String(textos[k] ?? '').trim() || NaN);
    if (!Number.isInteger(n) || n < c.min || n > c.max) return { erro: k };
    valores.push(n);
  }
  return { valores };
}
