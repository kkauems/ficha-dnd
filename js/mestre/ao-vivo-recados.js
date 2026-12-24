// Recados secretos que os jogadores mandam na sessão ao vivo: o mestre lê e marca como lido, e quem mandou fica sabendo.
import { toast } from '../interface.js';
import { LIMITE_RECADOS } from '../sessao/recados.js';
import { esc, M, acao, redesenhar } from './estado.js';
import { avisar } from './ao-vivo-pedidos.js';

const GUARDADOS = 60;
let sessao = null; // { sess (a de ao-vivo.js: recados = [{ conta, quem, lido, id, t, em }]), guardar() }

export function abrirRecados(nova) { sessao = nova; }
export function esquecerRecados() { sessao = null; }

const recados = () => sessao?.sess.recados || [];
const daCampanha = () => Boolean(sessao) && M.camp?.id === sessao.sess.camp;

/** Chegaram os recados de uma pessoa. O aviso não leva o texto: a tela do mestre pode estar à vista da mesa. */
export function receberRecados(conta, quem, lista) {
  if (!sessao) return;
  const novos = [...lista].reverse().filter((r) => !recados().some((x) => x.id === r.id && x.conta === conta));
  if (!novos.length) return;
  // O limite é por jogador, maior que o que cabe no documento dele: um recado esquecido não volta como novo.
  let sobra = recados().filter((x) => x.conta === conta).length + novos.length - LIMITE_RECADOS * 2;
  sessao.sess.recados = [...recados().filter((x) => x.conta !== conta || sobra-- <= 0), ...novos.map((r) => ({ ...r, conta, quem, lido: false }))].slice(-GUARDADOS);
  sessao.guardar();
  if (daCampanha()) toast(`Recado secreto de ${quem}`, 'aviso', { duracao: 9000, essencial: true });
}

const item = (r) => `<li class="mv-acao"><p><b data-sem-traducao>${esc(r.quem)}</b></p><p class="mv-recado" data-sem-traducao>${esc(r.t)}</p>${r.lido ? '' : `
      <div class="botoes"><button type="button" class="botao" data-m="vivo-recado" data-id="${esc(r.id)}">Marcar como lido</button></div>`}</li>`;

export function cartaoRecados() {
  if (!daCampanha() || !recados().length) return '';
  const novos = recados().filter((r) => !r.lido);
  const lidos = recados().filter((r) => r.lido).reverse();
  return `
    <section class="cartao mv-recados">
      <h2>Recados secretos ${novos.length ? `<small>${novos.length}</small>` : ''}</h2>
      ${novos.length ? `<ul>${novos.map(item).join('')}</ul>` : ''}
      ${lidos.length ? `<details data-chave="recados-lidos"><summary>Já lidos (${lidos.length})</summary><ul>${lidos.map(item).join('')}</ul></details>` : ''}
    </section>`;
}

acao('vivo-recado', (alvo) => {
  const r = recados().find((x) => x.id === alvo.dataset.id && !x.lido);
  if (!r) return;
  r.lido = true;
  sessao.guardar();
  avisar(r.conta);
  redesenhar();
});
