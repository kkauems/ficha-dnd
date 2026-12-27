// O que a janela "Confira a ficha" mostra (js/importar/conferir.js). Tudo o que veio do PDF passa por esc().
import { ATRIBUTOS, PERICIAS, CLASSES, RACAS } from '../regras.js';
import { SUBCLASSES } from '../dados/subclasses.js';
import { esc } from '../nucleo/utilidades.js';
import { sinal } from '../nucleo/sinais.js';
import { magiaConhecida } from './rascunho.js';

export const NOMES_FALTAS = { nome: 'Nome', 'classes.0.classe': 'Classe', 'classes.0.nivel': 'Nível', raca: 'Raça', antecedente: 'Antecedente',
  ...Object.fromEntries(ATRIBUTOS.map((a) => [`atr.${a.id}`, a.nome])), 'pv.max': 'PV máximo', ca: 'CA', deslocamento: 'Deslocamento' };

const campo = (r, rotulo, caminho, valor, { numero = false, min = 0, max = 999, lista = '' } = {}) => {
  const falta = r.faltas.has(caminho);
  return `<label class="campo"><span>${rotulo}</span>
    <input data-cf="${caminho}" ${numero ? `type="number" inputmode="numeric" min="${min}" max="${max}"` : 'type="text" maxlength="100"'} value="${falta ? '' : esc(valor)}" ${lista ? `list="${lista}"` : ''} autocomplete="off"></label>`;
};
const escolha = (rotulo, caminho, atual, opcoes) => `<label class="campo"><span>${rotulo}</span><select data-cf="${caminho}">${opcoes.map(([v, t]) =>
  `<option value="${esc(v)}" ${v === (atual || '') ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const grupo = (chave, titulo, html, { aberto = false, resumo = '' } = {}) => `
  <details class="pp-grupo" data-cf-grupo="${chave}" ${aberto ? 'open' : ''}>
    <summary>${titulo}${resumo !== '' ? ` <small>${resumo}</small>` : ''}</summary>
    <div class="pp-grupo-corpo">${html}</div>
  </details>`;

/** O que faltou, como atalhos para o campo. */
export function htmlFaltas(r) {
  const ids = Object.keys(NOMES_FALTAS).filter((k) => r.faltas.has(k));
  if (!ids.length) return '';
  return `<p class="dica">Não encontrei no PDF:</p>
    <div class="tags">${ids.map((k) => `<button type="button" class="tag todas aviso" data-acao="cf-ir" data-campo-cf="${k}">${NOMES_FALTAS[k]}</button>`).join('')}</div>`;
}

function htmlClasse(r, c, i) {
  const subs = SUBCLASSES[c.classe] || [];
  const semClasse = c.nome && !c.classe ? c.nome : 'Escolha a classe';
  return `<div class="grade-2">
      ${escolha('Classe', `classes.${i}.classe`, c.classe, [['', semClasse], ...CLASSES.filter((x) => x.id !== 'outra').map((x) => [x.id, x.nome])])}
      ${campo(r, 'Nível', `classes.${i}.nivel`, c.nivel, { numero: true, min: 1, max: 20 })}
    </div>
    ${subs.length ? escolha('Subclasse', `classes.${i}.subclasse`, c.subclasse, [['', 'Nenhuma ainda'], ...subs.map((s) => [s.id, s.nome]), ...(c.subclasse === 'outra' ? [['outra', c.subclasseNome]] : [])]) : ''}`;
}

const PALAVRA = ['', 'proficiente', 'especialista'];
export function htmlProficiencias(r) {
  const f = r.ficha;
  const tag = (tipo, x, nivel) => `<button type="button" class="tag todas" data-acao="cf-prof" data-tipo="${tipo}" data-id="${x.id}" aria-pressed="${nivel > 0}"><span>${x.nome}</span>${
    nivel === 2 ? ' <small>especialista</small>' : ''}${nivel ? sinal(PALAVRA[nivel]) : ''}</button>`;
  return `<div class="campo" role="group" aria-label="Testes de resistência"><span>Testes de resistência</span>
      <div class="tags">${ATRIBUTOS.map((a) => tag('resist', a, f.resist[a.id] ? 1 : 0)).join('')}</div></div>
    <div class="campo" role="group" aria-label="Perícias"><span>Perícias</span>
      <div class="tags">${PERICIAS.map((p) => tag('pericias', p, Number(f.pericias[p.id]) || 0)).join('')}</div></div>
    <p class="dica">Tocar duas vezes numa perícia marca especialista.</p>`;
}

const detalhe = {
  ataques: (a) => a.descricao,
  magias: (m) => [m.nivel ? `${m.nivel}º círculo` : 'Truque', !magiaConhecida(m) && 'fora da lista do app'].filter(Boolean).join(' · '),
  inventario: (i) => (i.qtd > 1 ? `${i.qtd} unidades` : ''),
  caracteristicas: (c) => (c.descricao.length > 90 ? `${c.descricao.slice(0, 90).trim()}…` : c.descricao),
};
const daLista = (r, chave) => (chave === 'magias' ? r.ficha.magia.lista : r.ficha[chave]);
export const contagem = (r, chave) => { const n = daLista(r, chave).length; return r.fora[chave].size ? `${n - r.fora[chave].size} de ${n}` : `${n}`; };

function htmlLista(r, chave, titulo) {
  const itens = daLista(r, chave);
  if (!itens.length) return '';
  return grupo(chave, titulo, itens.map((x, i) => `
    <label class="marcador"><input type="checkbox" data-cf="fora.${chave}.${i}" ${r.fora[chave].has(i) ? '' : 'checked'}>
      <span class="cf-item"><b data-sem-traducao>${esc(x.nome)}</b>${detalhe[chave](x) ? `<small ${chave === 'magias' || chave === 'inventario' ? '' : 'data-sem-traducao'}>${esc(detalhe[chave](x))}</small>` : ''}</span></label>`).join(''),
  { resumo: contagem(r, chave) });
}

export function htmlConferencia(r) {
  const f = r.ficha;
  return `
    <div id="cf-faltas">${htmlFaltas(r)}</div>
    ${r.avisos.map((a) => `<p class="dica">${esc(a)}</p>`).join('')}
    ${campo(r, 'Nome', 'nome', f.nome)}
    ${f.classes.map((c, i) => htmlClasse(r, c, i)).join('')}
    <div class="grade-2">${campo(r, 'Raça', 'raca', f.raca, { lista: 'cf-racas' })}${campo(r, 'Antecedente', 'antecedente', f.antecedente)}</div>
    <datalist id="cf-racas">${RACAS.filter((x) => x.id !== 'outra').map((x) => `<option value="${esc(x.nome)}"></option>`).join('')}</datalist>
    <h3 class="pers-secao">Atributos</h3>
    <div class="pp-atributos">${ATRIBUTOS.map((a) => campo(r, a.sigla, `atr.${a.id}`, f.atr[a.id], { numero: true, min: 1, max: 30 })).join('')}</div>
    <h3 class="pers-secao">Combate</h3>
    <div class="grade-2">
      ${campo(r, 'PV máximo', 'pv.max', f.pv.max, { numero: true, min: 1 })}
      ${campo(r, 'PV atual', 'pv.atual', r.pvAtualLido ? f.pv.atual : '', { numero: true })}
      ${campo(r, 'CA', 'ca', f.ca, { numero: true, min: 1, max: 40 })}
      ${campo(r, 'Deslocamento', 'deslocamento', f.deslocamento)}
    </div>
    ${grupo('proficiencias', 'Proficiências', `<div id="cf-prof">${htmlProficiencias(r)}</div>`, { aberto: true })}
    ${htmlLista(r, 'ataques', 'Ataques')}${htmlLista(r, 'magias', 'Magias')}${htmlLista(r, 'inventario', 'Equipamento')}${htmlLista(r, 'caracteristicas', 'Características')}`;
}
