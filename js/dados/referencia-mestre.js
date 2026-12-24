// Referências do mestre: armadilhas, encontros aleatórios (Guia de Xanathar) e itens mágicos (Xanathar e Tasha).
// Lógica sem tela: o desenho fica em js/mestre/referencia.js e js/abas/itens-magicos.js.
import { carregarDados } from './carregar.js';
import { novoUid, bonusVazio } from '../regras.js';

export const ARMADILHAS = await carregarDados('armadilhas');
export const AMBIENTES = await carregarDados('encontros-aleatorios');
export const ITENS_COMUNS = await carregarDados('itens-comuns');
export const RARIDADES = ['Comum', 'Incomum', 'Raro', 'Muito raro', 'Lendário', 'Artefato', 'Comum a raro'];

/** Item que existe em mais de uma raridade (`graus`: [["Incomum", 1], ...]) vira um por grau: nome, bônus e resumo com o +N. */
function porGrau(def) {
  if (!def.graus) return [def];
  return def.graus.map(([raridade, n]) => ({
    ...def, graus: undefined, id: `${def.id}-${n}`, nome: `${def.nome} +${n}`, raridade, resumo: def.resumo.replaceAll('+N', `+${n}`),
    bonus: Object.fromEntries(Object.entries(def.bonus).map(([k, v]) => [k, v === 'N' ? String(n) : v])),
  }));
}
/** Itens mágicos do Guia de Xanathar (comuns) do Caldeirão de Tasha (de comuns a artefatos) e do Guia do Aventureiro Astral, por raridade e nome. */
export const ITENS_MAGICOS = [...ITENS_COMUNS, ...(await carregarDados('itens-tasha')).flatMap(porGrau), ...(await carregarDados('itens-aag'))]
  .sort((a, b) => RARIDADES.indexOf(a.raridade) - RARIDADES.indexOf(b.raridade) || a.nome.localeCompare(b.nome, 'pt-BR'));
/** "Arma (foice) · raro · sintonização (druida ou patrulheiro)". */
export const detalheItem = (i) => [i.tipo, i.raridade.toLowerCase(), i.sintonia && `sintonização${i.quem ? ` (${i.quem})` : ''}`].filter(Boolean).join(' · ');

export const armadilhaPorId = (id) => ARMADILHAS.find((a) => a.id === id) || null;
export const ambientePorId = (id) => AMBIENTES.find((a) => a.id === id) || null;
export const itemMagicoPorId = (id) => ITENS_MAGICOS.find((i) => i.id === id) || null;

export const FAIXAS_NIVEL = [[1, 4], [5, 10], [11, 16], [17, 20]];
/** Faixa de 0 a 3 para um nível de 1 a 20. */
export const faixaDoNivel = (nivel) => Math.max(0, FAIXAS_NIVEL.findIndex(([a, b]) => nivel >= a && nivel <= b));

// Dano, CD e bônus de ataque de armadilha por gravidade e faixa de nível (4 faixas, tabela do mestre).
export const GRAVIDADES = [
  ['contratempo', 'Contratempo', ['1d10', '2d10', '4d10', '10d10']],
  ['perigoso', 'Perigoso', ['2d10', '4d10', '10d10', '18d10']],
  ['mortal', 'Mortal', ['4d10', '10d10', '18d10', '24d10']],
];
export const CD_ARMADILHA = ['10-11', '12-15', '16-20', '21-29'];
export const ATAQUE_ARMADILHA = ['+3 a +5', '+6 a +8', '+9 a +12', '+13 a +15'];

/** Dano sugerido de uma armadilha para o nível médio do grupo. */
export function danoArmadilha(a, nivel) {
  const g = GRAVIDADES.find(([id]) => id === a.gravidade);
  return g ? g[2][faixaDoNivel(nivel)] : '';
}

/** Sorteia uma entrada do ambiente na faixa de nível do grupo. `sorteio(n)` devolve 1..n. */
export function sortearEncontro(ambiente, nivel, sorteio = (n) => 1 + Math.floor(Math.random() * n)) {
  const faixas = ambiente.faixas;
  // Duas tabelas escritas: 1-4 e 5-10; níveis acima de 10 usam a de 5-10 como aproximação.
  const f = nivel >= 5 ? faixas[faixas.length - 1] : faixas[0];
  const i = sorteio(f.entradas.length);
  return { faixa: f.niveis, indice: i, texto: f.entradas[i - 1] };
}

/** Item de inventário a partir do catálogo, já com os bônus que o app soma. */
export function novoItemMagico(def) {
  return {
    uid: novoUid(), nome: def.nome, qtd: 1, peso: 0, descricao: def.resumo, magico: true, sintonia: Boolean(def.sintonia), sintonizado: false,
    bonus: { ...bonusVazio(), ...def.bonus },
  };
}

export function adicionarItemMagico(f, id) {
  const def = itemMagicoPorId(id);
  if (!def) return null;
  const x = novoItemMagico(def);
  f.inventario.push(x);
  return x;
}
