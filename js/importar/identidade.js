// Classe, nível e raça escritos numa ficha, em português ou inglês, viram os ids do app.
import { CLASSES } from '../regras.js';
import { norm } from './geometria.js';

const CLASSES_EN = { artificer: 'artifice', barbarian: 'barbaro', bard: 'bardo', warlock: 'bruxo', cleric: 'clerigo', druid: 'druida',
  sorcerer: 'feiticeiro', fighter: 'guerreiro', rogue: 'ladino', wizard: 'mago', monk: 'monge', paladin: 'paladino', ranger: 'patrulheiro',
  artifice: 'artifice', barbara: 'barbaro', barda: 'bardo', bruxa: 'bruxo', cleriga: 'clerigo', druidesa: 'druida', feiticeira: 'feiticeiro', guerreira: 'guerreiro',
  ladina: 'ladino', ladrao: 'ladino', maga: 'mago', monja: 'monge', paladina: 'paladino', patrulheira: 'patrulheiro', guardiao: 'patrulheiro' };
const idDaClasse = (nome) => CLASSES.find((c) => norm(c.nome) === nome)?.id || CLASSES_EN[nome] || '';
const RACAS_REGRA = [
  [/humano variante|variant human/, 'humano-variante'], [/humano|human/, 'humano'],
  [/meio.?elfo|half.?elf/, 'meio-elfo'], [/meio.?orc|half.?orc/, 'meio-orc'],
  [/drow|dark elf|elfo negro/, 'drow'], [/elfo da floresta|wood elf/, 'elfo-floresta'], [/elfo|elf/, 'alto-elfo'],
  [/anao da montanha|mountain dwarf/, 'anao-montanha'], [/anao|dwarf/, 'anao-colina'],
  [/robusto|stout/, 'halfling-robusto'], [/halfling|hobbit/, 'halfling-pes-leves'],
  [/gnomo da floresta|forest gnome/, 'gnomo-floresta'], [/gnomo|gnome/, 'gnomo-rochas'],
  [/draconato|dragonborn/, 'draconato'], [/tiefling/, 'tiefling'],
];

export const idDaRaca = (texto) => {
  const n = norm(texto);
  if (!n) return '';
  return RACAS_REGRA.find(([re]) => re.test(n))?.[1] || 'outra';
};

/** "Bruxo Nivel 15", "Fighter 3 / Rogue 2", "Mago (Evocação) 5" → [{ id, nome, nivel }]. */
export function lerClasses(texto) {
  const lista = [];
  const limpo = String(texto || '').replace(/\([^)]*\)/g, ' ');
  for (const parte of limpo.split(/[/,+&]|\s+e\s+|\s+and\s+/i)) {
    const m = parte.match(/^\s*(?:n[ií]vel|level|lvl)?\s*(\d{1,2})\s+(.+?)\s*$/i)
      || parte.match(/^\s*(.+?)\s*(?:n[ií]vel|level|lvl|nv\.?)?\s*(\d{1,2})\s*$/i);
    if (!m) continue;
    const [nivelTxt, nome] = /^\d/.test(m[1]) ? [m[1], m[2]] : [m[2], m[1]];
    const n = norm(nome).replace(/\b(nivel|level|lvl)\b/g, '').trim();
    // "Battle Master Fighter 5": a classe pode estar no meio, com a subclasse junto.
    const id = idDaClasse(n) || n.split(' ').map(idDaClasse).find((x) => x && x !== 'outra') || '';
    lista.push({ id: id === 'outra' ? '' : id, nome: nome.trim(), nivel: Math.min(20, Math.max(1, Number(nivelTxt))) });
  }
  if (lista.some((c) => c.id)) return lista;
  // "Bárbaro 6 · Guardião Ancestral": o nível não é a última coisa escrita.
  const palavras = norm(limpo).split(' ');
  const solta = palavras.map((p, i) => ({ id: idDaClasse(p), nome: p, nivel: Number(palavras[i + 1]) })).find((c) => c.id && c.id !== 'outra' && c.nivel >= 1 && c.nivel <= 20);
  return solta ? [solta] : lista;
}

