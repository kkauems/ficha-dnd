// Rótulos impressos nas fichas padrão (português e inglês), já normalizados (sem acento, minúsculos).
export const ROTULOS = {
  nome: ['nome do personagem', 'character name'],
  classe: ['classe', 'class level', 'class and level'],
  antecedente: ['antecedente', 'background'],
  jogador: ['nome do jogador', 'player name'],
  raca: ['raca', 'race'],
  alinhamento: ['tendencia', 'alinhamento', 'alignment'],
  xp: ['pontos de experiencia', 'experience points'],
  idade: ['idade', 'age'], altura: ['altura', 'height'], peso: ['peso', 'weight'],
  olhos: ['olhos', 'eyes'], pele: ['pele', 'skin'], cabelo: ['cabelos', 'cabelo', 'hair'],
  ca: ['armd', 'armor class'],
  iniciativa: ['iniciativa', 'initiative'],
  desloc: ['desloc', 'deslocamento', 'speed'],
  pvMax: ['pv totais', 'hit point maximum'],
  pvAtual: ['pontos de vida atuais', 'current hit points'],
  pvTemp: ['pontos de vida temporarios', 'temporary hit points'],
  dv: ['dados de vida', 'hit dice'],
  inspiracao: ['inspiracao', 'inspiration'],
  personalidade: ['tracos de personalidade', 'personality traits'],
  ideais: ['ideais', 'ideals'],
  vinculos: ['ligacoes', 'vinculos', 'bonds'],
  defeitos: ['defeitos', 'flaws'],
  proficiencias: ['idiomas e outras proficiencias', 'other proficiencies languages'],
  equipamento: ['equipamento', 'equipment'],
  caracteristicas: ['caracteristicas e habilidades', 'features traits'],
  aparencia: ['aparencia do personagem', 'character appearance'],
  historia: ['historia do personagem', 'character backstory'],
  aliados: ['aliados e organizacoes', 'allies organizations'],
  tesouro: ['tesouro', 'treasure'],
  outras: ['outras caracteristicas e habilidades', 'additional features traits'],
  ataques: ['ataques e magias', 'attacks spellcasting'],
  passiva: ['sabedoria passiva percepcao', 'passive wisdom perception'],
  prof: ['bonus de proficiencia', 'proficiency bonus'],
  habilidadeChave: ['habilidade chave', 'spellcasting ability'],
};

// Legendas impressas que não levam valor para nenhum campo (servem só para o texto não vazar).
export const LEGENDAS = new Set([
  'classe', 'sucessos', 'fracassos', 'testes contra a morte', 'total',
  'nome', 'bonus', 'dano tipo', 'simbolo', 'testes de resistencia', 'pericias', 'pc', 'pp', 'pe', 'po', 'pl',
  'classe de conjurador', 'cd do tr', 'bonus de ataque', 'nivel', 'magia', 'espacos total', 'espacos usados', 'magias conhecidas',
  'truques', 'passive wisdom perception', 'proficiency bonus', 'saving throws', 'skills', 'death saves',
]);

const ATR_PT = [['for', ['forca', 'strength']], ['des', ['destreza', 'dexterity']], ['con', ['constituicao', 'constitution']],
  ['int', ['inteligencia', 'intelligence']], ['sab', ['sabedoria', 'wisdom']], ['car', ['carisma', 'charisma']]];
export const ATRIBUTOS_NOMES = ATR_PT;

export const PERICIAS_NOMES = [
  ['acrobacia', ['acrobacia', 'acrobatics']],
  ['adestrar', ['lidar com animais', 'adestrar animais', 'adestrar', 'animal handling']],
  ['arcanismo', ['arcanismo', 'arcana']],
  ['atletismo', ['atletismo', 'athletics']],
  ['atuacao', ['atuacao', 'performance']],
  ['enganacao', ['blefar', 'enganacao', 'deception']],
  ['furtividade', ['furtividade', 'stealth']],
  ['historia', ['historia', 'history']],
  ['intimidacao', ['intimidacao', 'intimidation']],
  ['intuicao', ['intuicao', 'insight']],
  ['investigacao', ['investigacao', 'investigation']],
  ['medicina', ['medicina', 'medicine']],
  ['natureza', ['natureza', 'nature']],
  ['percepcao', ['percepcao', 'perception']],
  ['persuasao', ['persuasao', 'persuasion']],
  ['prestidigitacao', ['prestidigitacao', 'sleight of hand']],
  ['religiao', ['religiao', 'religion']],
  ['sobrevivencia', ['sobrevivencia', 'survival']],
];
