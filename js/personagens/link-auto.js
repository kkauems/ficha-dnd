// Mantém o link de leitura em dia: depois que a ficha muda neste aparelho, ela é publicada de novo sozinha.
// Uma gravação por leva de mudanças (plano gratuito do Firebase): só depois de um tempo sem mexer e só se
// o que vai no link mudou. Não conhece Firebase nem a tela: quem liga as pontas é link-nuvem.js.
import { resumo } from '../nuvem/sincronia.js';

const CHAVE = 'ficha-dnd:links'; // {idDaFicha: {token, uid, h: resumo do que foi publicado, p: falta enviar}}

/**
 * texto(id) -> o que vai no link, ou null; usuario() -> uid ou ''; links: {listar, atualizar(token, texto) -> em};
 * publicado(id, em): avisa a tela.
 */
export function criarLinkAuto({ texto, usuario, links, publicado = () => {}, espera = 60000, maximo = 300000 }) {
  const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; } };
  const guardar = (m) => (Object.keys(m).length ? localStorage.setItem(CHAVE, JSON.stringify(m)) : localStorage.removeItem(CHAVE));
  /** Muda o registro de uma ficha (null apaga). Relê na hora: outra ficha pode ter mudado enquanto a nuvem respondia. */
  function anotar(id, parte) {
    const m = ler();
    if (parte) m[id] = { ...m[id], ...parte }; else delete m[id];
    guardar(m);
  }
  const timers = new Map(); // id -> {t, desde}

  async function enviar(id) {
    clearTimeout(timers.get(id)?.t);
    timers.delete(id);
    const l = ler()[id];
    if (!l || l.uid !== usuario()) return;
    const dados = texto(id);
    if (dados === null) return; // ficha excluída: o link fica como estava até a pessoa desligar
    const h = resumo(dados);
    if (h === l.h) { if (l.p) anotar(id, { p: false }); return; }
    try {
      const em = await links.atualizar(l.token, dados);
      if (ler()[id]?.token !== l.token) return; // desligado enquanto enviava
      anotar(id, { h, p: resumo(texto(id) ?? dados) !== h });
      publicado(id, em);
    } catch (e) {
      // Link desligado (em outro aparelho): as regras recusam. Se ainda existir, a próxima consulta o traz de volta.
      if (e.code === 'permission-denied' || e.code === 'not-found') anotar(id, null);
    }
  }

  function agendar(id) {
    const x = timers.get(id) || { desde: Date.now() };
    clearTimeout(x.t);
    x.t = setTimeout(enviar, Math.max(0, Math.min(espera, x.desde + maximo - Date.now())), id);
    timers.set(id, x);
  }

  return {
    /** A ficha foi gravada neste aparelho. */
    mudou(id) {
      const l = ler()[id];
      if (l && !l.p && resumo(texto(id) ?? '') !== l.h) anotar(id, { p: true });
      agendar(id); // mesmo sem registro: a consulta dos links pode chegar antes da hora de enviar
    },
    /** O que ficou sem enviar (sem internet, app fechado) entra na fila. */
    retomar() {
      for (const [id, l] of Object.entries(ler())) if (l.p && !timers.has(id)) agendar(id);
    },
    /** O app vai para o fundo: não espera. */
    adiantar() { for (const id of [...timers.keys()]) enviar(id); },
    /** Pergunta à nuvem quais links existem (feitos antes ou em outro aparelho). */
    conferir(todos) {
      const uid = usuario();
      const antes = ler();
      const m = {};
      for (const l of todos) {
        const a = antes[l.ficha];
        if (a?.token === l.token) m[l.ficha] = a;
        else m[l.ficha] ||= { token: l.token, uid, h: '', p: false };
      }
      guardar(m);
    },
    /** Acabou de criar ou atualizar pelo botão. */
    ligado(id, token, dados) { anotar(id, { token, uid: usuario(), h: resumo(dados), p: false }); },
    desligado(token) {
      for (const [id, l] of Object.entries(ler())) if (l.token === token) anotar(id, null);
    },
    pendente: (id) => Boolean(ler()[id]?.p),
    esquecer() {
      timers.forEach((x) => clearTimeout(x.t));
      timers.clear();
      localStorage.removeItem(CHAVE);
    },
  };
}
