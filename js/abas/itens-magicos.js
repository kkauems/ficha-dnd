// Itens mágicos prontos no inventário (Guia de Xanathar e Caldeirão de Tasha): janela de escolher, por raridade.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { LIVROS, filtrarFontes, livroLigado } from '../nucleo/fontes.js';
import { registrarLista, abrirEscolha, itemEscolha } from '../nucleo/janela-escolha.js';
import { toast } from '../interface.js';
import { linhaCriar } from '../proprio/marcas.js';
import { EQUIPAMENTO, resumoEquip } from '../dados/equipamento.js';
import { ITENS_MAGICOS, RARIDADES, detalheItem, adicionarItemMagico, itemMagicoPorId } from '../dados/referencia-mestre.js';

registrarLista('item-magico', (confere) => {
  const itens = filtrarFontes(ITENS_MAGICOS, []).filter((i) => confere(i.nome, i.en, i.resumo, i.tipo, i.raridade, i.quem));
  const seus = EQUIPAMENTO.filter((e) => e.proprio && (e.magico || e.sintonia) && confere(e.nome, e.resumo, e.tipo, e.raridade));
  const proprios = seus.length ? `<li class="subtitulo"><span>Próprios</span></li>${seus.map((e) => itemEscolha('es-equipamento', e.id, e.nome, resumoEquip(e))).join('')}` : '';
  return proprios + RARIDADES.map((r) => {
    const deles = itens.filter((i) => i.raridade === r);
    if (!deles.length) return '';
    return `<li class="subtitulo"><span>${r}</span></li>${deles.map((i) => itemEscolha('es-item-magico', i.id, i.nome, `${detalheItem(i)} — ${i.resumo}`)).join('')}`;
  }).join('') + linhaCriar('item', 'Criar item próprio');
});
registrar('abrir-item-magico', () => abrirEscolha('item-magico', {
  titulo: 'Item mágico',
  sub: `${new Intl.ListFormat('pt-BR').format(LIVROS.map((l) => l.fonte).filter(livroLigado))}. Entra no inventário; ajuste os detalhes depois.`,
}));
registrar('es-item-magico', (alvo) => {
  const x = adicionarItemMagico(ficha, alvo.dataset.id);
  if (!x) return;
  salvarAgora(ficha);
  desenhar();
  document.querySelector('#escolha')?.close();
  toast(`${itemMagicoPorId(alvo.dataset.id).nome} no inventário`, 'sucesso');
});
