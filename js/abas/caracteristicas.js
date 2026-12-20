// Aba Características: as automáticas da raça, classe e subclasse (com anotações) e as suas.
// As escolhas (invocações, metamagia, estilos...) ficam em escolhas.js.
import { racaPorId, classePorId } from '../regras.js';
import { CARACTERISTICAS_SRD } from '../dados/carregar.js';
import { SUBCLASSES } from '../dados/subclasses.js';
import { ficha, salvar } from '../nucleo/estado.js';
import { subclasseDe } from '../nucleo/catalogo.js';
import { nomeClasse } from '../nucleo/calculos.js';
import { esc } from '../nucleo/utilidades.js';
import { campo, ordenavel, selecao } from '../nucleo/campos.js';
import { blocoEscolhas, gruposDaRaca, gruposDaClasse } from './escolhas.js';
import { itemHab, barraFiltroHab, filtroHab } from './habilidades-lista.js';
import { infoHabilidade, passaFiltroHab, TIPOS_HAB } from '../nucleo/habilidades.js';

/** Características da classe (SRD) e da subclasse até o nível: [nível, nome, éDaSubclasse]. */
export function listaCaracteristicas(c) {
  const sub = subclasseDe(c);
  const nivel = Number(c.nivel) || 0;
  // Com a subclasse escolhida, os itens genéricos "Característica do ..." dão lugar às dela.
  const base = (CARACTERISTICAS_SRD[c.classe] || [])
    .filter(([n, nome]) => n <= nivel && !(sub && /^Característica d/.test(nome)))
    .map(([n, nome]) => [n, nome, false]);
  const daSub = (sub?.caracteristicas || []).filter(([n]) => n <= nivel).map(([n, nome]) => [n, nome, true]);
  return [...base, ...daSub].sort((a, b) => a[0] - b[0]);
}

export function caracteristicasClasse(c) {
  const sub = subclasseDe(c);
  const lista = listaCaracteristicas(c);
  if (!lista.length) return '';
  return `
    <div class="campo"><span>Características até o nível ${esc(c.nivel)}${sub ? ` (em dourado: ${esc(sub.nome)})` : ''}</span>
      <ul class="lista-caracteristicas">${lista.map(([n, nome, ehSub]) => `<li class="${ehSub ? 'da-sub' : ''}"><small>${n}</small>${esc(nome)}</li>`).join('')}</ul>
    </div>`;
}

export const chaveCarac = (...partes) => partes.join('|').toLowerCase().replace(/"/g, '');
export function abaCaracteristicas() {
  const blocos = [];
  const tipos = [];
  const r = racaPorId(ficha.racaId);
  if (r) r.tracos.forEach((tr) => tipos.push(infoHabilidade(tr).tipo));
  if (r && (r.tracos.length || gruposDaRaca().length)) {
    const itens = r.tracos.map((t) => itemHab(chaveCarac('raca', r.id, t), null, t, r.nome, false)).join('');
    if (itens || !filtroHab) blocos.push(`
      <section class="cartao">
        <h2>${esc(r.nome)} <small>Raça</small></h2>
        ${filtroHab ? '' : blocoEscolhas(gruposDaRaca(), null)}
        <ul class="lista-carac">${itens}</ul>
      </section>`);
  }
  for (const c of ficha.classes) {
    const lista = listaCaracteristicas(c);
    if (!lista.length) continue;
    lista.forEach(([, nome]) => tipos.push(infoHabilidade(nome).tipo));
    const base = classePorId(c.classe);
    const sub = subclasseDe(c);
    const nomeSub = sub?.nome || (c.subclasse === 'outra' || !SUBCLASSES[c.classe] ? c.subclasseNome : '');
    const itens = lista.map(([n, nome, ehSub]) =>
      itemHab(chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? sub.id : '', nome), n, nome, ehSub ? sub.nome : (base?.nome || ''), ehSub)).join('');
    if (itens || !filtroHab) blocos.push(`
      <section class="cartao">
        <h2>${esc(nomeClasse(c))} ${esc(c.nivel)} <small>${esc(nomeSub || 'Classe')}</small></h2>
        ${filtroHab ? '' : blocoEscolhas(gruposDaClasse(c), c)}
        <ul class="lista-carac">${itens}</ul>
        ${sub ? '' : (SUBCLASSES[c.classe] ? '<p class="dica abaixo">Escolha a subclasse na aba Ficha para ver as características dela.</p>' : '')}
      </section>`);
  }

  ficha.caracteristicas.forEach((x) => tipos.push(x.tipo || 'P'));
  const suas = ficha.caracteristicas.map((x, i) => !passaFiltroHab(x.tipo || 'P', filtroHab) ? '' : `
    <li class="carac-sua">
      <div class="ataque-topo">
        ${campo(`caracteristicas.${i}.nome`, { placeholder: 'Nome (ex.: Talento Sortudo)', classe: 'largo' })}
        <button class="icone perigo" data-acao="remover" data-lista="caracteristicas" data-i="${i}" aria-label="Remover">✕</button>
      </div>
      ${campo(`caracteristicas.${i}.origem`, { placeholder: 'Origem (talento, item, antecedente...)' })}
      ${selecao(`caracteristicas.${i}.tipo`, Object.entries(TIPOS_HAB), { rotulo: 'Tipo', rerender: true })}
      <textarea data-campo="caracteristicas.${i}.descricao" rows="2" placeholder="O que faz">${esc(x.descricao)}</textarea>
    </li>`).join('');

  return `
    ${barraFiltroHab(tipos)}
    ${blocos.join('') || '<p class="dica fora">Escolha a raça e a classe na aba Ficha para ver as características automáticas.</p>'}
    <section class="cartao">
      <h2>Suas características e talentos</h2>
      ${ordenavel('caracteristicas', `<ul class="lista-carac-suas">${suas || '<li class="vazio">Talentos, dons, traços de antecedente, itens...</li>'}</ul>`)}
      <button class="botao largo" data-acao="adicionar" data-lista="caracteristicas">+ Adicionar característica</button>
    </section>
    <p class="dica fora">Toque numa característica automática para escrever o que ela faz. As anotações ficam salvas mesmo se você mudar de nível.</p>`;
}

/** Edição da anotação de uma característica automática. Devolve true se o campo era uma. */
export function editarNotaCarac(el) {
  if (el.dataset?.notaCarac === undefined) return false;
  const chave = el.dataset.notaCarac;
  const v = el.value;
  if (v.trim()) ficha.notasCarac[chave] = v;
  else Reflect.deleteProperty(ficha.notasCarac, chave);
  salvar(ficha);
  return true;
}
