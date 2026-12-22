// Seletor de magias do SRD e do Livro do Jogador (por classe, nível e busca), o link de descrição
// e a inclusão de magias na ficha (também as de domínio e juramento).
import { CLASSES, novoUid, circuloMaximo, listaDaClasse } from '../regras.js';
import { toast } from '../interface.js';
import { ficha, salvarAgora } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { MAGIAS, naLista, ampliadaNaLista, subclasseDe, magiasDaSubclasse } from '../nucleo/catalogo.js';
import { $, $$, esc } from '../nucleo/utilidades.js';
import { anunciarContagem } from '../ui/anunciar.js';
import { calc, nomeClasse } from '../nucleo/calculos.js';
import { etiquetaPorId } from './etiquetas.js';
import { livroLigado } from '../nucleo/fontes.js';
import { linhaCriar } from '../proprio/marcas.js';

export const LINK_MAGIA_PADRAO = 'https://www.google.com/search?q={nome}+magia+D%26D+5e';

/** Link para a descrição de uma magia: o modelo da aba Ajuda, com {nome} e {en} trocados. */
export function linkMagia(nome, nomeEn = '') {
  const modelo = (ficha.ajuda.linkMagia || '').trim() || LINK_MAGIA_PADRAO;
  return modelo
    .replaceAll('{nome}', encodeURIComponent(nome))
    .replaceAll('{en}', encodeURIComponent(nomeEn || nome));
}

// Seletor de magias do SRD
let seletor = { classeUid: '', busca: '', nivel: 'todos' };

function magiasDisponiveis(c) {
  const lista = listaDaClasse(c);
  const max = c ? circuloMaximo(c) : 9;
  const daSub = new Set(magiasDaSubclasse(c).map((m) => m.id));
  return MAGIAS.filter((m) => ((!lista || naLista(m, lista)) && m.nivel <= max && livroLigado(m.fonte)) || daSub.has(m.id));
}

export function abrirSeletor(classeUid) {
  seletor = { classeUid, busca: '', nivel: 'todos' };
  const c = calc.classe(classeUid);
  const max = c ? circuloMaximo(c) : 9;
  $('#sel-titulo').textContent = c ? `Magias de ${nomeClasse(c)}` : 'Magias do SRD';
  $('#sel-sub').textContent = c
    ? (listaDaClasse(c)
      ? `Lista de ${nomeClasse({ classe: listaDaClasse(c) })}, até ${max === 0 ? 'truques' : `${max}º nível`}.`
      : `Sem lista própria no SRD: mostrando todas as magias até ${max}º nível.`)
    : 'Todas as magias.';
  $('#sel-busca').value = '';
  $('#sel-busca').placeholder = c && listaDaClasse(c)
    ? 'Buscar (também acha magias de outras listas)'
    : 'Buscar magia (português ou inglês)';
  desenharSeletor();
  $('#seletor').showModal();
}

function itemSeletor(m, jaTem, fora, daSub, lista) {
  const tem = jaTem.has(m.id);
  const extras = [m.conc ? 'Concentração' : '', m.ritual ? 'Ritual' : '', m.livro ? m.fonte || 'Livro do Jogador' : '', m.proprio ? 'Própria' : ''].filter(Boolean).join(' · ');
  const origem = daSub || (lista && ampliadaNaLista(m, lista) ? 'Lista ampliada: Caldeirão de Tasha' : '');
  const selo = origem ? `<small class="selo-sub">${esc(origem)}</small>` : '';
  return `
      <li class="sel-item ${fora ? 'fora-lista' : ''}">
        <div class="sel-texto">
          <b>${esc(m.nome)}</b>
          ${selo}
          ${fora ? `<small class="aviso-lista">Não é da lista base: ${esc(fora)}</small>` : ''}
          <small>${esc(m.escola)} · ${esc(m.tempo)} · ${esc(m.alcance)}${extras ? ` · ${extras}` : ''}</small>
          <button type="button" class="link" data-acao="info-srd" data-id="${m.id}">Ver descrição</button>
        </div>
        <button type="button" class="botao ${tem ? '' : 'destaque'}" data-acao="sel-adicionar" data-id="${m.id}" ${tem ? 'disabled' : ''} aria-label="${tem ? 'Já na ficha' : 'Adicionar'}: ${esc(m.nome)}">${tem ? '✓' : '+'}</button>
      </li>`;
}

/** Itens agrupados por nível, com um cabeçalho para cada nível. */
function listaPorNivel(magias, jaTem, fora, subs, lista) {
  let nivelAnterior = null;
  return magias.map((m) => {
    const cab = m.nivel !== nivelAnterior ? `<li class="subtitulo"><span>${m.nivel === 0 ? 'Truques' : `${m.nivel}º nível`}</span></li>` : '';
    nivelAnterior = m.nivel;
    return cab + itemSeletor(m, jaTem, fora ? fora(m) : '', subs?.get(m.id), lista);
  }).join('');
}

const NOMES_LISTA = Object.fromEntries(CLASSES.map((c) => [c.id, c.nome]));

export function desenharSeletor() {
  const c = calc.classe(seletor.classeUid);
  const disponiveis = magiasDisponiveis(c);
  const niveis = [...new Set(disponiveis.map((m) => m.nivel))];
  const busca = seletor.busca.trim().toLowerCase();
  const jaTem = new Set(ficha.magia.lista.filter((m) => m.classeUid === seletor.classeUid && m.srd).map((m) => m.srd));
  const confere = (m) => (seletor.nivel === 'todos' || String(m.nivel) === seletor.nivel)
    && (!busca || m.nome.toLowerCase().includes(busca) || m.en.toLowerCase().includes(busca) || (m.alt || '').toLowerCase().includes(busca));
  const filtradas = disponiveis.filter(confere);

  // Ao pesquisar, mostra também magias de outras listas (patronos, domínios, talentos...), até o círculo que a classe conjura.
  const lista = c ? listaDaClasse(c) : null;
  let outras = [];
  if (busca && lista) {
    const max = circuloMaximo(c);
    outras = MAGIAS.filter((m) => !naLista(m, lista) && m.nivel <= max && livroLigado(m.fonte) && confere(m) && !disponiveis.includes(m));
  }
  const sub = subclasseDe(c);
  const subs = new Map(magiasDaSubclasse(c).map((m) => [m.id, sub.tipoMagias === 'sempre' ? `${sub.nome} · sempre preparada` : `Lista expandida: ${sub.nome}`]));

  $('#sel-niveis').innerHTML = [['todos', 'Todos'], ...niveis.map((n) => [String(n), n === 0 ? 'Truques' : `${n}º`])]
    .map(([v, t]) => `<span class="tag todas" role="button" tabindex="0" data-acao="sel-nivel" data-nivel="${v}" aria-pressed="${seletor.nivel === v}">${t}</span>`).join('');

  const daClasse = listaPorNivel(filtradas, jaTem, null, subs, lista);
  const deFora = outras.length ? `
      <li class="sel-separador">
        <b>De outras listas</b>
        <small>Não fazem parte da lista base de ${esc(NOMES_LISTA[lista] || 'sua classe')}. Use se sua subclasse, raça ou talento der acesso a elas.</small>
      </li>
      ${listaPorNivel(outras, jaTem, (m) => m.classes.map((x) => NOMES_LISTA[x] || x).join(', ') || 'sem classe')}` : '';
  $('#sel-lista').innerHTML = ((daClasse + deFora) || '<li class="vazio">Nenhuma magia encontrada.</li>') + linhaCriar('magia', 'Criar magia própria');
}

/** Primeiras linhas das notas de uma magia do SRD: escola, tempo, alcance, componentes e duração. */
export function notasBaseMagia(s) {
  return [
    s.escola,
    `Tempo: ${s.tempo}`,
    `Alcance: ${s.alcance}`,
    s.comp ? `Componentes: ${s.comp}` : '',
    `Duração: ${s.duracao}`,
  ].filter(Boolean).join('\n');
}

/** Põe uma magia da lista na ficha, ligada à classe. */
export function incluirMagia(s, classeUid) {
  const c = calc.classe(classeUid);
  const sub = subclasseDe(c);
  const daSub = magiasDaSubclasse(c).some((m) => m.id === s.id);
  const sempre = daSub && sub.tipoMagias === 'sempre';
  const tags = [];
  if (s.ritual && etiquetaPorId('ritual')) tags.push('ritual');
  ficha.magia.lista.push({
    uid: novoUid(),
    srd: s.id,
    nomeEn: s.en,
    nome: s.nome,
    nivel: s.nivel,
    preparada: sempre,
    classeUid,
    oculta: false,
    tags,
    notas: [
      notasBaseMagia(s),
      daSub ? (sempre ? `${sub.nome}: sempre preparada, não conta no limite` : `Lista expandida: ${sub.nome}`) : '',
      s.livro ? `Fonte: ${s.fonte || 'Livro do Jogador'}` : '',
    ].filter(Boolean).join('\n'),
  });
}

function adicionarDoSRD(id) {
  const s = MAGIAS.find((m) => m.id === id);
  if (!s) return;
  incluirMagia(s, seletor.classeUid);
  salvarAgora(ficha);
  desenharSeletor();
  toast(`${s.nome} adicionada`, 'sucesso');
}

/** Magias de domínio/juramento que ainda faltam na ficha. */
export function magiasSempreFaltando(c) {
  const sub = subclasseDe(c);
  if (sub?.tipoMagias !== 'sempre') return [];
  const tem = new Set(ficha.magia.lista.filter((m) => m.classeUid === c.uid).map((m) => m.srd));
  return magiasDaSubclasse(c).filter((m) => !tem.has(m.id));
}

/** Texto digitado na busca do seletor. */
export function buscarNoSeletor(texto) {
  seletor.busca = texto;
  desenharSeletor();
  anunciarContagem($$('#sel-lista .sel-item').length);
}

// ---------- ações ----------

registrar('abrir-seletor', (alvo) => abrirSeletor(alvo.dataset.classe || ''));
registrar('sel-nivel', (alvo) => {
  seletor.nivel = alvo.dataset.nivel;
  desenharSeletor();
});
registrar('sel-adicionar', (alvo) => adicionarDoSRD(alvo.dataset.id));
