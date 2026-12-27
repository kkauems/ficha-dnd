// A ficha completa do personagem de um jogador, no arranjo da ficha de criatura.
// Fica guardada no cartão do Grupo (pj.stat) e, se o jogador ligou a ficha à campanha,
// é buscada de novo quando o mestre abre o personagem. Só leitura: nada volta para o jogador.
import { contaAtiva } from '../nuvem/conta.js';
import { normalizar } from '../armazenamento.js';
import { M, esc } from './estado.js';
import { salvarCamp } from './dados.js';
import { buscarFicha, contaDoCartao, guardarCopia, statDaFicha } from './fichas-grupo.js';
import { htmlCriatura } from './ficha-criatura.js';
import { falha } from '../nucleo/erros.js';

const ESPERA = 60000; // entre uma busca e outra da mesma ficha
const lidas = new Map(); // conta → {quando, msg}
let aoChegar = () => {};
export const quandoChegarFicha = (fn) => { aoChegar = fn; };

const conteudo = (s) => JSON.stringify(s && { ...s, id: '', em: 0 });

async function buscar(uid, conta) {
  const camp = M.camp;
  const lida = { quando: Date.now(), msg: 'Buscando a ficha…' };
  lidas.set(conta, lida);
  try {
    const r = await buscarFicha(camp.pjs.find((p) => p.uid === uid));
    lida.msg = r ? '' : 'A ficha deste jogador ainda não chegou.';
    const pj = M.camp === camp && camp.pjs.find((p) => p.uid === uid);
    if (r && pj) {
      guardarCopia(uid, r);
      const stat = statDaFicha(normalizar(JSON.parse(r.dados)));
      if (conteudo(stat) !== conteudo(pj.stat)) {
        pj.stat = stat;
        salvarCamp();
      }
    }
  } catch (e) {
    lida.msg = falha('buscar a ficha', e);
  }
  if (M.camp === camp) aoChegar();
}

/** Por que não há ficha, quando não há. */
function falta(conta, lida) {
  if (!conta) return 'Falta a ficha completa: aqui só há os números do cartão. Ela chega quando o jogador liga a ficha à campanha (aba Grupo, Convite dos jogadores), ou use "Copiar de uma ficha" ou o link de "Compartilhar ficha".';
  if (!contaAtiva()) return 'Entre com a sua conta Google para buscar a ficha deste jogador.';
  return lida?.msg || 'Buscando a ficha…';
}

export function htmlFichaJogador(pj) {
  const conta = contaDoCartao(pj);
  const lida = lidas.get(conta);
  if (conta && contaAtiva() && !(Date.now() - lida?.quando < ESPERA)) queueMicrotask(() => {
    if (!(Date.now() - lidas.get(conta)?.quando < ESPERA)) buscar(pj.uid, conta);
  });
  if (!pj.stat) return `<p class="dica">${esc(falta(conta, lida))}</p>`;
  return `${htmlCriatura(pj.stat, { semNumeros: true, abrirMagia: true, linha: pj.stat.tendencia })}
    ${conta && lida?.msg ? `<p class="dica">${esc(lida.msg)}</p>` : ''}`;
}
