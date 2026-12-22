// Equipamento do Livro do Jogador (data/equipamento.json): armaduras, itens de aventura, pacotes, montarias, veículos e serviços.
import { carregarDados } from './carregar.js';
import { novoUid } from '../regras.js';

export const EQUIPAMENTO = await carregarDados('equipamento');

export const CATEGORIAS_EQUIP = [
  ['armadura', 'Armaduras e escudos'], ['aventura', 'Equipamento de aventura'], ['municao', 'Munição'],
  ['pacote', 'Pacotes'], ['montaria', 'Montarias'], ['veiculo', 'Veículos'], ['servico', 'Serviços'],
];

export const equipamentoPorId = (id) => EQUIPAMENTO.find((e) => e.id === id) || null;

/** Texto da CA de uma armadura: "14 + DES (máx. 2)", "16", "+2". */
export function textoCA(e) {
  if (e.cat !== 'armadura') return '';
  if (e.dex === 'bonus') return `+${e.ca}`;
  return `${e.ca}${e.dex === 'total' ? ' + DES' : e.dex === 'max2' ? ' + DES (máx. 2)' : ''}`;
}

/** CA que a armadura dá com o modificador de DES informado (escudo: o bônus). */
export function caDaArmadura(e, modDes) {
  if (e.dex === 'bonus') return e.ca;
  if (e.dex === 'total') return e.ca + modDes;
  if (e.dex === 'max2') return e.ca + Math.min(2, modDes);
  return e.ca;
}

/** Resumo de uma linha para a janela de escolher e para a descrição do item. */
export function resumoEquip(e) {
  const p = [];
  if (e.cat === 'armadura') {
    p.push(`CA ${textoCA(e)}`, e.tipo);
    if (e.for) p.push(`FOR ${e.for}`);
    if (e.furt) p.push('desvantagem em Furtividade');
  } else if (e.cat === 'montaria') p.push(`desloc. ${e.desloc}`, `carga ${String(e.carga).replace('.', ',')} kg`);
  else if (e.cat === 'proprio') p.push(...[e.tipo, e.raridade, e.sintonia ? 'sintonização' : '', e.resumo].filter(Boolean));
  else if (e.resumo) p.push(e.resumo);
  if (e.preco) p.push(e.preco);
  return p.join(' · ');
}

/** Item de inventário a partir do catálogo. */
export function novoItemEquip(e) {
  return {
    uid: novoUid(), nome: e.nome, qtd: 1, peso: e.cat === 'montaria' ? 0 : e.peso || 0, descricao: resumoEquip(e),
    magico: false, sintonia: false, sintonizado: false,
    bonus: { ca: 0, ataque: '', dano: '', resist: '', desloc: 0, alcance: 'todos', ataques: [] },
  };
}

export function adicionarEquipamento(f, id) {
  const e = equipamentoPorId(id);
  if (!e) return null;
  const x = novoItemEquip(e);
  f.inventario.push(x);
  return x;
}
