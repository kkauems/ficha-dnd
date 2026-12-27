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
import { linha, juntar, leitura, maisCampos, fimDetalhe, excluirDaLista, vazio } from '../nucleo/linha.js';
import { registrarOrigens, adicionarDe, vazioDe } from '../nucleo/adicionar.js';
import { botaoUsar } from './mesa-mais.js';
import './descricao-item.js';

const OPCOES_ALCANCE = [['todos', 'Todos os ataques'], ['alguns', 'Só nos ataques que eu marcar'], ['nenhum', 'Nenhum ataque']];
const escolhaAtaques = (it, i) => (it.bonus.alcance !== 'alguns' ? '' : ficha.ataques.length
  ? `<div class="item-ataques">${ficha.ataques.map((a) => `<label class="marcador"><input type="checkbox" data-acao="item-ataque" data-i="${i}" data-uid="${esc(a.uid)}" ${it.bonus.ataques.includes(a.uid) ? 'checked' : ''}><span>${esc(a.nome || 'Ataque sem nome')}</span></label>`).join('')}</div>`
  : '<p class="dica">Você ainda não tem ataques em Combate.</p>');

export function abaItens() {
  const moedas = MOEDAS.map((m) =>
    `<label class="moeda" title="${m.titulo}"><small>${m.nome}</small>${campo(`moedas.${m.id}`, { tipo: 'number', min: 0, modo: 'numeric' })}</label>`).join('');

  const sintonizados = ficha.inventario.filter((x) => x.magico && x.sintonia && x.sintonizado).length;
  const kg = (it) => ((Number(it.qtd) || 0) * (Number(it.peso) || 0)).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  const itens = ficha.inventario.map((it, i) => {
    const bon = resumoEfeito(catDoItem(it));
    const ativo = itemAtivo(it);
    const nome = it.nome || 'Item sem nome';
    const c = `inventario.${i}`;
    return linha({
      chave: `item-${it.uid}`, nome: esc(nome), digitado: Boolean(it.nome),
      apoio: juntar(`${esc(it.qtd || 0)} un`, Number(kg(it).replace(',', '.')) ? `${kg(it)} kg` : '', it.magico && it.sintonia ? (it.sintonizado ? 'sintonizado' : 'sem sintonia') : '', it.magico && ativo ? esc(bon.join(' · ')) : ''),
      acoes: botaoUsar(it),
      corpo: `
        ${it.magico || it.proprio ? `<p class="selos">${it.magico ? `<span class="selo">${ic('brilho')} Mágico</span>` : ''}${it.proprio ? seloProprio() : ''}</p>` : ''}
        ${leitura(it.descricao)}
        ${it.magico && bon.length ? `<p class="${ativo ? '' : 'inativo'}">${esc(bon.join(' · '))}${ativo ? '' : ' (sem efeito até sintonizar)'}</p>` : ''}
        ${it.magico && it.sintonia ? `<label class="marcador"><input type="checkbox" data-acao="sintonizar" data-i="${i}" ${it.sintonizado ? 'checked' : ''}><span>Sintonizado</span></label>` : ''}
        <div class="grade-2">
          ${campo(`${c}.qtd`, { rotulo: 'Quantidade', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
          ${campo(`${c}.peso`, { rotulo: 'Peso de cada um (kg)', tipo: 'number', min: 0, modo: 'decimal', rerender: true })}
        </div>
        ${maisCampos(`mais-item-${it.uid}`, 'Editar item', `
          ${campo(`${c}.nome`, { rotulo: 'Nome', rerender: true })}
          ${texto(`${c}.descricao`, 'Descrição (propriedades, efeitos, cargas, valor)', 3).replace('<textarea', '<textarea data-rerender')}
          ${marcador(`${c}.magico`, 'Item mágico ou especial (dá bônus)').replace('data-tipo="bool"', 'data-tipo="bool" data-rerender')}
          ${it.magico ? camposMagicos(it, i) : ''}`, !it.nome)}
        ${fimDetalhe(`<button type="button" class="link" data-acao="info-item" data-i="${i}">Ver ou pesquisar</button>`, excluirDaLista('inventario', i, 'Excluir item'))}`,
    });
  }).join('');
  const resumo = juntar('<span data-calc="peso"></span> de <span data-calc="carga"></span>',
    ficha.inventario.some((x) => x.magico && x.sintonia) ? `Sintonizados: ${sintonizados} de ${limiteSintonia()}` : '');

  return `
    <section class="cartao">
      <h2>Inventário <small>${ficha.inventario.length || ''}</small>${adicionarDe('inventario', 'item')}</h2>
      ${ordenavel('inventario', itens ? `<ul class="lista">${itens}</ul>` : vazio('Mochila vazia.', vazioDe('inventario', 'Adicionar item')), resumo)}
    </section>
    <section class="cartao">
      <h2>Moedas</h2>
      <div class="moedas">${moedas}</div>
    </section>`;
}

registrarOrigens('inventario', () => ['Adicionar item', [
  ['data-acao="abrir-equipamento"', 'Equipamento da lista', 'Armas, armaduras e objetos do Livro do Jogador, e os seus.'],
  ...([XANATHAR, TASHA, ASTRAL].some(livroLigado) ? [['data-acao="abrir-item-magico"', 'Item mágico da lista', 'Dos livros ligados em Ajustes.']] : []),
  ['data-acao="adicionar" data-lista="inventario"', 'Em branco', 'Você escreve o nome, o peso e o que ele faz.'],
  ['data-acao="proprio-criar" data-cat="item"', 'Criar item próprio', 'Fica guardado em Conteúdo próprio e aparece na lista de equipamento.'],
]]);

function camposMagicos(it, i) {
  const c = `inventario.${i}`;
  const bonus = (id, rotulo, extra) => campo(`${c}.bonus.${id}`, { rotulo, rerender: true, ...extra });
  const inteiro = { tipo: 'number', modo: 'numeric' };
  return `
    ${marcador(`${c}.sintonia`, `Exige sintonização (máximo de ${limiteSintonia()})`).replace('data-tipo="bool"', 'data-tipo="bool" data-rerender')}
    <p class="dica">Bônus que somam sozinhos enquanto o item ${it.sintonia ? 'estiver sintonizado' : 'estiver com você'}. Ataque, dano e resistências aceitam número ou dado (1, 2, 1d4).</p>
    <div class="grade-2 item-bonus">
      ${bonus('ca', 'CA', inteiro)}
      ${bonus('desloc', 'Deslocamento (m)', { tipo: 'number', modo: 'decimal' })}
      ${bonus('ataque', 'Ataque', { placeholder: '1' })}
      ${bonus('dano', 'Dano', { placeholder: '1' })}
      ${bonus('resist', 'Resistências', { placeholder: '1' })}
      ${bonus('ataqueMagia', 'Ataque mágico', inteiro)}
      ${bonus('cdMagia', 'CD de magia', inteiro)}
      ${selecao(`${c}.bonus.alcance`, OPCOES_ALCANCE, { rotulo: 'Ataque e dano valem em', rerender: true })}
    </div>
    ${escolhaAtaques(it, i)}`;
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
    alvo.checked = false;
    return;
  }
  it.sintonizado = !it.sintonizado;
  toast(it.sintonizado ? `${it.nome || 'Item'} sintonizado: os bônus já valem` : `Sintonia com ${it.nome || 'o item'} desfeita`, it.sintonizado ? 'sucesso' : 'info');
  salvarAgora(ficha);
  desenhar();
});
