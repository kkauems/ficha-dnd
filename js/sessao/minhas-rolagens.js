// As rolagens feitas neste aparelho durante uma sessão, do jogador ou do mestre: guarda as últimas e manda
// para a nuvem quando o dado para de girar na tela. Trocar "Quem vê" só muda a rolagem de documento.
import { novaRolagem, textoDas } from './rolagens.js';

const ESPERA = 700; // a animação do dado leva 650 ms: ninguém vê o resultado antes de quem rolou

export function criarMinhas(chave) {
  let sessao = null; // { sala, enviar({ mesa, segredos }) }: só vem o que mudou
  let lista = [];
  let respostas = []; // aos pedidos do mestre: { id, f, v, n, k }
  let enviado = {};
  let timer = null;

  const textos = () => ({ mesa: textoDas(lista, false), segredos: textoDas(lista, true, respostas) });
  async function enviar() {
    clearTimeout(timer);
    timer = null;
    if (!sessao) return;
    const agora = textos();
    const mudou = Object.fromEntries(Object.entries(agora).filter(([k, v]) => v !== enviado[k]));
    if (!Object.keys(mudou).length) return;
    enviado = agora;
    try { await sessao.enviar(mudou); } catch { enviado = {}; } // vai junto com a próxima
  }
  function mudar(nova) {
    lista = nova.slice(0, 30);
    localStorage.setItem(chave, JSON.stringify({ sala: sessao.sala, lista, respostas }));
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
      enviado = textos();
    },
    fechar() {
      clearTimeout(timer);
      timer = null;
      sessao = null;
      lista = [];
      respostas = [];
      localStorage.removeItem(chave);
    },
    nova: (r, secreta) => mudar([{ ...novaRolagem(r), s: secreta }, ...lista]),
    /** Responde a um pedido do mestre: f 'sim' ou 'nao', v o resultado. Rolar de novo troca o resultado e conta mais uma. */
    responder(id, f, { v = '', n = 0 } = {}) {
      const k = (respostas.find((r) => r.id === id)?.k || 0) + 1;
      respostas = [{ id, f, v: String(v), n, k }, ...respostas.filter((r) => r.id !== id)].slice(0, 40);
      mudar(lista);
    },
    /** A última rolagem passa a ser secreta, ou deixa de ser. */
    trocarUltima: (secreta) => { if (lista.length) mudar([{ ...lista[0], s: secreta }, ...lista.slice(1)]); },
  };
}
