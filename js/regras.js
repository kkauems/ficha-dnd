// Regras e dados de D&D 5e (SRD 5.1) usados pela ficha.
// As tabelas (classes, raças, espaços de magia, condições, exaustão, Fonte de Magia) ficam em data/regras.json.

import { carregarDados } from './dados/carregar.js';

const T = await carregarDados('regras');
const T_LIVROS = await carregarDados('racas-livros');

export const ATRIBUTOS = [
  { id: 'for', sigla: 'FOR', nome: 'Força' },
  { id: 'des', sigla: 'DES', nome: 'Destreza' },
  { id: 'con', sigla: 'CON', nome: 'Constituição' },
  { id: 'int', sigla: 'INT', nome: 'Inteligência' },
  { id: 'sab', sigla: 'SAB', nome: 'Sabedoria' },
  { id: 'car', sigla: 'CAR', nome: 'Carisma' },
];

export const PERICIAS = [
  { id: 'acrobacia', nome: 'Acrobacia', atr: 'des' },
  { id: 'adestrar', nome: 'Adestrar Animais', atr: 'sab' },
  { id: 'arcanismo', nome: 'Arcanismo', atr: 'int' },
  { id: 'atletismo', nome: 'Atletismo', atr: 'for' },
  { id: 'atuacao', nome: 'Atuação', atr: 'car' },
  { id: 'enganacao', nome: 'Enganação', atr: 'car' },
  { id: 'furtividade', nome: 'Furtividade', atr: 'des' },
  { id: 'historia', nome: 'História', atr: 'int' },
  { id: 'intimidacao', nome: 'Intimidação', atr: 'car' },
  { id: 'intuicao', nome: 'Intuição', atr: 'sab' },
  { id: 'investigacao', nome: 'Investigação', atr: 'int' },
  { id: 'medicina', nome: 'Medicina', atr: 'sab' },
  { id: 'natureza', nome: 'Natureza', atr: 'int' },
  { id: 'percepcao', nome: 'Percepção', atr: 'sab' },
  { id: 'persuasao', nome: 'Persuasão', atr: 'car' },
  { id: 'prestidigitacao', nome: 'Prestidigitação', atr: 'des' },
  { id: 'religiao', nome: 'Religião', atr: 'int' },
  { id: 'sobrevivencia', nome: 'Sobrevivência', atr: 'sab' },
];

export const MOEDAS = [
  { id: 'pc', nome: 'PC', titulo: 'Peças de cobre' },
  { id: 'pp', nome: 'PP', titulo: 'Peças de prata' },
  { id: 'pe', nome: 'PE', titulo: 'Peças de electro' },
  { id: 'po', nome: 'PO', titulo: 'Peças de ouro' },
  { id: 'pl', nome: 'PL', titulo: 'Peças de platina' },
];

export const DADOS_VIDA = ['d6', 'd8', 'd10', 'd12'];

/**
 * Tipos de conjuração para a regra de multiclasse (Livro do Jogador 2014).
 * completa: Bardo, Clérigo, Druida, Feiticeiro, Mago
 * meia: Paladino, Patrulheiro (arredonda para baixo)
 * meia-cima: Artífice (arredonda para cima)
 * terco: Cavaleiro Arcano, Trapaceiro Arcano
 * pacto: Bruxo (espaços de pacto separados)
 */
export const TIPOS_CONJURACAO = [
  ['nenhuma', 'Não conjura'],
  ['completa', 'Conjurador completo'],
  ['meia', 'Meio conjurador (Paladino, Patrulheiro)'],
  ['meia-cima', 'Meio conjurador (Artífice)'],
  ['terco', '1/3 (Cavaleiro Arcano, Trapaceiro Arcano)'],
  ['pacto', 'Magia de pacto (Bruxo)'],
];

/** Classes; resist (testes de resistência da classe) vai para RESISTENCIAS_CLASSE. */
export const CLASSES = T.classes.map(({ resist, ...c }) => c);

export const classePorId = (id) => CLASSES.find((c) => c.id === id);

/** Espaços de magia por nível de conjurador (1-20), do 1º ao 9º círculo. */
const TABELA_ESPACOS = T.espacos;

const nivelValido = (n) => Math.min(20, Math.max(0, Math.floor(Number(n) || 0)));

/**
 * Nível de conjurador para os espaços compartilhados.
 * Uma única classe conjuradora usa a própria tabela; várias usam a regra de multiclasse.
 */
function nivelConjurador1({ conj, nivel }) {
  const n = nivelValido(nivel);
  if (conj === 'completa') return n;
  if (conj === 'meia') return n >= 2 ? Math.ceil(n / 2) : 0;
  if (conj === 'meia-cima') return Math.ceil(n / 2);
  return n >= 3 ? Math.ceil(n / 3) : 0;
}

export function nivelConjurador(classes) {
  const conj = classes.filter((c) => ['completa', 'meia', 'meia-cima', 'terco'].includes(c.conj));
  // Paladino 1 ou Cavaleiro Arcano 2 ainda não conjuram: não mudam a conta de quem já conjura.
  const conjuram = conj.filter((c) => nivelValido(c.nivel) >= ({ meia: 2, terco: 3 }[c.conj] || 1));
  if (conjuram.length === 1) return nivelConjurador1(conjuram[0]);
  if (conj.length === 1) {
    return nivelConjurador1(conj[0]);
  }
  let total = 0;
  for (const c of conj) {
    const n = nivelValido(c.nivel);
    if (c.conj === 'completa') total += n;
    else if (c.conj === 'meia') total += Math.floor(n / 2);
    else if (c.conj === 'meia-cima') total += Math.ceil(n / 2);
    else if (c.conj === 'terco') total += Math.floor(n / 3);
  }
  return Math.min(20, total);
}

/** Lista com 9 totais de espaços (1º ao 9º círculo) para um nível de conjurador. */
export function espacosPorNivel(nivel) {
  const linha = TABELA_ESPACOS[nivelValido(nivel)] || [];
  return Array.from({ length: 9 }, (_, i) => linha[i] || 0);
}

/** Espaços de magia de pacto do Bruxo: quantidade e círculo. */
export function espacosPacto(nivelBruxo) {
  const n = nivelValido(nivelBruxo);
  if (n === 0) return { total: 0, circulo: 0 };
  const total = n === 1 ? 1 : n <= 10 ? 2 : n <= 16 ? 3 : 4;
  const circulo = Math.min(5, Math.ceil(n / 2));
  return { total, circulo };
}

export const ETIQUETAS_PADRAO = [
  { id: 'combate', nome: 'Combate', cor: '#e5675b' },
  { id: 'cura', nome: 'Cura', cor: '#5cc28a' },
  { id: 'controle', nome: 'Controle', cor: '#b78cff' },
  { id: 'utilidade', nome: 'Utilidade', cor: '#5aa9e6' },
  { id: 'reacao', nome: 'Reação', cor: '#f0a64a' },
  { id: 'ritual', nome: 'Ritual', cor: '#c9c3d3' },
];

/** Bônus de um item mágico ainda sem nada (o modelo está em js/nucleo/calculos.js, catDoItem). */
export const bonusVazio = () => ({ ca: 0, ataque: '', dano: '', resist: '', desloc: 0, ataqueMagia: 0, cdMagia: 0, alcance: 'todos', ataques: [] });
export const novoUid = () => Math.random().toString(36).slice(2, 9);

export function novaClasse(id = '') {
  const base = classePorId(id) || classePorId('outra');
  return {
    uid: novoUid(),
    classe: id,
    nome: id ? base.nome : '',
    subclasse: '', // id em SUBCLASSES, 'outra' ou vazio
    subclasseNome: '', // nome digitado quando é 'outra'
    nivel: 1,
    dv: base.dv,
    dvUsados: 0,
    conj: base.conj,
    atrConj: base.atrConj,
    escolhas: {}, // { idDoGrupo: [idsDosItens] } — invocações, metamagia, estilos...
  };
}

/** Modificador de atributo: (valor - 10) / 2, arredondado para baixo. */
export function modificador(valor) {
  const v = Number(valor);
  if (!Number.isFinite(v)) return 0;
  return Math.floor((v - 10) / 2);
}

/** Bônus de proficiência pelo nível total do personagem (1-20). */
export function nivelTotal(classes) {
  return Math.max(1, classes.reduce((s, c) => s + nivelValido(c.nivel), 0));
}

export function bonusProficiencia(nivel) {
  const n = Math.min(20, Math.max(1, Math.floor(Number(nivel) || 1)));
  return Math.ceil(n / 4) + 1;
}

/** Formata um número com sinal: 3 -> "+3", -1 -> "−1", 0 -> "+0". */
export function comSinal(n) {
  return n < 0 ? `−${Math.abs(n)}` : `+${n}`;
}

/** Estado inicial de uma ficha nova. */
export function fichaNova() {
  const atr = {};
  const resist = {};
  for (const a of ATRIBUTOS) {
    atr[a.id] = 10;
    resist[a.id] = false;
  }
  const pericias = {};
  for (const p of PERICIAS) pericias[p.id] = 0; // 0 nada, 1 proficiente, 2 especialista

  return {
    versao: 8,
    id: '',
    cor: '', // cor de destaque desta ficha; '' = a padrão do app
    nome: '',
    classes: [novaClasse()],
    racaId: '',
    raca: '',
    racaBonusAplicado: '',
    racaBonusEm: { raca: '', em: [] }, // em que atributo entra cada bônus da raça (js/nucleo/origem.js)
    antecedente: '',
    alinhamento: '',
    xp: 0,
    atr,
    resist,
    pericias,
    inspiracao: 0, // pontos de inspiração
    pv: { atual: 10, max: 10, temp: 0 },
    morte: { sucessos: 0, falhas: 0 }, // testes contra a morte
    condicoes: [], // ids de CONDICOES
    exaustao: 0,
    escolhasRaca: {}, // { idDoGrupo: [idsDosItens] } — ancestralidade dracônica...
    concentracao: '', // magia em que está concentrado
    concRodada: 1, // rodada da concentração atual
    recursos: [], // { uid, nome, preset, classeUid, max, usados, recarga: auto|curto|longo|nenhum, hab?, usos? (fórmula de js/nucleo/usos.js) }
    ca: 10,
    iniciativaBonus: 0,
    deslocamento: '9 m',
    ataques: [],
    magia: {
      espacosAuto: true,
      espacos: Array.from({ length: 9 }, () => ({ total: 0, usados: 0 })),
      pactoUsados: 0,
      extras: Array(9).fill(0), // espaços criados com Fonte de Magia (somem no descanso longo)
      lista: [], // { nome, nivel, preparada, notas, classeUid }
    },
    inventario: [],
    proprio: [], // conteúdo próprio que esta ficha usa (js/proprio/usados.js); vai junto no backup e no link
    moedas: { pc: 0, pp: 0, pe: 0, po: 0, pl: 0 },
    etiquetas: ETIQUETAS_PADRAO.map((e) => ({ ...e })),
    historia: {
      foto: '', // imagem reduzida em data URL (JPEG)
      idade: '', altura: '', peso: '', olhos: '', pele: '', cabelo: '',
      aparencia: '', personalidade: '', ideais: '', vinculos: '', defeitos: '',
      historia: '', aliados: '', tesouros: '',
      origem: [], // sorteios das tabelas de origem: { uid, tabela, texto, nota } (js/nucleo/origens.js)
    },
    sobrescritas: {},
    ajuda: { links: [], linkMagia: '' }, // valores personalizados: { 'mod:for': 4, 'dano:<uid>': '2d6+3' }
    proficiencias: '',
    caracteristicas: [], // suas: { uid, nome, origem, descricao }
    talentos: [], // talentos raciais: { uid, id, atr, pericia, nota } (js/nucleo/talentos.js)
    ferramentas: [], // proficiências em ferramentas: { uid, id, nivel, atr, nota } (js/nucleo/ferramentas.js)
    notasCarac: {}, // anotações nas características automáticas, por chave
    favoritos: [], // fixados no alto da Mesa: "tipo:id" (js/nucleo/favoritos.js)
    tracos: '', // texto livre de características e talentos
    notas: '',
    diario: { campanha: '', mestre: '', sessoes: [], missoes: [], npcs: [], tempoLivre: [], treinos: [] },
    caAlt: [], // CAs alternativas: { uid, nome, valor }
    caAtiva: '', // uid da CA alternativa em uso ('' = base)
    efeitos: [], // efeitos ativos de magias: { uid, nome, srd, alvos, nivel, conc, proprio, total, restam, aplicado }
    companheiros: [], // familiares, montarias e companheiros: { uid, criatura, nome, papel, ca, pvMax, pv, desloc, atr, sentidos, acoes, notas }
  };
}

// ---------- dados do SRD 5.1: raças e classes ----------

/** Raças do SRD 5.1. bonus: aumentos de atributo; escolha: quantos +1 livres. */
export const RACAS = [...T.racas, ...T_LIVROS.racas];

export const racaPorId = (id) => RACAS.find((r) => r.id === id);

/** Testes de resistência em que a classe dá proficiência (só a primeira classe do personagem). */
export const RESISTENCIAS_CLASSE = Object.fromEntries(T.classes.filter((c) => c.resist).map((c) => [c.id, c.resist]));

/** Maior círculo de magia que uma classe conjura no nível dela (regras de 2014). */
export function circuloMaximo(classe) {
  const n = nivelValido(classe.nivel);
  switch (classe.conj) {
    case 'completa': return Math.min(9, Math.ceil(n / 2));
    case 'meia': return n < 2 ? 0 : Math.min(5, Math.ceil(n / 4));
    case 'meia-cima': return Math.min(5, Math.ceil(n / 4));
    case 'terco': return n < 3 ? 0 : n < 7 ? 1 : n < 13 ? 2 : n < 19 ? 3 : 4;
    case 'pacto':
      if (n >= 17) return 9;
      if (n >= 15) return 8;
      if (n >= 13) return 7;
      if (n >= 11) return 6;
      return Math.min(5, Math.ceil(n / 2));
    default: return 0;
  }
}

/**
 * De qual lista de magias do SRD a classe tira as magias.
 * Cavaleiro Arcano e Trapaceiro Arcano usam a lista de mago. "Outra" não tem lista.
 * A do artífice (Caldeirão de Tasha) vem de data/listas-tasha.json, em js/nucleo/catalogo.js.
 */
export function listaDaClasse(classe) {
  const comLista = ['artifice', 'bardo', 'bruxo', 'clerigo', 'druida', 'feiticeiro', 'mago', 'paladino', 'patrulheiro'];
  if (!classe) return null;
  if (comLista.includes(classe.classe)) return classe.classe;
  if (classe.conj === 'terco') return 'mago';
  return null; // todas as magias
}

// ---------- recursos de classe, condições e Fonte de Magia (SRD 5.1) ----------

const nv = (c) => nivelValido(c.nivel);

/**
 * Recursos com usos por descanso que cada classe ganha.
 * min: nível da classe a partir do qual existe; max(classe, mod): usos; recarga(classe): curto ou longo;
 * ilimitado(classe), opcional: true quando os usos deixam de ter limite (Fúria no nível 20).
 */
export const RECURSOS_CLASSE = [
  { id: 'pontos-feiticaria', classe: 'feiticeiro', nome: 'Pontos de feitiçaria', min: 2, max: (c) => nv(c), recarga: () => 'longo' },
  { id: 'inspiracao-bardo', classe: 'bardo', nome: 'Inspiração de bardo', min: 1, max: (c, mod) => Math.max(1, mod('car')), recarga: (c) => (nv(c) >= 5 ? 'curto' : 'longo') },
  { id: 'furia', classe: 'barbaro', nome: 'Fúria', min: 1, max: (c) => { const n = nv(c); return n < 3 ? 2 : n < 6 ? 3 : n < 12 ? 4 : n < 17 ? 5 : 6; }, ilimitado: (c) => nv(c) >= 20, recarga: () => 'longo' },
  { id: 'canalizar-clerigo', classe: 'clerigo', nome: 'Canalizar Divindade', min: 2, max: (c) => (nv(c) >= 18 ? 3 : nv(c) >= 6 ? 2 : 1), recarga: () => 'curto' },
  { id: 'forma-selvagem', classe: 'druida', nome: 'Forma Selvagem', min: 2, max: () => 2, ilimitado: (c) => nv(c) >= 20, recarga: () => 'curto' },
  { id: 'retomar-folego', classe: 'guerreiro', nome: 'Retomar o Fôlego', min: 1, max: () => 1, recarga: () => 'curto' },
  { id: 'surto-acao', classe: 'guerreiro', nome: 'Surto de Ação', min: 2, max: (c) => (nv(c) >= 17 ? 2 : 1), recarga: () => 'curto' },
  { id: 'indomavel', classe: 'guerreiro', nome: 'Indomável', min: 9, max: (c) => (nv(c) >= 17 ? 3 : nv(c) >= 13 ? 2 : 1), recarga: () => 'longo' },
  { id: 'ki', classe: 'monge', nome: 'Pontos de ki', min: 2, max: (c) => nv(c), recarga: () => 'curto' },
  { id: 'recuperacao-arcana', classe: 'mago', nome: 'Recuperação Arcana', min: 1, max: () => 1, recarga: () => 'longo' },
  { id: 'cura-maos', classe: 'paladino', nome: 'Cura pelas Mãos (PV)', min: 1, max: (c) => 5 * nv(c), recarga: () => 'longo' },
  { id: 'sentido-divino', classe: 'paladino', nome: 'Sentido Divino', min: 1, max: (c, mod) => Math.max(1, 1 + mod('car')), recarga: () => 'longo' },
  { id: 'canalizar-paladino', classe: 'paladino', nome: 'Canalizar Divindade', min: 3, max: () => 1, recarga: () => 'curto' },
];

export const recursoPreset = (id) => RECURSOS_CLASSE.find((r) => r.id === id);

/** Fonte de Magia: custo em pontos para criar um espaço e nível mínimo de feiticeiro. */
export const FONTE_CRIAR = T.fonteCriar;

export const CONDICOES = T.condicoes;

/** Efeitos acumulados da exaustão, do nível 1 ao 6. */
export const EXAUSTAO = T.exaustao;
