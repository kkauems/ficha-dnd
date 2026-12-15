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
    versao: 7,
    id: '',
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
    morte: { sucessos: 0, falhas: 0 }, // testes contra a morte
    condicoes: [], // ids de CONDICOES
    exaustao: 0,
    escolhasRaca: {}, // { idDoGrupo: [idsDosItens] } — ancestralidade dracônica...
    concentracao: '', // magia em que está concentrado
    concRodada: 1, // rodada da concentração atual
    recursos: [], // { uid, nome, preset, classeUid, max, usados, recarga: auto|curto|longo|nenhum }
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
    caracteristicas: [], // suas: { uid, nome, origem, descricao }
    notasCarac: {}, // anotações nas características automáticas, por chave
    tracos: '', // texto livre de características e talentos
    notas: '',
    diario: { campanha: '', mestre: '', sessoes: [], missoes: [], npcs: [] },
    caAlt: [], // CAs alternativas: { uid, nome, valor }
    caAtiva: '', // uid da CA alternativa em uso ('' = base)
    efeitos: [], // efeitos ativos de magias: { uid, nome, srd, alvos, nivel, conc, proprio, total, restam, aplicado }
    companheiros: [], // familiares, montarias e companheiros: { uid, criatura, nome, papel, ca, pvMax, pv, desloc, atr, sentidos, acoes, notas }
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
  if (!classe) return null;
  if (comLista.includes(classe.classe)) return classe.classe;
  if (classe.conj === 'terco') return 'mago';
  return null; // todas as magias
}

// ---------- recursos de classe, condições e Fonte de Magia (SRD 5.1) ----------

const nv = (c) => nivelValido(c.nivel);

/**
 * Recursos com usos por descanso que cada classe ganha.
 * min: nível da classe a partir do qual existe; max(classe, mod): usos; recarga(classe): curto ou longo.
 */
export const RECURSOS_CLASSE = [
  { id: 'pontos-feiticaria', classe: 'feiticeiro', nome: 'Pontos de feitiçaria', min: 2, max: (c) => nv(c), recarga: () => 'longo' },
  { id: 'inspiracao-bardo', classe: 'bardo', nome: 'Inspiração de bardo', min: 1, max: (c, mod) => Math.max(1, mod('car')), recarga: (c) => (nv(c) >= 5 ? 'curto' : 'longo') },
  { id: 'furia', classe: 'barbaro', nome: 'Fúria', min: 1, max: (c) => { const n = nv(c); return n < 3 ? 2 : n < 6 ? 3 : n < 12 ? 4 : n < 17 ? 5 : 6; }, recarga: () => 'longo' },
  { id: 'canalizar-clerigo', classe: 'clerigo', nome: 'Canalizar Divindade', min: 2, max: (c) => (nv(c) >= 18 ? 3 : nv(c) >= 6 ? 2 : 1), recarga: () => 'curto' },
  { id: 'forma-selvagem', classe: 'druida', nome: 'Forma Selvagem', min: 2, max: () => 2, recarga: () => 'curto' },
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
export const FONTE_CRIAR = [
  { circulo: 1, custo: 2, nivelMin: 2 },
  { circulo: 2, custo: 3, nivelMin: 3 },
  { circulo: 3, custo: 5, nivelMin: 5 },
  { circulo: 4, custo: 6, nivelMin: 7 },
  { circulo: 5, custo: 7, nivelMin: 9 },
];

export const CONDICOES = [
  { id: 'agarrado', nome: 'Agarrado', efeito: 'Deslocamento 0.', regra: ["Seu deslocamento vira 0 e não pode aumentar por nenhum bônus.", "A condição acaba se quem agarra ficar incapacitado.", "Também acaba se um efeito tirar você do alcance de quem agarra (por exemplo, ser arremessado por Onda Trovejante).", "Para escapar, use sua ação: teste de Atletismo (FOR) ou Acrobacia (DES) contra o Atletismo de quem agarra."] },
  { id: 'amedrontado', nome: 'Amedrontado', efeito: 'Desvantagem em testes e ataques com a fonte do medo à vista; não pode se aproximar dela.', regra: ["Desvantagem em testes de atributo e jogadas de ataque enquanto a fonte do medo estiver à vista.", "Você não pode se mover por vontade própria para mais perto da fonte do medo."] },
  { id: 'atordoado', nome: 'Atordoado', efeito: 'Incapacitado, não se move, fala com dificuldade. Falha em resistências de FOR e DES; ataques contra você têm vantagem.', regra: ["Você fica incapacitado: sem ações nem reações.", "Não consegue se mover e só fala com dificuldade.", "Falha automaticamente em testes de resistência de Força e Destreza.", "Jogadas de ataque contra você têm vantagem."] },
  { id: 'caido', nome: 'Caído', efeito: 'Só rasteja. Desvantagem nos seus ataques. Ataques a até 1,5 m têm vantagem contra você; de longe, desvantagem.', regra: ["Seu único movimento é rastejar, a menos que se levante, o que gasta metade do deslocamento.", "Suas jogadas de ataque têm desvantagem.", "Ataques contra você têm vantagem se o atacante estiver a até 1,5 m; se estiver mais longe, têm desvantagem."] },
  { id: 'cego', nome: 'Cego', efeito: 'Falha em testes que dependem de visão. Seus ataques têm desvantagem; ataques contra você têm vantagem.', regra: ["Você não enxerga e falha automaticamente em qualquer teste que dependa de visão.", "Jogadas de ataque contra você têm vantagem.", "Suas jogadas de ataque têm desvantagem."] },
  { id: 'contido', nome: 'Contido', efeito: 'Deslocamento 0. Seus ataques e resistências de DES têm desvantagem; ataques contra você têm vantagem.', regra: ["Seu deslocamento vira 0 e não pode aumentar por nenhum bônus.", "Jogadas de ataque contra você têm vantagem.", "Suas jogadas de ataque têm desvantagem.", "Desvantagem em testes de resistência de Destreza."] },
  { id: 'enfeiticado', nome: 'Enfeitiçado', efeito: 'Não ataca quem o enfeitiçou; essa criatura tem vantagem em testes sociais com você.', regra: ["Você não pode atacar quem o enfeitiçou nem mirá-lo com habilidades ou magias que causem dano.", "Quem o enfeitiçou tem vantagem em testes de atributo para interagir socialmente com você."] },
  { id: 'envenenado', nome: 'Envenenado', efeito: 'Desvantagem em jogadas de ataque e testes de atributo.', regra: ["Desvantagem em jogadas de ataque e testes de atributo."] },
  { id: 'incapacitado', nome: 'Incapacitado', efeito: 'Não pode fazer ações nem reações.', regra: ["Você não pode fazer ações nem reações."] },
  { id: 'inconsciente', nome: 'Inconsciente', efeito: 'Incapacitado, cai e larga o que segura. Falha em resistências de FOR e DES; ataques a até 1,5 m que acertam são críticos.', regra: ["Você fica incapacitado, não se move nem fala e não percebe o que acontece ao redor.", "Larga o que estiver segurando e cai (condição Caído).", "Falha automaticamente em testes de resistência de Força e Destreza.", "Jogadas de ataque contra você têm vantagem.", "Um ataque que acerta vindo de até 1,5 m é um acerto crítico."] },
  { id: 'invisivel', nome: 'Invisível', efeito: 'Seus ataques têm vantagem; ataques contra você têm desvantagem.', regra: ["Ninguém consegue ver você sem ajuda de magia ou sentido especial. Para se esconder, você conta como em escuridão total, mas ainda dá para notar onde está pelo barulho ou pelos rastros.", "Jogadas de ataque contra você têm desvantagem.", "Suas jogadas de ataque têm vantagem."] },
  { id: 'paralisado', nome: 'Paralisado', efeito: 'Incapacitado, não se move nem fala. Falha em resistências de FOR e DES; ataques a até 1,5 m que acertam são críticos.', regra: ["Você fica incapacitado e não consegue se mover nem falar.", "Falha automaticamente em testes de resistência de Força e Destreza.", "Jogadas de ataque contra você têm vantagem.", "Um ataque que acerta vindo de até 1,5 m é um acerto crítico."] },
  { id: 'petrificado', nome: 'Petrificado', efeito: 'Vira pedra: incapacitado, resistência a todo dano, imune a veneno e doença.', regra: ["Você vira uma substância sólida e inanimada, geralmente pedra, junto com o que veste e carrega que não seja mágico. Seu peso fica dez vezes maior e você para de envelhecer.", "Fica incapacitado, não se move nem fala e não percebe o que acontece ao redor.", "Jogadas de ataque contra você têm vantagem.", "Falha automaticamente em testes de resistência de Força e Destreza.", "Tem resistência a todo tipo de dano.", "É imune a veneno e doença; um veneno ou doença que já estava agindo fica suspenso, mas não é curado."] },
  { id: 'surdo', nome: 'Surdo', efeito: 'Falha em testes que dependem de audição.', regra: ["Você não ouve e falha automaticamente em qualquer teste que dependa de audição."] },
];

/** Efeitos acumulados da exaustão, do nível 1 ao 6. */
export const EXAUSTAO = [
  'Sem exaustão.',
  'Desvantagem em testes de atributo.',
  'Deslocamento reduzido à metade.',
  'Desvantagem em ataques e testes de resistência.',
  'PV máximo reduzido à metade.',
  'Deslocamento 0.',
  'Morte.',
];
