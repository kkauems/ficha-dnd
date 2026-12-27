// Colunas fixas da ficha no computador (js/ui/computador.js decide quando aparecem).
// Esquerda: testes de atributo, resistências e perícias, um clique rola.
// Direita: PV, defesa, condições, espaços de magia e recursos, com as mesmas peças da aba Mesa.
import { termo } from '../nucleo/termo.js';
import { ATRIBUTOS, PERICIAS, CONDICOES } from '../regras.js';
import { ficha } from '../nucleo/estado.js';
import { nomeAtr } from '../nucleo/utilidades.js';
import { campo } from '../nucleo/campos.js';
import { secaoMorte, avisoCaido } from '../combate/vida.js';
import { cartaoEspacos } from './magias.js';
import { mesaPV, mesaNumeros, mesaEspacos, mesaRecursos } from './mesa.js';

const PROF = [['', ''], ['●', ', proficiente'], ['◆', ', especialista']];

export function ladoTestes() {
  const atributos = ATRIBUTOS.map((a) => {
    const prof = ficha.resist[a.id];
    return `
      <div class="lt-atributo">
        <button type="button" class="lt-mod" data-acao="rolar" data-tipo="mod" data-arg="${a.id}" title="Rolar teste de ${a.nome}">
          <small>${a.sigla}</small><span class="so-leitor"> teste de ${a.nome}</span><b data-mostra="mod:${a.id}"></b></button>
        <button type="button" class="lt-resist ${prof ? 'prof' : ''}" data-acao="rolar" data-tipo="resist" data-arg="${a.id}" title="Rolar resistência de ${a.nome}${prof ? ' (proficiente)' : ''}">
          <small>Resist.</small><span class="so-leitor"> de ${a.nome}${prof ? ', proficiente' : ''}</span><b data-mostra="resist:${a.id}"></b></button>
      </div>`;
  }).join('');
  const pericias = PERICIAS.map((p) => {
    const nivel = ficha.pericias[p.id] || 0;
    return `
      <li><button type="button" class="linha-pericia nivel-${nivel}" data-acao="rolar" data-tipo="pericia" data-arg="${p.id}" title="Rolar ${p.nome}${PROF[nivel][1]}">
        <span class="simbolo" aria-hidden="true">${PROF[nivel][0]}</span>
        <span class="nome">${p.nome} <small>${nomeAtr(p.atr)}</small><span class="so-leitor">${PROF[nivel][1]}</span></span>
        <b class="bonus" data-mostra="pericia:${p.id}"></b>
      </button></li>`;
  }).join('');
  return `
    <section class="cartao">
      <h2>Testes <small>${termo('prof', 'Proficiência')} <b data-mostra="prof"></b></small></h2>
      <div class="lt-atributos">${atributos}</div>
      <ul class="lt-pericias">${pericias}</ul>
      <p class="lt-passiva"><span>${termo('passiva', 'Percepção passiva')}</span><b data-mostra="passiva"></b></p>
    </section>`;
}

/** Condições para marcar sem sair da aba. Na Mesa o cartão completo já está no meio. */
function condicoes() {
  return `
    <details data-chave="lado-condicoes">
      <summary>Marcar condição</summary>
      <div class="tags condicoes">${CONDICOES.map((c) => `<button type="button" class="tag cond" data-acao="condicao" data-id="${c.id}" aria-pressed="${ficha.condicoes.includes(c.id)}">${c.nome}</button>`).join('')}</div>
    </details>`;
}

export function ladoEstado(aba) {
  const ajustePV = `
      <button class="botao fantasma largo botao-temp" data-acao="temp">+ PV temporários</button>
      <details data-chave="lado-pv">
        <summary>Ajustar valores</summary>
        <div class="grade-3">
          ${campo('pv.atual', { rotulo: 'Atual', tipo: 'number', rerender: true })}
          ${campo('pv.max', { rotulo: 'Máximo', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
          ${campo('pv.temp', { rotulo: 'Temporário', tipo: 'number', min: 0, modo: 'numeric', rerender: true })}
        </div>
      </details>`;
  // Recursos somem daqui na aba que já os mostra no meio; os espaços da aba Magias são só estes, com o ajuste.
  return `
    ${secaoMorte()}
    ${avisoCaido()}
    ${mesaPV(ajustePV)}
    ${mesaNumeros({ comTestes: false, extra: aba === 'mesa' ? '' : condicoes() })}
    ${aba === 'magias' ? cartaoEspacos() : mesaEspacos()}
    ${aba === 'combate' ? '' : mesaRecursos()}`;
}
