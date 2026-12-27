// Rolagens numa sessão ao vivo: cada uma vai para a mesa toda ou fica entre poucos, e quem rola escolhe nos
// botões "Quem vê". Quem leva até a nuvem é js/sessao/rolagens-jogador.js ou js/mestre/ao-vivo-rolagens.js.
import { registrar } from '../nucleo/acoes.js';
import { $ } from '../nucleo/utilidades.js';
import { segmentado } from '../nucleo/botoes.js';

/**
 * Um lado da sessão: { ativo(), segredo: quem vê a rolagem secreta ("Só o mestre"), secreta(): a escolha
 * que vale para a próxima, nova(rolagem), mudar(secreta, aDaTela): troca a escolha e, se pedido, a última rolagem }
 * A rolagem que responde a um pedido do mestre leva `pedido` (o id) e, se ele pediu em segredo, `secreta`.
 */
const lados = [];
export const registrarLado = (lado) => lados.push(lado);
const lado = () => lados.find((x) => x.ativo());

/** Os botões "Quem vê", ou '' fora de uma sessão. */
export function htmlQuemVe() {
  const x = lado();
  if (!x) return '';
  const opcao = (secreta, nome) => [`data-acao="quem-ve" data-v="${secreta ? 'segredo' : 'mesa'}"`, nome, x.secreta() === secreta];
  return `<span class="rl-quem-rotulo">Quem vê</span>${segmentado('Quem vê', [opcao(false, 'Mesa toda'), opcao(true, x.segredo)])}`;
}
export function desenharQuemVe() {
  const html = htmlQuemVe();
  for (const sel of ['#rl-quem', '#dd-quem', '#sv-quem']) {
    const el = $(sel);
    if (!el) continue;
    el.innerHTML = html;
    el.hidden = !html;
  }
}

/** O 20 ou o 1 natural da rolagem, ou 0. Com vários dados na mesma rolagem, o 20 vale mais. */
function naturalDe(r, linhas) {
  const n = r.tipo === 'd20' ? r.naturais
    : r.tipo === 'morte' ? [r.resultado]
      : r.tipo === 'livre' ? [...linhas.join(' ').matchAll(/(?:^|\s)1d20 \[(\d+)\]/g)].map((m) => Number(m[1])) : [];
  return n.includes(20) ? 20 : n.includes(1) ? 1 : 0;
}

const ouvintes = [];
/** fn(rolagem, totais, linhas) a cada rolagem da janela, com ou sem sessão. */
export const aoRolar = (fn) => ouvintes.push(fn);

/** Manda à sessão a rolagem que acabou de sair na janela. Fora de uma sessão, nada acontece. */
export function mandarRolagem(r, totais, linhas) {
  ouvintes.forEach((fn) => fn(r, totais, linhas));
  lado()?.nova({
    titulo: r.titulo, valor: totais.join(' · '), detalhe: linhas.join(' / '),
    modo: ['van', 'des', 'critico'].includes(r.modo) ? r.modo : '', natural: naturalDe(r, linhas),
    pedido: r.pedido || '', secreta: Boolean(r.segredo),
  });
  desenharQuemVe();
  if (r.segredo && lado()) $('#rl-quem').innerHTML = '<span class="rl-quem-rotulo">O mestre pediu em segredo: só ele vê o resultado.</span>';
}

registrar('quem-ve', (alvo) => {
  const foco = alvo.dataset.v;
  const caixa = alvo.closest('.rl-quem');
  // Com a rolagem ainda por digitar, a escolha é só para ela: não muda a anterior.
  lado()?.mudar(foco === 'segredo', Boolean(alvo.closest('#rolagem')) && !$('#rl-manual')?.innerHTML);
  desenharQuemVe();
  caixa?.querySelector(`[data-v="${foco}"]`)?.focus();
});
