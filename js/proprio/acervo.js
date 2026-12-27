// O acervo: todo o conteúdo próprio da pessoa, guardado neste aparelho (localStorage).
// Texto gravado: { nome, formato, versao, itens: [conteúdos], fora: { id: quando foi excluído } }.
// `fora` existe para uma exclusão num aparelho não voltar pela conta Google. Quem mexe no acervo
// avisa a janela com o evento 'acervo-mudou' (catálogo) e a nuvem com 'ficha-gravada' (js/nuvem/conta.js).
import { normalizarLista, normalizarConteudo, ehProprio, iguais, MAX_LISTA } from './formato.js';
import { ErroApp } from '../nucleo/erros.js';

const CHAVE = 'ficha-dnd:proprio';
/** Nome do acervo na sincronização: fica junto das fichas, em users/{uid}/fichas/conteudo-proprio. */
export const ID_ACERVO = 'conteudo-proprio';
const LIMITE = 700000; // caracteres: cabe num documento do Firestore com folga
const MAX_FORA = 1000;

const vazio = () => ({ itens: [], fora: {} });
let guardado = null;

function limparFora(v) {
  const pares = v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v) : [];
  return Object.fromEntries(pares.map(([id, em]) => [id, Number(em) || 0]).filter(([id, em]) => ehProprio(id) && em > 0)
    .sort((a, b) => b[1] - a[1]).slice(0, MAX_FORA));
}

function deTexto(texto) {
  try {
    const d = JSON.parse(texto);
    return d && typeof d === 'object' ? { itens: normalizarLista(d.itens), fora: limparFora(d.fora) } : vazio();
  } catch { return vazio(); }
}
const paraTexto = (a) => JSON.stringify({ nome: 'Conteúdo próprio', formato: 'ficha-dnd-acervo', versao: 1, itens: a.itens, fora: a.fora });

function ler() {
  if (!guardado) {
    let t = null;
    try { t = localStorage.getItem(CHAVE); } catch { /* sem armazenamento */ }
    guardado = t ? deTexto(t) : vazio();
  }
  return guardado;
}

const avisar = (nome, detail) => { if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') window.dispatchEvent(new CustomEvent(nome, { detail })); };

/** Grava o acervo. Devolve '' se deu certo ou o motivo, em português, se não deu. */
function gravar(novo, { nuvem = true } = {}) {
  if (novo.itens.length > MAX_LISTA) return `O limite é de ${MAX_LISTA} conteúdos.`;
  const texto = paraTexto(novo);
  if (texto.length > LIMITE) return 'Seu conteúdo próprio chegou ao tamanho máximo. Exclua algo ou encurte as descrições.';
  try { localStorage.setItem(CHAVE, texto); } catch { return 'Não há mais espaço neste aparelho. Exporte um pacote e exclua o que não usa.'; }
  guardado = novo;
  avisar('acervo-mudou');
  if (nuvem) avisar('ficha-gravada', ID_ACERVO);
  return '';
}

/** Esquece o que está na memória e lê de novo (outra aba do navegador mudou o acervo). */
export function relerAcervo() { guardado = null; }

export const listarProprios = (categoria = '') => ler().itens.filter((x) => !categoria || x.categoria === categoria);
export const proprioPorId = (id) => ler().itens.find((x) => x.id === id) || null;

/** Cria ou atualiza vários conteúdos de uma vez. Devolve '' ou o motivo de não ter gravado. */
export function guardarProprios(lista) {
  const a = ler();
  const novos = new Map(normalizarLista(lista).map((x) => [x.id, x]));
  const agora = Date.now();
  const itens = a.itens.map((x) => {
    const n = novos.get(x.id);
    novos.delete(x.id);
    return n && !iguais(n, x) ? { ...n, em: agora } : x;
  });
  for (const n of novos.values()) itens.push({ ...n, em: agora });
  const fora = { ...a.fora };
  for (const x of itens) Reflect.deleteProperty(fora, x.id);
  return gravar({ itens, fora });
}
export const guardarProprio = (x) => (normalizarConteudo(x) ? guardarProprios([x]) : 'Conteúdo inválido.');

export function excluirProprios(ids) {
  const a = ler();
  const agora = Date.now();
  const tirar = new Set(ids);
  const fora = { ...a.fora };
  for (const x of a.itens) if (tirar.has(x.id)) fora[x.id] = agora;
  return gravar({ itens: a.itens.filter((x) => !tirar.has(x.id)), fora: limparFora(fora) });
}

// ---------- conta Google (js/nuvem/conta.js) ----------

/** Texto do acervo para a nuvem, ou null se a pessoa nunca criou nada. */
export function textoAcervo() {
  const a = ler();
  return a.itens.length || Object.keys(a.fora).length ? paraTexto(a) : null;
}

/** Troca o acervo pelo que veio da nuvem (este aparelho não tinha mudança para enviar). */
export const receberAcervo = (texto) => gravar(deTexto(texto), { nuvem: false });

/** Restaurar um backup: o que foi excluído depois dele volta, e a junção sobe para a conta. */
export function restaurarAcervo(texto) {
  const { fora } = ler();
  const b = deTexto(texto);
  const agora = Date.now();
  return mesclarAcervo(paraTexto({ itens: b.itens.map((x) => (fora[x.id] ? { ...x, em: agora } : x)), fora: b.fora }), { nuvem: true });
}

/** Os dois lados mudaram: junta tudo, vale a versão mais nova de cada conteúdo. Devolve o texto final. */
export function mesclarAcervo(texto, { nuvem = false } = {}) {
  const a = ler();
  const b = deTexto(texto);
  const fora = limparFora(Object.fromEntries([...Object.entries(a.fora), ...Object.entries(b.fora)]
    .sort((x, y) => x[1] - y[1]))); // o último de cada id é a exclusão mais recente
  const juntos = new Map(a.itens.map((x) => [x.id, x]));
  for (const x of b.itens) if (!juntos.has(x.id) || x.em > juntos.get(x.id).em) juntos.set(x.id, x);
  const itens = [...juntos.values()].filter((x) => !(fora[x.id] >= x.em)).slice(0, MAX_LISTA);
  for (const x of itens) Reflect.deleteProperty(fora, x.id);
  const erro = gravar({ itens, fora }, { nuvem });
  if (erro) throw new ErroApp(erro);
  return textoAcervo();
}

if (typeof window !== 'undefined') {
  window.addEventListener?.('storage', (ev) => { if (ev.key === CHAVE) { relerAcervo(); avisar('acervo-mudou'); } });
}
