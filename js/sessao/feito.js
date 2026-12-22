// "Última ação": o que acabou de acontecer na mesa, igual para o mestre e os jogadores. Cada entrada é
// { q (quem agiu, ou ''), o (o quê), a (em quem), r (o resultado), em }. Só contas e desenho do cartão.
import { esc } from '../nucleo/utilidades.js';

export const GUARDADAS_FEITO = 20;
const ANTERIORES = 8;
const txt = (v, n) => String(v ?? '').slice(0, n);

export const lerFeito = (lista) => (Array.isArray(lista) ? lista : [])
  .filter((x) => x && typeof x === 'object' && x.r)
  .slice(-GUARDADAS_FEITO)
  .map((x) => ({ q: txt(x.q, 60), o: txt(x.o, 80), a: txt(x.a, 160), r: txt(x.r, 120), em: Number(x.em) || 0 }));

function linha(x) {
  const quem = [
    x.q && `<b data-sem-traducao>${esc(x.q)}</b>`,
    x.o && `<span>${esc(x.o)}</span>`,
    x.a && `<b data-sem-traducao>${esc(x.a)}</b>`,
  ].filter(Boolean).join(' · ');
  return `<p>${quem}</p><p class="ua-r">${esc(x.r)}</p>`;
}

/** `botao` são os atributos do botão que mostra as anteriores (data-acao do jogador ou data-m do mestre). */
export function htmlFeito(lista, todas, botao) {
  if (!lista.length) return '';
  const [ultima, ...antes] = [...lista].reverse();
  return `
    <section class="cartao ua">
      <h2>Última ação</h2>
      <div class="ua-agora">${linha(ultima)}</div>
      ${todas && antes.length ? `<ol class="ua-antes">${antes.slice(0, ANTERIORES).map((x) => `<li>${linha(x)}</li>`).join('')}</ol>` : ''}
      ${antes.length ? `<button type="button" class="link" ${botao} aria-expanded="${todas}">${todas ? 'Ver só a última' : 'Ver anteriores'}</button>` : ''}
    </section>`;
}
