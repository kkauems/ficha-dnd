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

/** Modificador de atributo: (valor - 10) / 2, arredondado para baixo. */
export function modificador(valor) {
  const v = Number(valor);
  if (!Number.isFinite(v)) return 0;
  return Math.floor((v - 10) / 2);
}

/** Bônus de proficiência pelo nível total do personagem (1-20). */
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
    versao: 1,
    nome: '',
    classe: '',
    nivel: 1,
    raca: '',
    antecedente: '',
    alinhamento: '',
    xp: 0,
    atr,
    resist,
    pericias,
    inspiracao: false,
    pv: { atual: 10, max: 10, temp: 0 },
    dadosVida: { tipo: 'd8', usados: 0 },
    ca: 10,
    iniciativaBonus: 0,
    deslocamento: '9 m',
    ataques: [],
    magia: {
      atr: 'int',
      espacos: Array.from({ length: 9 }, () => ({ total: 0, usados: 0 })),
      lista: [],
    },
    inventario: [],
    moedas: { pc: 0, pp: 0, pe: 0, po: 0, pl: 0 },
    proficiencias: '',
    tracos: '',
    notas: '',
  };
}
