// Nomes que cada informação pode ter numa ficha que não segue o modelo padrão (português e inglês),
// sem acento e em minúsculas. Usado por js/importar/localizar.js. Sinônimo novo entra aqui.
import { ATRIBUTOS_NOMES, PERICIAS_NOMES } from './rotulos.js';

/** Identidade: um texto curto (ou o nível e o XP). */
export const IDENTIDADE = {
  nome: ['nome do personagem', 'nome da personagem', 'character name', 'personagem', 'character', 'nome', 'name'],
  classe: ['classe e nivel', 'classe nivel', 'classes e niveis', 'classe', 'classes', 'class level', 'class and level', 'class levels', 'class'],
  subclasse: ['subclasse', 'arquetipo', 'subclass', 'archetype'],
  nivel: ['nivel do personagem', 'nivel total', 'nivel', 'character level', 'level', 'lvl'],
  raca: ['raca', 'race', 'especie', 'species', 'linhagem', 'ancestralidade'],
  antecedente: ['antecedente', 'background', 'origem'],
  alinhamento: ['tendencia', 'alinhamento', 'alignment'],
  jogador: ['nome do jogador', 'nome da jogadora', 'jogador', 'jogadora', 'player name', 'player'],
  xp: ['pontos de experiencia', 'experiencia', 'experience points', 'experience', 'xp', 'exp'],
};
export const DESCRICAO = {
  idade: ['idade', 'age'], altura: ['altura', 'height'], peso: ['peso', 'weight'],
  olhos: ['olhos', 'eyes'], pele: ['pele', 'skin'], cabelo: ['cabelos', 'cabelo', 'hair'],
};
/** Números do combate. `pv` sozinho é o total (ou "atual / total"). */
export const NUMEROS = {
  ca: ['classe de armadura', 'classe de arm', 'classe armadura', 'armor class', 'armadura ca', 'c a', 'ca', 'ac', 'armd'],
  pvMax: ['pontos de vida maximos', 'pontos de vida maximo', 'maximo de pontos de vida', 'pontos de vida totais', 'pv maximos', 'pv maximo', 'pv max', 'pv totais',
    'pv total', 'max pv', 'hit point maximum', 'maximum hit points', 'max hit points', 'hp maximum', 'hp max', 'max hp', 'maximo', 'max'],
  pvAtual: ['pontos de vida atuais', 'pontos de vida atual', 'pv atuais', 'pv atual', 'current hit points', 'current hp', 'hp current', 'atual', 'atuais', 'current'],
  pvTemp: ['pontos de vida temporarios', 'pv temporarios', 'pv temporario', 'pv temp', 'temporary hit points', 'temp hit points', 'temporary hp', 'temp hp', 'hp temp'],
  pv: ['pontos de vida', 'hit points', 'p v', 'pv', 'hp', 'vida'],
  iniciativa: ['iniciativa', 'initiative', 'init'],
  desloc: ['deslocamento', 'desloc', 'velocidade', 'movimento', 'walking speed', 'speed'],
  prof: ['bonus de proficiencia', 'bonus de prof', 'proficiency bonus', 'prof bonus'],
  passiva: ['sabedoria passiva percepcao', 'sabedoria passiva', 'percepcao passiva', 'perc passiva', 'passive wisdom perception', 'passive wisdom', 'passive perception'],
  dv: ['dados de vida', 'dado de vida', 'hit dice', 'hit die'],
};

const SIGLAS = { for: ['for', 'str'], des: ['des', 'dex'], con: ['con'], int: ['int'], sab: ['sab', 'wis'], car: ['car', 'cha'] };
export const ATRIBUTOS_GERAIS = Object.fromEntries(ATRIBUTOS_NOMES.map(([id, nomes]) => [id, [...nomes, ...SIGLAS[id]]]));
export const PERICIAS_GERAIS = Object.fromEntries(PERICIAS_NOMES);
PERICIAS_GERAIS.adestrar = [...PERICIAS_GERAIS.adestrar, 'trato com animais', 'trato animais', 'adestramento'];
PERICIAS_GERAIS.atuacao = [...PERICIAS_GERAIS.atuacao, 'performance artistica'];
PERICIAS_GERAIS.enganacao = [...PERICIAS_GERAIS.enganacao, 'blefe'];

/** Partes com texto corrido ou lista. As de `PARADAS` só dizem onde a anterior acaba. */
export const SECOES = {
  personalidade: ['tracos de personalidade', 'traco de personalidade', 'personalidade', 'personality traits', 'personality'],
  ideais: ['ideais', 'ideal', 'ideals'],
  vinculos: ['ligacoes', 'vinculos', 'vinculo', 'lacos', 'bonds', 'bond'],
  defeitos: ['defeitos', 'defeito', 'fraquezas', 'fraqueza', 'flaws', 'flaw'],
  proficiencias: ['idiomas e outras proficiencias', 'outras proficiencias e idiomas', 'proficiencias e idiomas', 'idiomas e proficiencias', 'outras proficiencias', 'proficiencias',
    'other proficiencies languages', 'proficiencies languages', 'proficiencies and languages', 'equipment training proficiencies', 'proficiencies', 'idiomas', 'linguas', 'languages',
    'ferramentas', 'tool proficiencies', 'tools', 'treinamento com armaduras', 'armor training'],
  equipamento: ['equipamentos', 'equipamento', 'inventario', 'mochila', 'itens', 'equipment', 'inventory', 'gear', 'backpack'],
  caracteristicas: ['caracteristicas e habilidades', 'caracteristicas e tracos', 'caracteristicas e talentos', 'caracteristicas de classe', 'habilidades de classe', 'caracteristicas',
    'caracteristicas raciais', 'tracos raciais', 'tracos de raca', 'raca e antecedente', 'habilidades e tracos', 'habilidades', 'talentos', 'features traits', 'features and traits',
    'class features', 'species traits', 'racial traits', 'features', 'traits', 'feats'],
  aparencia: ['aparencia do personagem', 'aparencia', 'character appearance', 'appearance'],
  historia: ['historia do personagem', 'historia da personagem', 'historia', 'historico', 'quem e voce', 'biografia', 'character backstory', 'backstory personality', 'backstory', 'biography'],
  aliados: ['aliados e organizacoes', 'aliados', 'allies organizations', 'allies and organizations', 'allies'],
  tesouro: ['tesouro', 'tesouros', 'treasure'],
  anotacoes: ['anotacoes', 'observacoes', 'notas', 'additional notes', 'notes'],
  magias: ['magias preparadas', 'magias conhecidas', 'lista de magias', 'grimorio', 'magias', 'feiticos', 'cantrips prepared spells', 'prepared spells', 'spells known', 'spellbook', 'spells'],
  truques: ['truques', 'truque', 'cantrips', 'cantrip'],
};
export const PARADAS = {
  ataques: ['ataques e magias', 'ataques e conjuracao', 'ataques e truques', 'ataques', 'armas', 'attacks spellcasting', 'attacks and spellcasting', 'weapon attacks cantrips',
    'weapons damage cantrips', 'attacks', 'weapons'],
  pericias: ['pericias', 'skills'],
  resistencias: ['testes de resistencia', 'teste de resistencia', 'salvaguardas', 'salvaguarda', 'resistencias', 'saving throws', 'saves'],
  atributos: ['atributos', 'habilidades basicas', 'valores de atributo', 'ability scores', 'abilities', 'attributes'],
  moedas: ['moedas', 'dinheiro', 'coins', 'currency', 'money'],
  combate: ['combate', 'combat'],
  conjuracao: ['habilidade chave', 'atributo de conjuracao', 'habilidade de conjuracao', 'spellcasting ability'],
};

/** Cabeçalhos de tabela e palavras impressas que não são valor de nada. */
export const SOBRAS = new Set(['arma', 'nome', 'name', 'ataque', 'bonus', 'dano', 'dano tipo', 'tipo', 'notas', 'notes', 'atk bonus', 'atk bonus dc', 'bonus de ataque', 'damage', 'damage type',
  'hit', 'qtd', 'qty', 'quantidade', 'weight', 'item', 'sucessos', 'falhas', 'fracassos', 'successes', 'failures', 'valor', 'mod', 'modificador', 'modifier', 'score', 'total', 'usados', 'spent',
  'alcance', 'range', 'propriedades', 'properties', 'salvaguarda', 'saving throw', 'save', 'prof']);

export const MOEDAS_PT = { pc: 'pc', pp: 'pp', pe: 'pe', po: 'po', pl: 'pl' };
export const MOEDAS_EN = { cp: 'pc', sp: 'pp', ep: 'pe', gp: 'po', pp: 'pl' };
