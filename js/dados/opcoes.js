// Escolhas de classe, subclasse e raça (Livro do Jogador 2014, artífice do Caldeirão de Tasha).
// Os dados ficam em data/opcoes.json (um item por linha). Aqui só se montam as funções.
//
// Cada grupo: { id, nome, classe?, sub?, raca?, qtd(nivelDaClasse, classe) -> quantas escolhas, itens }
//   No JSON, qtd é uma tabela [[nível mínimo, quantidade], ...]; extra: { subclasse, nivel } soma 1 escolha
//   (Estilo de Luta extra do Campeão); itens: "ancestrais" usa a lista ANCESTRAIS, outro texto usa os itens desse grupo.
//   requer: [grupo, item] só existe se o item foi escolhido; fonte: livro opcional;
//   opcional: características opcionais do Caldeirão de Tasha, combinadas com o mestre (js/nucleo/opcionais.js).
// Cada item:  { id, nome, efeito, nivel?, pacto?, rajada?, custo? }
//   nivel: nível mínimo da classe; pacto: Dádiva do Pacto exigida; rajada: exige o truque Rajada Mística.
import { carregarDados } from './carregar.js';

const dados = await carregarDados('opcoes');

const porNivel = (tabela) => (n) => tabela.reduce((q, [min, v]) => (n >= min ? v : q), 0);

/** Dragões da ancestralidade dracônica: tipo de dano e forma do sopro. */
export const ANCESTRAIS = dados.ancestrais;

export const GRUPOS_OPCOES = dados.grupos.map(({ qtd: tabela, extra, itens, ...g }) => {
  const base = porNivel(tabela);
  return {
    ...g,
    qtd: extra ? (n, c) => base(n) + (c?.subclasse === extra.subclasse && n >= extra.nivel ? 1 : 0) : base,
    itens: itens === 'ancestrais' ? ANCESTRAIS : typeof itens === 'string' ? dados.grupos.find((x) => x.id === itens).itens : itens,
  };
});

/** Recursos de raça com usos por descanso. */
export const RECURSOS_RACA = dados.recursosRaca.map(({ max, recarga, ...r }) => ({ ...r, max: () => max, recarga: () => recarga }));
