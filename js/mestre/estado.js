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
  fichas: null, // fichas completas do SRD por id (data/monstros-fichas.json), também sob demanda
  verFicha: sessionStorage.getItem('ficha-dnd:mesa-ficha') === 'completa', // a ficha do inimigo inteira ou só o resumo
  larga: false, // tela de computador (a Mesa em colunas); no celular, a Mesa em sub-abas
  sel: null, // combatente escolhido na mesa do computador (vazio: quem está na vez)

  arraste: false, // peça do mapa sendo arrastada: o redesenho espera soltar
  aoVivo: null, // sessão ao vivo: (uid do cartão do Grupo) => {pv, pvMax, temp, ca, cond} | null
  area: null, // dano em área: Set com os inimigos marcados, ou null quando desligado
  abertas: new Set(), // sessões, registros e entradas do diário abertos para editar
};

/** Tela de computador: a partir daqui o modo mestre usa a largura toda (css/mestre-computador.css). */
export const LARGA = '(min-width: 1024px)';
export const telaLarga = () => Boolean(globalThis.matchMedia?.(LARGA)?.matches);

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
/** O que a Mesa (mesa.js) empresta a módulos que ela importa: `combatente(x)`, a ficha dele, e `passarParte(dir)`. */
export const quadros = {};

/** Redesenha com dado que chegou da nuvem, sem tirar o foco de quem está digitando: nesse caso, espera sair do campo. */
let pendente = false;
export function redesenhar() {
  if (!M.camp || !M.ctx) return;
  const foco = document.activeElement;
  if (foco?.matches?.('#conteudo input, #conteudo textarea, #conteudo select')) { pendente = true; return; }
  pendente = false;
  M.ctx.render();
}
globalThis.document?.addEventListener?.('focusout', () => { if (pendente) setTimeout(redesenhar, 0); });
