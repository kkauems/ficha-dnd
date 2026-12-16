// Estado do modo mestre compartilhado entre as áreas, atalhos e o registro de ações e edições.

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const semAcento = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const M = {
  ctx: null, // funções do app: render, abrirPersonagens, abrirRegraCondicao, resumirFicha, listarFichas, baixarArquivo
  camp: null, // campanha aberta no modo mestre
  aba: sessionStorage.getItem('ficha-dnd:abaMestre') || 'combate',
  navOriginal: '',
  folha: null, // o que a folha do mestre mostra agora
  monstros: null, // carregados só quando o mestre procura um
  abertas: new Set(), // sessões, registros e entradas do diário abertos para editar
};

export const pjPorUid = (uid) => M.camp.pjs.find((p) => p.uid === uid);
export const combPorUid = (uid) => M.camp.combate.lista.find((x) => x.uid === uid);
export const sessaoPorUid = (uid) => M.camp.sessoes.find((x) => x.uid === uid);
export function encontroPorUid(uid) {
  for (const x of M.camp.sessoes) for (const e of x.encontros) if (e.uid === uid) return e;
  return null;
}

/** Botões com data-m: cada área registra os seus. fn(alvo, uid) */
export const acoes = {};
export const acao = (nome, fn) => { acoes[nome] = fn; };
/** Campos do modo mestre: cada área registra um editor que devolve true quando o campo é dele. */
export const editores = [];
export const editor = (fn) => { editores.push(fn); };
/** O que cada sub-aba desenha no painel. */
export const desenhos = {};
