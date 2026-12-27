// Lê uma ficha de D&D 5e em PDF com campos preenchíveis (a ficha oficial editável da Wizards).
// `campos`: { nomeDoCampo: valor } (texto, ou true/false nas caixas de seleção). Devolve o mesmo
// formato de `dados` de extrair-texto.js. Os nomes são os da ficha oficial em inglês, comparados
// sem espaços nem maiúsculas ("Wpn1 AtkBonus " vira "wpn1atkbonus"). O PDF exportado pelo D&D Beyond usa quase os
// mesmos nomes e mais alguns (js/importar/campos-beyond.js).
import { lerAtributo } from './numeros.js';
import { completarBeyond } from './campos-beyond.js';

const chave = (n) => String(n).toLowerCase().replace(/[^a-z0-9+]/g, '');

const TEXTOS = {
  nome: 'charactername', classe: 'classlevel', antecedente: 'background', jogador: 'playername', raca: ['race', 'species'],
  alinhamento: 'alignment', xp: ['xp', 'experiencepoints'], idade: 'age', altura: 'height', peso: 'weight', olhos: 'eyes', pele: 'skin', cabelo: 'hair',
  ca: 'ac', iniciativa: ['initiative', 'init'], desloc: 'speed', pvAtual: ['hpcurrent', 'currenthp'], pvTemp: ['hptemp', 'temphp'], inspiracao: 'inspiration',
  personalidade: 'personalitytraits', ideais: 'ideals', vinculos: 'bonds', defeitos: 'flaws',
  proficiencias: 'proficiencieslang', equipamento: 'equipment', caracteristicas: 'featuresandtraits', outras: 'feat+traits',
  aparencia: ['appearance', 'characterappearance'], historia: 'backstory', aliados: ['allies', 'alliesorganizations'], tesouro: 'treasure', atrConj: ['spellcastingability2', 'spellcastingability0'], anotacoes: 'additionalnotes1',
};
const ATRS = { for: 'str', des: 'dex', con: 'con', int: 'int', sab: 'wis', car: 'cha' };
const SAVES = { for: 'ststrength', des: 'stdexterity', con: 'stconstitution', int: 'stintelligence', sab: 'stwisdom', car: 'stcharisma' };
const PERICIAS = {
  acrobacia: 'acrobatics', adestrar: 'animal', arcanismo: 'arcana', atletismo: 'athletics', atuacao: 'performance',
  enganacao: 'deception', furtividade: 'stealth', historia: 'history', intimidacao: 'intimidation', intuicao: 'insight',
  investigacao: 'investigation', medicina: 'medicine', natureza: 'nature', percepcao: 'perception', persuasao: 'persuasion',
  prestidigitacao: 'sleightofhand', religiao: 'religion', sobrevivencia: 'survival',
};
const MOEDAS = { pc: 'cp', pp: 'sp', pe: 'ep', po: 'gp', pl: 'pp' };

/** `lista`: os mesmos campos com o lugar na página, para saber em que círculo está cada magia. */
export function extrairDeCampos(campos, lista = []) {
  const mapa = new Map();
  for (const [n, v] of Object.entries(campos)) {
    const k = chave(n);
    if (!mapa.has(k) || (v !== '' && v !== false && v != null)) mapa.set(k, v);
  }
  const t = (k) => { const v = mapa.get(k); return v == null || v === false ? '' : String(v).trim(); };
  const n = (k) => { const v = parseInt(t(k).replace('−', '-'), 10); return Number.isFinite(v) ? v : undefined; };
  const dados = { atr: {}, resist: {}, pericias: {}, moedas: {}, magias: {}, ataques: [] };
  for (const [k, c] of Object.entries(TEXTOS)) dados[k] = [c].flat().map(t).find(Boolean) || '';
  dados.pvMax = n('hpmax') ?? n('maxhp');
  dados.dv = t('hdtotal');
  for (const [id, c] of Object.entries(ATRS)) dados.atr[id] = lerAtributo([t(c), t(`${c}mod`)]).valor ?? n(c); // há quem escreva o modificador no campo grande
  for (const [id, c] of Object.entries(SAVES)) dados.resist[id] = n(c);
  for (const [id, c] of Object.entries(PERICIAS)) dados.pericias[id] = n(c);
  for (const [id, c] of Object.entries(MOEDAS)) { const v = n(c); if (v !== undefined) dados.moedas[id] = v; }
  for (let num = 1; num <= 12; num++) {
    const linha = [t(num === 1 ? 'wpnname' : `wpnname${num}`), t(`wpn${num}atkbonus`), t(`wpn${num}damage`)];
    if (linha[0]) dados.ataques.push(linha.filter(Boolean));
  }
  const magias = [];
  for (const [k, v] of mapa) if (/^spells\d+$/.test(k) && v) magias.push(String(v).trim());
  if (magias.length) dados.magias['?'] = magias;
  if (mapa.has('maxhp')) completarBeyond(dados, mapa, lista, chave);
  return dados;
}
