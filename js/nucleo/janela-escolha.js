// Janela de escolher da lista (armas, ataques de magia, criaturas, opções de classe e raça).
// Cada módulo registra como desenha a lista do seu tipo: registrarLista('arma', (confere, busca) => html).
import { $, $$, esc } from './utilidades.js';
import { anunciarContagem } from '../ui/anunciar.js';

export let escolha = { tipo: '', busca: '' };
const listas = new Map();

/** fn(confere, busca, escolha) devolve o HTML dos itens; confere(...textos) diz se algum bate com a busca. */
export function registrarLista(tipo, fn) {
  if (listas.has(tipo)) throw new Error(`Lista de escolha registrada duas vezes: ${tipo}`);
  listas.set(tipo, fn);
}

export function abrirEscolha(tipo, extra = {}) {
  escolha = { tipo, busca: '', ...extra };
  const titulos = {
    arma: ['Arma da lista', 'Acerto e dano calculados com seus atributos e proficiência.'],
    magia: ['Magia ou sopro', 'Magias que causam dano. As suas aparecem primeiro.'],
    criatura: ['Familiar ou companheiro', 'Criaturas do SRD com CA, PV e ataques prontos. Você pode editar tudo depois.'],
  };
  const [t, s] = titulos[tipo] || [extra.titulo, extra.sub];
  $('#es-titulo').textContent = t;
  $('#es-sub').textContent = s || '';
  $('#es-busca').value = '';
  $('#es-busca').hidden = tipo === 'opcao' && (extra.grupo?.itens.length || 0) < 12;
  desenharEscolha();
  $('#escolha').showModal();
}

export function itemEscolha(acao, id, nome, detalhe, { feito = false, bloqueio = '', extra = '' } = {}) {
  return `
    <li class="sel-item ${bloqueio ? 'bloqueado' : ''}">
      <div class="sel-texto">
        <b>${esc(nome)}</b>
        ${detalhe ? `<small>${esc(detalhe)}</small>` : ''}
        ${bloqueio ? `<small class="aviso-lista">${esc(bloqueio)}</small>` : ''}
        ${extra}
      </div>
      <button type="button" class="botao ${feito ? '' : 'destaque'}" data-acao="${acao}" data-id="${esc(id)}" ${feito || bloqueio ? 'disabled' : ''} aria-label="${feito ? 'Já escolhido' : 'Escolher'}: ${esc(nome)}">${feito ? '✓' : '+'}</button>
    </li>`;
}

export function desenharEscolha() {
  const busca = escolha.busca.trim().toLowerCase();
  const confere = (...textos) => !busca || textos.some((t) => String(t || '').toLowerCase().includes(busca));
  const html = listas.get(escolha.tipo)?.(confere, busca, escolha) || '';
  $('#es-lista').innerHTML = html || '<li class="vazio">Nada encontrado.</li>';
}

/** Texto digitado na busca da janela. */
export function buscarEscolha(texto) {
  escolha.busca = texto;
  desenharEscolha();
  anunciarContagem($$('#es-lista .sel-item').length);
}
