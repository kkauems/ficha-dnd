// As rolagens feitas neste aparelho durante uma sessão, do jogador ou do mestre: guarda as últimas e manda
// para a nuvem quando o dado para de girar na tela. Trocar "Quem vê" só muda a rolagem de documento.
import { LIMITE_ACOES } from './acoes.js';
import { LIMITE_RECADOS } from './recados.js';
import { novaRolagem, textoDas } from './rolagens.js';

const ESPERA = 700; // a animação do dado leva 650 ms: ninguém vê o resultado antes de quem rolou

export function criarMinhas(chave) {
  let sessao = null; // { sala, enviar({ mesa, segredos }) }: só vem o que mudou
  let lista = [];
  let respostas = []; // aos pedidos do mestre: { id, f, v, n, k }
  let acoes = []; // com alvo (só o jogador usa): vão no documento que só o mestre lê
  let recados = []; // secretos para o mestre (só o jogador usa)
  let enviado = {};
  let confirmado = {}; // o que o servidor já recebeu: sem internet, a gravação espera, e o app pode fechar antes
  let timer = null;

  const textos = () => ({ mesa: textoDas(lista, false), segredos: textoDas(lista, true, respostas, acoes, recados) });
  async function enviar() {
    clearTimeout(timer);
    timer = null;
    if (!sessao) return;
    const agora = textos();
    const mudou = Object.fromEntries(Object.entries(agora).filter(([k, v]) => v !== enviado[k]));
    if (!Object.keys(mudou).length) return;
    enviado = agora;
    const daqui = sessao;
    try {
      await daqui.enviar(mudou);
      if (sessao !== daqui) return;
      confirmado = { ...confirmado, ...mudou };
      guardar();
    } catch { enviado = {}; } // vai junto com a próxima
  }
  const guardar = () => localStorage.setItem(chave, JSON.stringify({ sala: sessao.sala, lista, respostas, acoes, recados, confirmado }));
  function mudar(nova) {
    lista = nova.slice(0, 30);
    guardar();
    clearTimeout(timer);
    timer = setTimeout(enviar, ESPERA);
  }
  globalThis.document?.addEventListener('visibilitychange', () => { if (timer && document.visibilityState === 'hidden') enviar(); });

  return {
    lista: () => lista,
    respondeu: (id) => respostas.some((r) => r.id === id),
    abrir(nova) {
      sessao = nova;
      let g = null;
      try { g = JSON.parse(localStorage.getItem(chave)); } catch { /* recomeça vazia */ }
      const daqui = g?.sala === nova.sala;
      lista = daqui && Array.isArray(g.lista) ? g.lista : [];
      respostas = daqui && Array.isArray(g.respostas) ? g.respostas : [];
      acoes = daqui && Array.isArray(g.acoes) ? g.acoes : [];
      recados = daqui && Array.isArray(g.recados) ? g.recados : [];
      confirmado = (daqui && g.confirmado) || textos();
      enviado = { ...confirmado };
      enviar(); // o que ficou sem chegar ao servidor da outra vez
    },
    fechar() {
      clearTimeout(timer);
      timer = null;
      sessao = null;
      lista = [];
      respostas = [];
      acoes = [];
      recados = [];
      confirmado = {};
      localStorage.removeItem(chave);
    },
    nova: (r, secreta) => mudar([{ ...novaRolagem(r), s: secreta }, ...lista]),
    /** Responde a um pedido do mestre: f 'sim' ou 'nao', v o resultado. Rolar de novo troca o resultado e conta mais uma. */
    responder(id, f, { v = '', n = 0 } = {}) {
      const k = (respostas.find((r) => r.id === id)?.k || 0) + 1;
      respostas = [{ id, f, v: String(v), n, k }, ...respostas.filter((r) => r.id !== id)].slice(0, 40);
      mudar(lista);
    },
    acoes: () => acoes,
    chegou: (id) => Boolean(confirmado.segredos?.includes(id)),
    agir(a) {
      acoes = [a, ...acoes].slice(0, LIMITE_ACOES);
      mudar(lista);
    },
    recados: () => recados,
    recado(r) {
      recados = [r, ...recados].slice(0, LIMITE_RECADOS);
      mudar(lista);
    },
    /** A última rolagem passa a ser secreta, ou deixa de ser. */
    trocarUltima: (secreta) => { if (lista.length) mudar([{ ...lista[0], s: secreta }, ...lista.slice(1)]); },
  };
}
