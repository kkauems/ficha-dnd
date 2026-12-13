// Salva a ficha no próprio aparelho (localStorage) e faz backup em JSON.
import { fichaNova, novaClasse, novoUid, CLASSES, RACAS } from './regras.js';

const CHAVE = 'ficha-dnd:personagem';

/** Junta dados salvos com os padrões, para fichas antigas ganharem campos novos. */
function mesclar(padrao, salvo) {
  if (Array.isArray(padrao)) return Array.isArray(salvo) ? salvo : padrao;
  if (padrao && typeof padrao === 'object') {
    const saida = { ...padrao };
    if (salvo && typeof salvo === 'object' && !Array.isArray(salvo)) {
      for (const k of Object.keys(salvo)) {
        saida[k] = k in padrao ? mesclar(padrao[k], salvo[k]) : salvo[k];
      }
    }
    return saida;
  }
  if (salvo === undefined || salvo === null) return padrao;
  if (typeof padrao === 'number') {
    const n = Number(salvo);
    return Number.isFinite(n) ? n : padrao;
  }
  if (typeof padrao === 'boolean') return Boolean(salvo);
  if (typeof padrao === 'string') return String(salvo);
  return salvo;
}

/** Converte fichas da versão 1 (uma classe só) para o formato com várias classes. */
function migrarV1(dados) {
  if (Array.isArray(dados.classes)) return dados;
  const nomeAntigo = String(dados.classe || '').trim();
  const preset = CLASSES.find((c) => c.nome.toLowerCase() === nomeAntigo.toLowerCase());
  const classe = novaClasse(preset ? preset.id : '');
  classe.nome = nomeAntigo;
  classe.nivel = Number(dados.nivel) || 1;
  if (dados.dadosVida?.tipo) classe.dv = dados.dadosVida.tipo;
  classe.dvUsados = Number(dados.dadosVida?.usados) || 0;
  if (dados.magia?.atr) classe.atrConj = dados.magia.atr;
  // Ficha antiga com espaços preenchidos à mão: mantém o modo manual.
  const temEspacos = (dados.magia?.espacos || []).some((e) => Number(e?.total) > 0);
  const temMagias = (dados.magia?.lista || []).length > 0;
  if (!preset && (temEspacos || temMagias)) classe.conj = 'completa';
  const novo = { ...dados, classes: [classe] };
  novo.magia = { ...(dados.magia || {}), espacosAuto: !temEspacos };
  novo.magia.lista = (dados.magia?.lista || []).map((m) => ({ ...m, classeUid: classe.uid }));
  delete novo.classe;
  delete novo.nivel;
  delete novo.dadosVida;
  delete novo.magia.atr;
  return novo;
}

export function normalizar(dadosBrutos) {
  const dados = migrarV1(dadosBrutos);
  const ficha = mesclar(fichaNova(), dados);
  ficha.versao = fichaNova().versao;
  ficha.classes = (ficha.classes.length ? ficha.classes : [novaClasse()])
    .map((c) => mesclar(novaClasse(c.classe), c));
  if (!ficha.racaId && ficha.raca) {
    const r = RACAS.find((x) => x.nome.toLowerCase() === ficha.raca.trim().toLowerCase());
    ficha.racaId = r ? r.id : 'outra';
  }
  ficha.ajuda.links = ficha.ajuda.links.map((l) => ({ titulo: String(l?.titulo || ''), url: String(l?.url || '') }));
  ficha.ataques = ficha.ataques.map((a) => ({ descricao: '', ...a, uid: a.uid || novoUid() }));
  ficha.magia.lista = ficha.magia.lista.map((m) => ({
    ...m,
    uid: m.uid || novoUid(),
    oculta: Boolean(m.oculta),
    tags: Array.isArray(m.tags) ? m.tags : [],
  }));
  if (!ficha.sobrescritas || typeof ficha.sobrescritas !== 'object' || Array.isArray(ficha.sobrescritas)) {
    ficha.sobrescritas = {};
  }
  // Garante 9 níveis de espaços de magia.
  const espacos = ficha.magia.espacos;
  ficha.magia.espacos = Array.from({ length: 9 }, (_, i) => ({
    total: Number(espacos[i]?.total) || 0,
    usados: Number(espacos[i]?.usados) || 0,
  }));
  return ficha;
}

export function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (bruto) return normalizar(JSON.parse(bruto));
  } catch (e) {
    console.warn('Não consegui ler a ficha salva', e);
  }
  return fichaNova();
}

let timer = null;
export function salvar(ficha) {
  clearTimeout(timer);
  timer = setTimeout(() => salvarAgora(ficha), 250);
}

export function salvarAgora(ficha) {
  clearTimeout(timer);
  try {
    localStorage.setItem(CHAVE, JSON.stringify(ficha));
  } catch (e) {
    window.dispatchEvent(new CustomEvent('ficha-erro', {
      detail: 'Não foi possível salvar neste aparelho. Exporte um backup.',
    }));
  }
}

/** Pede ao navegador para não apagar os dados sozinho (quando suportado). */
export async function pedirArmazenamentoPersistente() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    /* sem suporte: segue normalmente */
  }
}

export function exportarJSON(ficha) {
  const blob = new Blob([JSON.stringify(ficha, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const nome = (ficha.nome || 'personagem').trim().replace(/[^\p{L}\p{N}_-]+/gu, '-');
  const data = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `ficha-${nome}-${data}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importarJSON(arquivo) {
  const texto = await arquivo.text();
  const dados = JSON.parse(texto);
  if (!dados || typeof dados !== 'object' || Array.isArray(dados) || !dados.atr) {
    throw new Error('Este arquivo não parece ser uma ficha.');
  }
  return normalizar(dados);
}
