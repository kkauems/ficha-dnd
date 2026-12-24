// Aba Itens: moedas e inventário (itens mágicos, sintonização e bônus que valem em ataques).
import { MOEDAS } from '../regras.js';
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { esc } from '../nucleo/utilidades.js';
import { itemAtivo, catDoItem, limiteSintonia } from '../nucleo/calculos.js';
import { campo, texto, selecao, marcador, ordenavel } from '../nucleo/campos.js';
import { registrar } from '../nucleo/acoes.js';
import { resumoEfeito } from '../efeitos.js';
import { toast } from '../interface.js';
import { ic } from '../icones.js';
import { XANATHAR, TASHA, ASTRAL, livroLigado } from '../nucleo/fontes.js';
import { seloProprio } from '../proprio/marcas.js';
import './descricao-item.js';

export function abaItens() {
  const moedas = MOEDAS.map((m) =>
    `<label class="moeda" title="${m.titulo}"><small>${m.nome}</small>${campo(`moedas.${m.id}`, { tipo: 'number', min: 0, modo: 'numeric' })}</label>`).join('');

  const sintonizados = ficha.inventario.filter((x) => x.magico && x.sintonia && x.sintonizado).length;
  const opcoesAlcance = [['todos', 'Todos os ataques'], ['alguns', 'Só nos ataques que eu marcar'], ['nenhum', 'Nenhum ataque']];
  const escolhaAtaques = (it, i) => (it.bonus.alcance !== 'alguns' ? '' : ficha.ataques.length
    ? `<div class="item-ataques">${ficha.ataques.map((a) => `<label class="marcador"><input type="checkbox" data-acao="item-ataque" data-i="${i}" data-uid="${esc(a.uid)}" ${it.bonus.ataques.includes(a.uid) ? 'checked' : ''}><span>${esc(a.nome || 'Ataque sem nome')}</span></label>`).join('')}</div>`
    : '<p class="dica">Você ainda não tem ataques em Combate.</p>');
  const itens = ficha.inventario.map((it, i) => {
    const bon = resumoEfeito(catDoItem(it));
    const ativo = itemAtivo(it);
    return `
    <li class="item ${it.magico ? 'magico' : ''}">
      ${campo(`inventario.${i}.nome`, { placeholder: 'Item', classe: 'largo' })}
      <label class="mini"><small>Qtd</small>${campo(`inventario.${i}.qtd`, { tipo: 'number', min: 0, modo: 'numeric' })}</label>
      <label class="mini"><small>kg</small>${campo(`inventario.${i}.peso`, { tipo: 'number', min: 0, modo: 'decimal' })}</label>
      <button class="icone perigo" data-acao="remover" data-lista="inventario" data-i="${i}" aria-label="Remover item">✕</button>
      <div class="item-desc">
        ${it.proprio && !it.magico ? `<div class="item-magico">${seloProprio()}</div>` : ''}
        ${it.magico ? `<div class="item-magico">
          <span class="tag todas">${ic('brilho')} Mágico</span>${it.proprio ? seloProprio() : ''}
          ${it.sintonia ? `<button type="button" class="tag todas" data-acao="sintonizar" data-i="${i}" aria-pressed="${Boolean(it.sintonizado)}">${it.sintonizado ? '✓ Sintonizado' : 'Sintonizar'}</button>` : ''}
          ${bon.length ? `<small class="${ativo ? '' : 'inativo'}">${esc(bon.join(' · '))}${ativo ? '' : ' (sem efeito até sintonizar)'}</small>` : ''}
        </div>` : ''}
        ${it.descricao?.trim() ? `<p class="desc-ataque">${esc(it.descricao.trim())}</p>` : ''}
        <button type="button" class="link" data-acao="info-item" data-i="${i}">Ver ou pesquisar</button>
        <details data-chave="item-${i}">
          <summary>${it.descricao?.trim() || it.magico ? 'Editar detalhes' : 'Descrição e bônus mágicos'}</summary>
          ${texto(`inventario.${i}.descricao`, 'Descrição (propriedades, efeitos, cargas, valor)', 3)}
          ${marcador(`inventario.${i}.magico`, 'Item mágico ou especial (dá bônus)').replace('data-tipo="bool"', 'data-tipo="bool" data-rerender')}
          ${it.magico ? `
          ${marcador(`inventario.${i}.sintonia`, `Exige sintonização (máximo de ${limiteSintonia()})`).replace('data-tipo="bool"', 'data-tipo="bool" data-rerender')}
          <p class="dica">Bônus que somam sozinhos enquanto o item ${it.sintonia ? 'estiver sintonizado' : 'estiver com você'}. Ataque, dano e resistências aceitam número ou dado (1, 2, 1d4).</p>
          <div class="grade-2 item-bonus">
            ${campo(`inventario.${i}.bonus.ca`, { rotulo: 'CA', tipo: 'number', modo: 'numeric', rerender: true })}
            ${campo(`inventario.${i}.bonus.desloc`, { rotulo: 'Deslocamento (m)', tipo: 'number', modo: 'decimal', rerender: true })}
            ${campo(`inventario.${i}.bonus.ataque`, { rotulo: 'Ataque', placeholder: '1', rerender: true })}
            ${campo(`inventario.${i}.bonus.dano`, { rotulo: 'Dano', placeholder: '1', rerender: true })}
            ${campo(`inventario.${i}.bonus.resist`, { rotulo: 'Resistências', placeholder: '1', rerender: true })}
            ${campo(`inventario.${i}.bonus.ataqueMagia`, { rotulo: 'Ataque mágico', tipo: 'number', modo: 'numeric', rerender: true })}
            ${campo(`inventario.${i}.bonus.cdMagia`, { rotulo: 'CD de magia', tipo: 'number', modo: 'numeric', rerender: true })}
            ${selecao(`inventario.${i}.bonus.alcance`, opcoesAlcance, { rotulo: 'Ataque e dano valem em', rerender: true })}
          </div>
          ${escolhaAtaques(it, i)}` : ''}
        </details>
      </div>
    </li>`;
  }).join('');

  return `
    <section class="cartao">
      <h2>Inventário <small><span data-calc="peso"></span> de <span data-calc="carga"></span></small></h2>
      ${ficha.inventario.some((x) => x.magico && x.sintonia) ? `<p class="dica sintonia-conta">Sintonizados: <b>${sintonizados} de ${limiteSintonia()}</b></p>` : ''}
      ${ordenavel('inventario', `<ul class="lista-itens">${itens || '<li class="vazio">Mochila vazia.</li>'}</ul>`)}
      <button class="botao largo" data-acao="adicionar" data-lista="inventario">+ Adicionar item</button>
      ${[XANATHAR, TASHA, ASTRAL].some(livroLigado) ? '<button class="botao largo" data-acao="abrir-item-magico">+ Item mágico da lista</button>' : ''}
      <button class="botao largo" data-acao="abrir-equipamento">+ Equipamento da lista</button>
    </section>
    <section class="cartao">
      <h2>Moedas</h2>
      <div class="moedas">${moedas}</div>
    </section>`;
}

registrar('item-ataque', (alvo) => {
  const it = ficha.inventario[Number(alvo.dataset.i)];
  if (!it) return;
  const lista = new Set(it.bonus.ataques);
  if (alvo.checked) lista.add(alvo.dataset.uid); else lista.delete(alvo.dataset.uid);
  it.bonus.ataques = [...lista];
  salvarAgora(ficha);
  desenhar();
});

registrar('sintonizar', (alvo) => {
  const it = ficha.inventario[Number(alvo.dataset.i)];
  if (!it) return;
  if (!it.sintonizado && ficha.inventario.filter((x) => x.magico && x.sintonia && x.sintonizado).length >= limiteSintonia()) {
    toast(`Você já tem ${limiteSintonia()} itens sintonizados. Desfaça a sintonia de um deles antes (leva um descanso curto).`, 'aviso', { duracao: 6000 });
    return;
  }
  it.sintonizado = !it.sintonizado;
  toast(it.sintonizado ? `${it.nome || 'Item'} sintonizado: os bônus já valem` : `Sintonia com ${it.nome || 'o item'} desfeita`, it.sintonizado ? 'sucesso' : 'info');
  salvarAgora(ficha);
  desenhar();
});
