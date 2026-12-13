// Regras e dados de D&D 5e (SRD 5.1) usados pela ficha.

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

export const CLASSES = [
  { id: 'artifice', nome: 'Artífice', dv: 'd8', conj: 'meia-cima', atrConj: 'int' },
  { id: 'barbaro', nome: 'Bárbaro', dv: 'd12', conj: 'nenhuma', atrConj: 'int' },
  { id: 'bardo', nome: 'Bardo', dv: 'd8', conj: 'completa', atrConj: 'car' },
  { id: 'bruxo', nome: 'Bruxo', dv: 'd8', conj: 'pacto', atrConj: 'car' },
  { id: 'clerigo', nome: 'Clérigo', dv: 'd8', conj: 'completa', atrConj: 'sab' },
  { id: 'druida', nome: 'Druida', dv: 'd8', conj: 'completa', atrConj: 'sab' },
  { id: 'feiticeiro', nome: 'Feiticeiro', dv: 'd6', conj: 'completa', atrConj: 'car' },
  { id: 'guerreiro', nome: 'Guerreiro', dv: 'd10', conj: 'nenhuma', atrConj: 'int' },
  { id: 'ladino', nome: 'Ladino', dv: 'd8', conj: 'nenhuma', atrConj: 'int' },
  { id: 'mago', nome: 'Mago', dv: 'd6', conj: 'completa', atrConj: 'int' },
  { id: 'monge', nome: 'Monge', dv: 'd8', conj: 'nenhuma', atrConj: 'sab' },
  { id: 'paladino', nome: 'Paladino', dv: 'd10', conj: 'meia', atrConj: 'car' },
  { id: 'patrulheiro', nome: 'Patrulheiro', dv: 'd10', conj: 'meia', atrConj: 'sab' },
  { id: 'outra', nome: 'Outra', dv: 'd8', conj: 'nenhuma', atrConj: 'int' },
];

export const classePorId = (id) => CLASSES.find((c) => c.id === id);

/** Espaços de magia por nível de conjurador (1-20), do 1º ao 9º círculo. */
const TABELA_ESPACOS = [
  [],
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2],
  [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

const nivelValido = (n) => Math.min(20, Math.max(0, Math.floor(Number(n) || 0)));

/**
 * Nível de conjurador para os espaços compartilhados.
 * Uma única classe conjuradora usa a própria tabela; várias usam a regra de multiclasse.
 */
export function nivelConjurador(classes) {
  const conj = classes.filter((c) => ['completa', 'meia', 'meia-cima', 'terco'].includes(c.conj));
  if (conj.length === 1) {
    const { conj: tipo } = conj[0];
    const n = nivelValido(conj[0].nivel);
    if (tipo === 'completa') return n;
    if (tipo === 'meia') return n >= 2 ? Math.ceil(n / 2) : 0;
    if (tipo === 'meia-cima') return Math.ceil(n / 2);
    if (tipo === 'terco') return n >= 3 ? Math.ceil(n / 3) : 0;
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

export const novoUid = () => Math.random().toString(36).slice(2, 9);

export function novaClasse(id = '') {
  const base = classePorId(id) || classePorId('outra');
  return {
    uid: novoUid(),
    classe: id,
    nome: id ? base.nome : '',
    nivel: 1,
    dv: base.dv,
    dvUsados: 0,
    conj: base.conj,
    atrConj: base.atrConj,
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
    versao: 6,
    nome: '',
    classes: [novaClasse()],
    racaId: '',
    raca: '',
    racaBonusAplicado: '',
    antecedente: '',
    alinhamento: '',
    xp: 0,
    atr,
    resist,
    pericias,
    inspiracao: 0, // pontos de inspiração
    pv: { atual: 10, max: 10, temp: 0 },
    ca: 10,
    iniciativaBonus: 0,
    deslocamento: '9 m',
    ataques: [],
    magia: {
      espacosAuto: true,
      espacos: Array.from({ length: 9 }, () => ({ total: 0, usados: 0 })),
      pactoUsados: 0,
      lista: [], // { nome, nivel, preparada, notas, classeUid }
    },
    inventario: [],
    moedas: { pc: 0, pp: 0, pe: 0, po: 0, pl: 0 },
    etiquetas: ETIQUETAS_PADRAO.map((e) => ({ ...e })),
    historia: {
      foto: '', // imagem reduzida em data URL (JPEG)
      idade: '', altura: '', peso: '', olhos: '', pele: '', cabelo: '',
      aparencia: '', personalidade: '', ideais: '', vinculos: '', defeitos: '',
      historia: '', aliados: '', tesouros: '',
    },
    sobrescritas: {},
    ajuda: { links: [], linkMagia: '' }, // valores personalizados: { 'mod:for': 4, 'dano:<uid>': '2d6+3' }
    proficiencias: '',
    tracos: '',
    notas: '',
  };
}

// ---------- dados do SRD 5.1: raças e classes ----------

/** Raças do SRD 5.1. bonus: aumentos de atributo; escolha: quantos +1 livres. */
export const RACAS = [
  { id: 'anao-colina', nome: 'Anão da Colina', desloc: '7,5 m', bonus: { con: 2, sab: 1 },
    idiomas: 'Comum, Anão',
    tracos: ['Visão no Escuro (18 m)', 'Resiliência Anã', 'Treinamento Anão em Combate', 'Proficiência com Ferramentas',
      'Especialização em Rochas', 'Tenacidade Anã (+1 PV por nível)'] },
  { id: 'alto-elfo', nome: 'Alto Elfo', desloc: '9 m', bonus: { des: 2, int: 1 },
    idiomas: 'Comum, Élfico e mais um',
    tracos: ['Visão no Escuro (18 m)', 'Sentidos Aguçados (proficiência em Percepção)', 'Ancestralidade Feérica', 'Transe',
      'Treinamento Élfico com Armas', 'Truque (um truque de mago, usa INT)'] },
  { id: 'halfling-pes-leves', nome: 'Halfling Pés-Leves', desloc: '7,5 m', bonus: { des: 2, car: 1 },
    idiomas: 'Comum, Halfling',
    tracos: ['Sortudo', 'Bravura', 'Agilidade Halfling', 'Furtividade Natural'] },
  { id: 'humano', nome: 'Humano', desloc: '9 m', bonus: { for: 1, des: 1, con: 1, int: 1, sab: 1, car: 1 },
    idiomas: 'Comum e mais um', tracos: [] },
  { id: 'draconato', nome: 'Draconato', desloc: '9 m', bonus: { for: 2, car: 1 },
    idiomas: 'Comum, Dracônico',
    tracos: ['Ancestralidade Dracônica', 'Arma de Sopro', 'Resistência a Dano'] },
  { id: 'gnomo-rochas', nome: 'Gnomo das Rochas', desloc: '7,5 m', bonus: { int: 2, con: 1 },
    idiomas: 'Comum, Gnômico',
    tracos: ['Visão no Escuro (18 m)', 'Esperteza Gnômica', 'Conhecimento de Artífice', 'Engenhoqueiro'] },
  { id: 'meio-elfo', nome: 'Meio-Elfo', desloc: '9 m', bonus: { car: 2 }, escolha: 2,
    idiomas: 'Comum, Élfico e mais um',
    tracos: ['Visão no Escuro (18 m)', 'Ancestralidade Feérica', 'Versatilidade em Perícias (2 perícias)'] },
  { id: 'meio-orc', nome: 'Meio-Orc', desloc: '9 m', bonus: { for: 2, con: 1 },
    idiomas: 'Comum, Orc',
    tracos: ['Visão no Escuro (18 m)', 'Ameaçador (proficiência em Intimidação)', 'Resistência Implacável', 'Ataques Selvagens'] },
  { id: 'tiefling', nome: 'Tiefling', desloc: '9 m', bonus: { int: 1, car: 2 },
    idiomas: 'Comum, Infernal',
    tracos: ['Visão no Escuro (18 m)', 'Resistência Infernal (fogo)', 'Legado Infernal'] },
];

export const racaPorId = (id) => RACAS.find((r) => r.id === id);

/** Testes de resistência em que a classe dá proficiência (só a primeira classe do personagem). */
export const RESISTENCIAS_CLASSE = {
  artifice: ['con', 'int'], barbaro: ['for', 'con'], bardo: ['des', 'car'], bruxo: ['sab', 'car'],
  clerigo: ['sab', 'car'], druida: ['int', 'sab'], feiticeiro: ['con', 'car'], guerreiro: ['for', 'con'],
  ladino: ['des', 'int'], mago: ['int', 'sab'], monge: ['for', 'des'], paladino: ['sab', 'car'], patrulheiro: ['for', 'des'],
};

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
 * Cavaleiro Arcano e Trapaceiro Arcano usam a lista de mago. Artífice e "Outra" não têm lista no SRD.
 */
export function listaDaClasse(classe) {
  const comLista = ['bardo', 'bruxo', 'clerigo', 'druida', 'feiticeiro', 'mago', 'paladino', 'patrulheiro'];
  if (comLista.includes(classe.classe)) return classe.classe;
  if (classe.conj === 'terco') return 'mago';
  return null; // todas as magias
}
