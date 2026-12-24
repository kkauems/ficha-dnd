// Passos opcionais do guia de criação que dependem do nível: subclasse, aumentos de atributo e magias.
// Funções puras (recebem o estado `g` do guia); as ações e a gravação na ficha ficam em guia-criacao.js.
import { MAGIAS, naLista } from '../nucleo/catalogo.js';
import { filtrarFontes } from '../nucleo/fontes.js';
import { SUBCLASSES, TERMO_SUBCLASSE } from '../dados/subclasses.js';
import { circuloMaximo, modificador, ATRIBUTOS, comSinal } from '../regras.js';
import { esc } from '../nucleo/utilidades.js';

const NIVEIS_ASI = { padrao: [4, 8, 12, 16, 19], guerreiro: [4, 6, 8, 12, 14, 16, 19], ladino: [4, 8, 10, 12, 16, 19] };

/** Nível em que a classe escolhe a subclasse (0 se o guia não tem subclasses dela). */
export function nivelSubclasse(classe) {
  const lista = SUBCLASSES[classe];
  if (!lista?.length) return 0;
  return Math.min(...lista[0].caracteristicas.map(([n]) => n));
}
export const subclassesDe = (classe) => filtrarFontes(SUBCLASSES[classe] || []);

/** Pontos de atributo (+2 por aumento) que o nível dá. */
export const pontosAumento = (classe, nivel) => 2 * (NIVEIS_ASI[classe] || NIVEIS_ASI.padrao).filter((n) => n <= nivel).length;

const degrau = (tabela, nivel) => tabela.reduce((q, [n, v]) => (nivel >= n ? v : q), 0);

/** Quantas magias a classe escolhe: { truques, magias, circulo, modo } (zeros se não há o que escolher). */
export function limitesMagia(dadosConj, classeRegras, nivel, modConj) {
  if (!dadosConj || !classeRegras) return { truques: 0, magias: 0, circulo: 0, modo: '' };
  // Bruxo: acima do 5º só pela Arcana Mística, fora das magias conhecidas.
  const circulo = Math.min(classeRegras.conj === 'pacto' ? 5 : 9, circuloMaximo({ nivel, conj: classeRegras.conj }));
  let magias = 0;
  if (circulo > 0) {
    if (dadosConj.modo === 'conhecidas') magias = dadosConj.conhecidas[nivel - 1] || 0;
    else if (dadosConj.modo === 'grimorio') magias = 6 + 2 * (nivel - 1);
    else magias = Math.max(1, modConj + Math.floor(nivel * dadosConj.fator));
  }
  return { truques: degrau(dadosConj.truques, nivel), magias, circulo, modo: dadosConj.modo };
}

const SUB_CONJURADORAS = ['cavaleiro-arcano', 'trapaceiro-arcano'];
/** Lista de magias do passo: Cavaleiro e Trapaceiro Arcano usam a de mago. */
export const listaDeMagias = (g) => (SUB_CONJURADORAS.includes(g.subclasse) ? 'mago' : g.classe);
/** Tabela de conjuração e regras da classe; as subclasses conjuradoras conjuram como um terço (INT). */
export function conjuracaoDe(g, classeRegras) {
  if (!SUB_CONJURADORAS.includes(g.subclasse)) return { id: g.classe, c: classeRegras };
  return { id: g.subclasse, c: { ...classeRegras, conj: 'terco', atrConj: 'int' } };
}

export const magiasDisponiveis = (classe, circulo) => filtrarFontes(MAGIAS).filter((m) => naLista(m, classe) && m.nivel <= circulo);

const tag = (acao, atr, ativo, texto) => `<button type="button" class="tag todas" data-acao="${acao}" ${atr} aria-pressed="${ativo}">${texto}</button>`;

export function htmlSubclasse(g, classeNome) {
  const lista = subclassesDe(g.classe);
  const s = lista.find((x) => x.id === g.subclasse);
  const feitas = s?.caracteristicas.filter(([n]) => n <= g.nivel) || [];
  return `<p class="dica">${esc(TERMO_SUBCLASSE[g.classe] || 'Subclasse')} de ${esc(classeNome)}. Pode pular e escolher depois na aba Ficha.</p>
    <div class="tags gc-lista">${lista.map((x) => tag('gc-subclasse', `data-id="${x.id}"`, x.id === g.subclasse, esc(x.nome))).join('')}</div>
    ${s ? `<div class="gc-info"><p class="dica">Características até o nível ${g.nivel}:</p><ul class="lista-simples">${feitas.map(([n, nome]) => `<li><small>${n}</small> ${esc(nome)}</li>`).join('')}</ul></div>` : ''}`;
}

export function htmlAumentos(g, valorSemAumento) {
  const total = pontosAumento(g.classe, g.nivel);
  const usados = Object.values(g.asi).reduce((s, v) => s + v, 0);
  return `<p class="dica">Pelo nível ${g.nivel} você tem <b>${total}</b> pontos de atributo (+2 em um, ou +1 em dois, por aumento), no máximo 20 em cada. Restam <b>${total - usados}</b>. Pode deixar para depois.</p>
    <div class="gc-atrs">${ATRIBUTOS.map((a) => {
      const v = valorSemAumento(a.id);
      return `<div class="campo"><span>${a.nome}</span>
        <div class="gc-passos"><button type="button" class="botao" data-acao="gc-asi" data-id="${a.id}" data-d="-1" aria-label="Diminuir ${a.nome}" ${g.asi[a.id] > 0 ? '' : 'disabled'}>−</button>
        <b>${v + g.asi[a.id]}</b>
        <button type="button" class="botao" data-acao="gc-asi" data-id="${a.id}" data-d="1" aria-label="Aumentar ${a.nome}" ${usados < total && v + g.asi[a.id] < 20 ? '' : 'disabled'}>+</button></div>
        <small>${comSinal(modificador(v + g.asi[a.id]))}${g.asi[a.id] ? ` (+${g.asi[a.id]} do nível)` : ''}</small></div>`;
    }).join('')}</div>`;
}

export function htmlMagias(g, lim) {
  const nTruques = g.magiasEsc.filter((id) => MAGIAS.find((m) => m.id === id)?.nivel === 0).length;
  const nMagias = g.magiasEsc.length - nTruques;
  const lista = magiasDisponiveis(listaDeMagias(g), lim.circulo).filter((m) => (g.circuloVer === 0 ? m.nivel === 0 : m.nivel === g.circuloVer));
  const abas = [...(lim.truques ? [0] : []), ...(lim.magias ? Array.from({ length: lim.circulo }, (_, i) => i + 1) : [])];
  const rotuloMagias = { conhecidas: 'conhecidas', grimorio: 'no grimório', preparadas: 'preparadas' }[lim.modo];
  return `<p class="dica">${lim.truques ? `Truques: <b>${nTruques}/${lim.truques}</b>. ` : ''}${lim.magias ? `Magias ${rotuloMagias}: <b>${nMagias}/${lim.magias}</b>. ` : ''}Pode pular e escolher depois na aba Magias.</p>
    <div class="tags gc-lista">${abas.map((c) => tag('gc-circulo', `data-n="${c}"`, c === g.circuloVer, c === 0 ? 'Truques' : `${c}º círculo`)).join('')}</div>
    <div class="tags gc-lista">${lista.map((m) => tag('gc-magia', `data-id="${m.id}"`, g.magiasEsc.includes(m.id), esc(m.nome))).join('')}</div>`;
}

/** Pode marcar mais uma magia deste nível (truque ou magia) sem passar do limite? */
export function cabeMagia(g, lim, id) {
  const m = MAGIAS.find((x) => x.id === id);
  if (!m) return false;
  const nTruques = g.magiasEsc.filter((x) => MAGIAS.find((y) => y.id === x)?.nivel === 0).length;
  return m.nivel === 0 ? nTruques < lim.truques : g.magiasEsc.length - nTruques < lim.magias;
}

const ARMADURAS = { 'Armadura de couro': [11, null], 'Armadura de couro batido': [12, null], 'Cota de escamas': [14, 2], 'Cota de malha': [16, 0] }; // [base, máximo do mod DES (null = sem limite)]

/** CA inicial: armadura e escudo do kit (se o equipamento for adicionado) ou, sem armadura, 10 + DES (bárbaro soma CON, monge soma SAB). */
export function calcularCA(classe, equip, mod, subclasse = '', caRaca = 10) {
  const nomes = (equip || []).map(([n]) => n);
  const armadura = nomes.find((n) => n in ARMADURAS);
  const escudo = nomes.some((n) => n === 'Escudo' || n === 'Escudo de madeira') ? 2 : 0;
  if (armadura) {
    const [base, maxDes] = ARMADURAS[armadura];
    return base + (maxDes === null ? mod.des : Math.min(maxDes, mod.des)) + escudo;
  }
  const extra = classe === 'barbaro' ? mod.con : classe === 'monge' ? mod.sab : 0;
  // Resiliência Dracônica: sem armadura, a CA parte de 13.
  // `caRaca`: casco ou carapaça de raça (Autognomo, Thri-kreen), que também só vale sem armadura.
  const base = Math.max(caRaca, classe === 'feiticeiro' && subclasse === 'draconica' ? 13 : 10);
  return base + mod.des + extra + escudo;
}
