// Origem do personagem e tempo livre (Guia de Xanathar, etapa X8): tabelas de sorteio e registros da ficha.
// Origem: ficha.historia.origem = [{ uid, tabela, texto, nota }]. Tempo livre: ficha.diario.tempoLivre e ficha.diario.treinos.
import { carregarDados } from '../dados/carregar.js';
import { novoUid } from '../regras.js';

export const ORIGENS = await carregarDados('origens');
export const ATIVIDADES = await carregarDados('tempo-livre');
export const tabelaPorId = (id) => ORIGENS.find((t) => t.id === id) || null;
export const atividadePorId = (id) => ATIVIDADES.find((a) => a.id === id) || null;

/** Sorteia uma entrada de uma tabela. `sorteio(n)` devolve 1..n (padrão: Math.random). */
export function sortearEntrada(tabela, sorteio = (n) => 1 + Math.floor(Math.random() * n)) {
  const n = tabela.entradas.length;
  const i = sorteio(n);
  return { indice: i, texto: tabela.entradas[i - 1] };
}

/** Sorteia (ou re-sorteia) uma tabela na ficha: cada tabela guarda um só resultado. */
export function sortearOrigem(f, idTabela, sorteio) {
  const t = tabelaPorId(idTabela);
  if (!t) return null;
  const { texto } = sortearEntrada(t, sorteio);
  const atual = f.historia.origem.find((x) => x.tabela === idTabela);
  if (atual) { atual.texto = texto; return atual; }
  const x = { uid: novoUid(), tabela: idTabela, texto, nota: '' };
  f.historia.origem.push(x);
  return x;
}

/** Sorteia todas as tabelas que ainda não têm resultado (ou todas, se `refazer`). */
export function sortearTodas(f, refazer = false, sorteio) {
  for (const t of ORIGENS) {
    if (refazer || !f.historia.origem.some((x) => x.tabela === t.id)) sortearOrigem(f, t.id, sorteio);
  }
}

export function removerOrigem(f, uid) {
  const i = f.historia.origem.findIndex((x) => x.uid === uid);
  if (i >= 0) f.historia.origem.splice(i, 1);
  return i >= 0;
}

/** Registra uma atividade de tempo livre no diário. */
export function novaAtividade(f, id, hoje = '') {
  const a = atividadePorId(id);
  if (!a) return null;
  const x = { uid: novoUid(), atividade: id, data: hoje, dias: 1, custo: a.custoDia, complicacao: '', resultado: '' };
  f.diario.tempoLivre.unshift(x);
  return x;
}

/** Custo total em po: dias × custo por dia. */
export const custoAtividade = (x) => Math.max(0, x.dias) * Math.max(0, x.custo);

/** Sorteia uma complicação possível da atividade e a guarda no registro. */
export function sortearComplicacao(x, sorteio = (n) => 1 + Math.floor(Math.random() * n)) {
  const a = atividadePorId(x.atividade);
  if (!a) return '';
  x.complicacao = a.complicacoes[sorteio(a.complicacoes.length) - 1];
  return x.complicacao;
}

/** Treinamento (idioma ou ferramenta): meta em dias, avança e conclui sozinho ao chegar na meta. */
export function novoTreino(f, alvo = '', meta = 250, custoDia = 1) {
  const x = { uid: novoUid(), alvo, meta, custoDia, dias: 0, feito: false };
  f.diario.treinos.push(x);
  return x;
}
export function avancarTreino(x, dias) {
  x.dias = Math.min(x.meta, Math.max(0, x.dias + dias));
  x.feito = x.meta > 0 && x.dias >= x.meta;
  return x;
}
export const custoTreino = (x) => Math.max(0, x.dias) * Math.max(0, x.custoDia);
