// Aba Características: as automáticas da raça, classe e subclasse (com anotações) e as suas.
// As escolhas (invocações, metamagia, estilos...) ficam em escolhas.js.
import { racaPorId, classePorId } from '../regras.js';
import { CARACTERISTICAS_SRD } from '../dados/carregar.js';
import { SUBCLASSES } from '../dados/subclasses.js';
import { ficha, salvar } from '../nucleo/estado.js';
import { subclasseDe } from '../nucleo/catalogo.js';
import { nomeClasse } from '../nucleo/calculos.js';
import { esc } from '../nucleo/utilidades.js';
import { campo, ordenavel } from '../nucleo/campos.js';
import { blocoEscolhas, gruposDaRaca, gruposDaClasse } from './escolhas.js';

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
const linkCaracteristica = (nome, contexto) =>
  `https://www.google.com/search?q=${encodeURIComponent(`${nome.replace(/\s*\(.*\)$/, '')} ${contexto} D&D 5e`)}`;

function itemAuto(chave, nivel, nome, contexto, ehSub) {
  const nota = ficha.notasCarac[chave] || '';
  return `
    <li class="carac ${ehSub ? 'da-sub' : ''}">
      <details data-chave="carac-${esc(chave)}">
        <summary>${nivel !== null ? `<small class="carac-nivel">${nivel}</small>` : ''}<span class="carac-nome">${esc(nome)}</span>${nota ? '<span class="carac-tem-nota" aria-label="tem anotação">✎</span>' : ''}</summary>
        <label class="campo"><span>Sua anotação (o que faz, usos, detalhes)</span>
          <textarea data-nota-carac="${esc(chave)}" rows="3">${esc(nota)}</textarea></label>
        <a href="${esc(linkCaracteristica(nome, contexto))}" target="_blank" rel="noopener">Buscar descrição ↗</a>
      </details>
      ${nota ? `<p class="carac-nota">${esc(nota)}</p>` : ''}
    </li>`;
}

export function abaCaracteristicas() {
  const blocos = [];
  const r = racaPorId(ficha.racaId);
  if (r && (r.tracos.length || gruposDaRaca().length)) {
    blocos.push(`
      <section class="cartao">
        <h2>${esc(r.nome)} <small>Raça</small></h2>
        ${blocoEscolhas(gruposDaRaca(), null)}
        <ul class="lista-carac">${r.tracos.map((t) => itemAuto(chaveCarac('raca', r.id, t), null, t, r.nome, false)).join('')}</ul>
      </section>`);
  }
  for (const c of ficha.classes) {
    const lista = listaCaracteristicas(c);
    if (!lista.length) continue;
    const base = classePorId(c.classe);
    const sub = subclasseDe(c);
    const nomeSub = sub?.nome || (c.subclasse === 'outra' || !SUBCLASSES[c.classe] ? c.subclasseNome : '');
    blocos.push(`
      <section class="cartao">
        <h2>${esc(nomeClasse(c))} ${esc(c.nivel)} <small>${esc(nomeSub || 'Classe')}</small></h2>
        ${blocoEscolhas(gruposDaClasse(c), c)}
        <ul class="lista-carac">${lista.map(([n, nome, ehSub]) =>
          itemAuto(chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? sub.id : '', nome), n, nome, ehSub ? sub.nome : (base?.nome || ''), ehSub)).join('')}</ul>
        ${sub ? '' : (SUBCLASSES[c.classe] ? '<p class="dica abaixo">Escolha a subclasse na aba Ficha para ver as características dela.</p>' : '')}
      </section>`);
  }

  const suas = ficha.caracteristicas.map((x, i) => `
    <li class="carac-sua">
      <div class="ataque-topo">
        ${campo(`caracteristicas.${i}.nome`, { placeholder: 'Nome (ex.: Talento Sortudo)', classe: 'largo' })}
        <button class="icone perigo" data-acao="remover" data-lista="caracteristicas" data-i="${i}" aria-label="Remover">✕</button>
      </div>
      ${campo(`caracteristicas.${i}.origem`, { placeholder: 'Origem (talento, item, antecedente...)' })}
      <textarea data-campo="caracteristicas.${i}.descricao" rows="2" placeholder="O que faz">${esc(x.descricao)}</textarea>
    </li>`).join('');

  return `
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
