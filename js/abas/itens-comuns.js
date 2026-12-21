// Itens mágicos comuns do Guia de Xanathar no inventário: janela de escolher que acrescenta o item pronto.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { filtrarFontes } from '../nucleo/fontes.js';
import { registrarLista, abrirEscolha, itemEscolha } from '../nucleo/janela-escolha.js';
import { toast } from '../interface.js';
import { ITENS_COMUNS, adicionarItemComum, itemComumPorId } from '../dados/referencia-mestre.js';

registrarLista('item-comum', (confere) => filtrarFontes(ITENS_COMUNS, []).filter((i) => confere(i.nome, i.en, i.resumo, i.tipo))
  .map((i) => itemEscolha('es-item-comum', i.id, i.nome, `${i.tipo}${i.sintonia ? ' · sintonização' : ''} — ${i.resumo}`)).join(''));
registrar('abrir-item-comum', () => abrirEscolha('item-comum', { titulo: 'Item mágico comum', sub: 'Guia de Xanathar. Entra no inventário; ajuste os detalhes depois.' }));
registrar('es-item-comum', (alvo) => {
  const x = adicionarItemComum(ficha, alvo.dataset.id);
  if (!x) return;
  salvarAgora(ficha);
  desenhar();
  document.querySelector('#escolha')?.close();
  toast(`${itemComumPorId(alvo.dataset.id).nome} no inventário`, 'sucesso');
});
