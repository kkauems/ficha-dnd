// Aba Características: as automáticas da raça, classe e subclasse (com anotações) e as suas.
// As escolhas (invocações, metamagia, estilos...) ficam em escolhas.js.
import { racaPorId, classePorId } from '../regras.js';
import { CARACTERISTICAS_SRD } from '../dados/carregar.js';
import { SUBCLASSES } from '../dados/subclasses.js';
import { ficha, salvar } from '../nucleo/estado.js';
import { subclasseDe } from '../nucleo/catalogo.js';
import { nomeClasse } from '../nucleo/calculos.js';
import { livroLigado } from '../nucleo/fontes.js';
import { opcionaisDaClasse, foiTrocada } from '../nucleo/opcionais.js';
import { esc } from '../nucleo/utilidades.js';
import { campo, texto, ordenavel, selecao } from '../nucleo/campos.js';
import { blocoEscolhas, gruposDaRaca, gruposDaClasse, gruposGerais } from './escolhas.js';
import { itemHab, listaHab, barraFiltroHab, filtroHab } from './habilidades-lista.js';
import { linha, juntar, leitura, maisCampos, fimDetalhe, excluirDaLista, adicionar, vazio, botaoVazio } from '../nucleo/linha.js';
import { usosHab, usoNaLinha, ajusteUsosHab } from './habilidades-usos.js';
import { cartaoTalentos } from './talentos.js';
import { infoHabilidade, passaFiltroHab, TIPOS_HAB } from '../nucleo/habilidades.js';

/** Características da classe (SRD) e da subclasse até o nível: [nível, nome, éDaSubclasse]. */
export function listaCaracteristicas(c) {
  const sub = subclasseDe(c);
  const nivel = Number(c.nivel) || 0;
  // Com a subclasse escolhida, os itens genéricos "Característica do ..." dão lugar às dela.
  const base = (CARACTERISTICAS_SRD[c.classe] || [])
    .filter(([n, nome, fonte]) => n <= nivel && !(sub && /^Característica d/.test(nome)) && livroLigado(fonte) && !foiTrocada(c, nome))
    .map(([n, nome]) => [n, nome, false]);
  const daSub = (sub?.caracteristicas || []).filter(([n, nome]) => n <= nivel && !foiTrocada(c, nome)).map(([n, nome]) => [n, nome, true]);
  return [...base, ...opcionaisDaClasse(c).map(([n, nome]) => [n, nome, false]), ...daSub].sort((a, b) => a[0] - b[0]);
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
    const itens = listaHab(`hab-raca`, r.tracos.map((t) => itemHab(chaveCarac('raca', r.id, t), null, t, r.nome, false)));
    if (itens || !filtroHab) blocos.push(`
      <section class="cartao">
        <h2>${esc(r.nome)} <small>Raça</small></h2>
        ${filtroHab ? '' : blocoEscolhas(gruposDaRaca(), null)}
        <ul class="lista">${itens}</ul>
      </section>`);
  }
  for (const c of ficha.classes) {
    const lista = listaCaracteristicas(c);
    if (!lista.length) continue;
    lista.forEach(([, nome]) => tipos.push(infoHabilidade(nome).tipo));
    const base = classePorId(c.classe);
    const sub = subclasseDe(c);
    const nomeSub = sub?.nome || (c.subclasse === 'outra' || !SUBCLASSES[c.classe] ? c.subclasseNome : '');
    const itens = listaHab(`hab-${c.uid}`, lista.map(([n, nome, ehSub]) =>
      itemHab(chaveCarac(ehSub ? 'sub' : 'classe', c.classe, ehSub ? sub.id : '', nome), n, nome, ehSub ? sub.nome : (base?.nome || ''), ehSub, c.uid)));
    if (itens || !filtroHab) blocos.push(`
      <section class="cartao">
        <h2>${esc(nomeClasse(c))} ${esc(c.nivel)} <small>${esc(nomeSub || 'Classe')}</small></h2>
        ${filtroHab ? '' : blocoEscolhas(gruposDaClasse(c), c)}
        <ul class="lista">${itens}</ul>
        ${sub ? '' : (SUBCLASSES[c.classe] ? '<p class="dica abaixo">Escolha a subclasse na aba Ficha para ver as características dela.</p>' : '')}
      </section>`);
  }

  ficha.caracteristicas.forEach((x) => tipos.push(x.tipo || 'P'));
  const suas = ficha.caracteristicas.map((x, i) => {
    if (!passaFiltroHab(x.tipo || 'P', filtroHab)) return '';
    const uso = usoNaLinha(x.uid, x.nome || '', '');
    return linha({
      chave: `sua-${x.uid}`, nome: esc(x.nome || 'Característica sem nome'), digitado: Boolean(x.nome),
      apoio: juntar(esc(TIPOS_HAB[x.tipo || 'P']), x.origem ? `<span data-sem-traducao>${esc(x.origem)}</span>` : '', uso.apoio),
      acoes: uso.acao,
      corpo: `
        ${leitura(x.descricao)}
        ${usosHab(x.uid, x.nome || '', null, x.origem || '', '', true)}
        ${maisCampos(`mais-sua-${x.uid}`, 'Editar característica', `
          ${campo(`caracteristicas.${i}.nome`, { rotulo: 'Nome', placeholder: 'Talento Sortudo', rerender: true })}
          ${selecao(`caracteristicas.${i}.tipo`, Object.entries(TIPOS_HAB), { rotulo: 'Tipo', rerender: true })}
          ${campo(`caracteristicas.${i}.origem`, { rotulo: 'Origem', placeholder: 'talento, item, antecedente...', rerender: true })}
          ${texto(`caracteristicas.${i}.descricao`, 'O que faz', 3).replace('<textarea', '<textarea data-rerender')}
          ${ajusteUsosHab(x.uid, x.nome, '')}`, !x.nome)}
        ${fimDetalhe(x.nome ? `<a href="https://www.google.com/search?q=${encodeURIComponent(`${x.nome} D&D 5e`)}" target="_blank" rel="noopener">Buscar descrição ↗</a>` : '',
          excluirDaLista('caracteristicas', i, 'Excluir característica'))}`,
    });
  }).join('');
  const nova = 'data-acao="adicionar" data-lista="caracteristicas"';

  return `
    ${barraFiltroHab(tipos)}
    ${blocos.join('') || (filtroHab ? '' : `<section class="cartao"><h2>Raça e classe</h2>${vazio('Com a raça e a classe escolhidas, as características delas aparecem aqui.', botaoVazio('data-aba="ficha"', 'Escolher raça e classe'))}</section>`)}
    ${gruposGerais().length ? `<section class="cartao"><h2>Presentes Sombrios <small>Guia de Van Richten</small></h2>
      <p class="dica">Dados pelo mestre em histórias de horror: poderes com um preço.</p>${blocoEscolhas(gruposGerais(), null)}</section>` : ''}
    ${cartaoTalentos()}
    <section class="cartao">
      <h2>Suas características <small>${ficha.caracteristicas.length || ''}</small>${adicionar(nova, 'característica')}</h2>
      ${ordenavel('caracteristicas', suas ? `<ul class="lista">${suas}</ul>`
        : ficha.caracteristicas.length ? vazio('Nenhuma deste tipo.') : vazio('Dons, traços de antecedente, itens: o que não está acima.', botaoVazio(nova, 'Adicionar característica')))}
    </section>`;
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
