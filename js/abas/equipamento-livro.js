// Equipamento do Livro do Jogador no inventário: janela de escolher com busca; entra como item comum.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { registrarLista, abrirEscolha, itemEscolha } from '../nucleo/janela-escolha.js';
import { toast } from '../interface.js';
import { modificador } from '../regras.js';
import { linhaCriar } from '../proprio/marcas.js';
import { porItemProprio } from '../proprio/uso.js';
import { EQUIPAMENTO, CATEGORIAS_EQUIP, equipamentoPorId, adicionarEquipamento, caDaArmadura, resumoEquip } from '../dados/equipamento.js';

registrarLista('equipamento', (confere) => [['proprio', 'Próprios'], ...CATEGORIAS_EQUIP].map(([cat, titulo]) => {
  const itens = EQUIPAMENTO.filter((e) => e.cat === cat && confere(e.nome, e.en, titulo, e.tipo));
  return itens.length ? `<h3>${titulo}</h3>${itens.map((e) => itemEscolha('es-equipamento', e.id, e.nome, resumoEquip(e))).join('')}` : '';
}).join('') + linhaCriar('item', 'Criar item próprio'));

registrar('abrir-equipamento', () => abrirEscolha('equipamento', { titulo: 'Equipamento', sub: 'Do Livro do Jogador e os seus. Entra no inventário; ajuste peso e anotações depois.' }));
registrar('es-equipamento', (alvo) => {
  const e = equipamentoPorId(alvo.dataset.id);
  if (e?.proprio) return porItemProprio(e.id);
  if (!adicionarEquipamento(ficha, alvo.dataset.id)) return;
  salvarAgora(ficha);
  desenhar();
  document.querySelector('#escolha')?.close();
  const ca = e.cat === 'armadura' ? ` (CA ${caDaArmadura(e, modificador(Number(ficha.atr.des) || 10))} com seu DES)` : '';
  toast(`${e.nome} no inventário${ca}`, 'sucesso');
});
