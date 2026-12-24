// Transforma os dados lidos de um PDF (ver extrair-texto.js e extrair-campos.js) numa ficha do app.
// Entra sempre como personagem novo (id novo). `avisos` conta o que foi aproximado ou ficou de fora.
import { corDeNova } from '../nucleo/cor.js';
import { fichaNova, novaClasse, novoUid, bonusVazio, CLASSES, PERICIAS, ATRIBUTOS, modificador, bonusProficiencia } from '../regras.js';
import { MAGIAS, magiaPorId } from '../nucleo/catalogo.js';
import { novoId, normalizar } from '../armazenamento.js';
import { norm } from './geometria.js';

const CLASSES_EN = { artificer: 'artifice', barbarian: 'barbaro', bard: 'bardo', warlock: 'bruxo', cleric: 'clerigo', druid: 'druida',
  sorcerer: 'feiticeiro', fighter: 'guerreiro', rogue: 'ladino', wizard: 'mago', monk: 'monge', paladin: 'paladino', ranger: 'patrulheiro' };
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
    const classe = CLASSES.find((c) => norm(c.nome) === n) || CLASSES.find((c) => c.id === CLASSES_EN[n]);
    lista.push({ id: classe && classe.id !== 'outra' ? classe.id : '', nome: nome.trim(), nivel: Math.min(20, Math.max(1, Number(nivelTxt))) });
  }
  return lista;
}

const ALIAS_MAGIAS = { 'explosao mistica': 'eldritch-blast' }; // nomes da tradução da ficha padrão

const indiceMagias = (() => {
  let mapa = null;
  return (nome) => {
    if (!mapa) {
      mapa = new Map();
      for (const m of MAGIAS) for (const n of [m.nome, m.alt, m.en]) if (n) mapa.set(norm(n), m);
    }
    return mapa.get(norm(nome)) || magiaPorId.get(ALIAS_MAGIAS[norm(nome)]);
  };
})();

/** Perfil do valor lido: 0 sem proficiência, 1 proficiente, 2 especialista (pelo valor impresso). */
export function proficienciaPorValor(valor, mod, prof) {
  if (!Number.isFinite(valor)) return 0;
  if (valor >= mod + 2 * prof && prof > 0) return 2;
  return valor > mod ? 1 : 0;
}

function atacar(linha, ficha) {
  const bonusCel = linha.find((c) => /^[+\-−]\d+$/.test(c.trim()));
  const texto = linha.filter((c) => c !== bonusCel).join(' ').replace(/\s+/g, ' ').trim();
  const dado = texto.match(/(\d+d\d+)(?:\s*\+\s*(\d+))?/);
  const atr = /dest|\bdes\b|arremesso|besta|arco|pistola|fund|dex|ranged|bow|crossbow/i.test(texto) ? 'des' : 'for';
  const total = bonusCel ? Number(bonusCel.replace('−', '-')) : null;
  const nome = texto.slice(0, dado ? dado.index : undefined).replace(/[\s\-–—:]+$/, '').trim() || texto;
  const mod = modificador(ficha.atr[atr]);
  return {
    uid: novoUid(), nome: nome.slice(0, 60), atr, prof: total === null,
    bonus: total === null ? 0 : total - mod,
    dano: dado ? dado[1] : '', tipoDano: texto.match(/ácido|contundente|cortante|elétrico|fogo$|força$|frio|necrótico|perfurante|psíquico|radiante|trovão|veneno$/i)?.[0].toLowerCase() || '', somarMod: /\+\s*(dest|des|for|mod)/i.test(texto) || false,
    bonusDano: dado && dado[2] ? Number(dado[2]) : 0,
    descricao: texto,
  };
}

/** `dados`: o que os extratores devolvem. Resultado: { ficha, avisos }. */
export function montarFicha(d) {
  const avisos = [];
  const f = fichaNova();
  f.cor = corDeNova();
  f.nome = (d.nome || '').trim();
  f.antecedente = (d.antecedente || '').trim();
  f.alinhamento = (d.alinhamento || '').trim();
  f.xp = Number(String(d.xp || '').replace(/\D/g, '')) || 0;
  f.raca = (d.raca || '').trim();
  f.racaId = idDaRaca(f.raca);
  f.racaBonusAplicado = f.racaId; // os atributos do PDF já incluem o bônus da raça
  if (d.jogador) f.notas = `Jogador: ${d.jogador}`;

  const classes = lerClasses(d.classe);
  if (classes.length) {
    f.classes = classes.map((c) => { const k = novaClasse(c.id); k.nivel = c.nivel; if (!c.id) k.nome = c.nome; return k; });
    if (classes.some((c) => !c.id)) avisos.push('Classe fora da lista do app: ficou com o nome digitado (ajuste dados de vida e conjuração).');
  } else if (d.classe) avisos.push(`Não entendi a classe e o nível ("${d.classe}"): ficou nível 1.`);
  const nivel = f.classes.reduce((s, c) => s + c.nivel, 0);
  const pb = bonusProficiencia(nivel);

  for (const a of ATRIBUTOS) {
    if (Number.isFinite(d.atr?.[a.id])) f.atr[a.id] = d.atr[a.id];
    else avisos.push(`Atributo ${a.nome} não encontrado: ficou 10.`);
  }
  for (const a of ATRIBUTOS) {
    const v = d.resist?.[a.id];
    if (Number.isFinite(v)) f.resist[a.id] = proficienciaPorValor(v, modificador(f.atr[a.id]), pb) > 0;
  }
  for (const p of PERICIAS) {
    const v = d.pericias?.[p.id];
    if (Number.isFinite(v)) f.pericias[p.id] = proficienciaPorValor(v, modificador(f.atr[p.atr]), pb);
  }

  const max = Number(d.pvMax);
  if (Number.isFinite(max) && max > 0) {
    f.pv.max = max;
    const atual = parseInt(d.pvAtual, 10);
    f.pv.atual = Number.isFinite(atual) ? Math.min(atual, max) : max;
  } else avisos.push('Pontos de vida não encontrados: confira na aba Combate.');
  f.pv.temp = parseInt(d.pvTemp, 10) || 0;
  const ca = String(d.ca || '').match(/\d+/g);
  if (ca) {
    f.ca = Number(ca[0]);
    if (ca[1]) { f.caAlt.push({ uid: novoUid(), nome: 'CA alternativa (importada)', valor: Number(ca[1]) }); avisos.push(`CA "${d.ca}": usei ${ca[0]} e guardei ${ca[1]} como CA alternativa.`); }
  }
  const ini = parseInt(d.iniciativa, 10);
  if (Number.isFinite(ini)) f.iniciativaBonus = ini - modificador(f.atr.des);
  if (d.desloc) {
    const pes = String(d.desloc).trim().match(/^(\d+)\s*(?:ft\.?|feet|pés|pes)?$/i);
    // Ficha em inglês usa pés (30 ft = 9 m); número solto múltiplo de 5 também é tratado como pés.
    f.deslocamento = pes && Number(pes[1]) % 5 === 0 && Number(pes[1]) >= 10
      ? `${Math.round(Number(pes[1]) * 0.3 * 2) / 2} m` : String(d.desloc).replace(/(\d)m\b/, '$1 m');
  }
  if (d.inspiracao && /\d|x|✓/i.test(d.inspiracao)) f.inspiracao = 1;
  for (const [k, v] of Object.entries(d.moedas || {})) if (k in f.moedas) f.moedas[k] = Number(v) || 0;

  const h = f.historia;
  Object.assign(h, { idade: d.idade || '', altura: d.altura || '', peso: d.peso || '', olhos: d.olhos || '', pele: d.pele || '', cabelo: d.cabelo || '',
    aparencia: d.aparencia || '', personalidade: d.personalidade || '', ideais: d.ideais || '', vinculos: d.vinculos || '',
    defeitos: d.defeitos || '', historia: d.historia || '', aliados: d.aliados || '', tesouros: d.tesouro || '' });
  f.proficiencias = d.proficiencias || '';

  // Equipamento: uma linha vira um item.
  for (const linha of String(d.equipamento || '').split('\n').map((l) => l.trim()).filter(Boolean)) {
    const [nome, ...resto] = linha.split(' — ');
    f.inventario.push({ uid: novoUid(), nome: nome.slice(0, 80), qtd: 1, peso: 0, descricao: resto.join(' — '), magico: false, sintonia: false, sintonizado: false,
      bonus: bonusVazio() });
  }
  // Características: cada "Nível N — Nome" vira uma característica; o resto fica numa só.
  const cab = /^Nível\s+\d+\s*[—–-]\s*/m;
  const textoCar = d.caracteristicas || '';
  if (cab.test(textoCar)) {
    for (const parte of textoCar.split(/\n(?=Nível\s+\d+\s*[—–-])/)) {
      const [primeira, ...resto] = parte.split('\n');
      const m = primeira.match(/^(Nível\s+\d+\s*[—–-]\s*[^(]*\([^)]*\))\s*(.*)$/);
      f.caracteristicas.push({ uid: novoUid(), nome: (m ? m[1] : primeira).slice(0, 80), origem: 'Importada do PDF', tipo: 'P', descricao: [m?.[2], ...resto].filter(Boolean).join('\n') });
    }
  } else if (textoCar.trim()) f.caracteristicas.push({ uid: novoUid(), nome: 'Características e habilidades', origem: 'Importada do PDF', tipo: 'P', descricao: textoCar });
  if ((d.outras || '').trim()) f.caracteristicas.push({ uid: novoUid(), nome: 'Outras características e habilidades', origem: 'Importada do PDF', tipo: 'P', descricao: d.outras });

  for (const l of d.ataques || []) { if (l.join('').trim()) f.ataques.push(atacar(l, f)); }

  // Magias: ligadas à primeira classe que conjura.
  const conj = f.classes.find((c) => c.conj !== 'nenhuma');
  const atrC = norm(d.atrConj || '').slice(0, 3);
  const mapaAtr = { for: 'for', str: 'for', des: 'des', dex: 'des', con: 'con', int: 'int', sab: 'sab', wis: 'sab', car: 'car', cha: 'car' };
  if (conj && mapaAtr[atrC]) conj.atrConj = mapaAtr[atrC];
  let semNome = 0;
  for (const [nivelTxt, nomes] of Object.entries(d.magias || {})) {
    for (const nome of nomes) {
      const s = indiceMagias(nome);
      if (!s) semNome++;
      f.magia.lista.push({ uid: novoUid(), srd: s?.id, nomeEn: s?.en, nome: s ? s.nome : nome, nivel: s ? s.nivel : (Number(nivelTxt) || 0), preparada: true,
        classeUid: conj?.uid || '', oculta: false, tags: [], notas: '' });
    }
  }
  if (semNome) avisos.push(`${semNome} magia(s) não estão na lista do app: entraram só com o nome.`);
  if (Object.keys(d.magias || {}).length && !conj) avisos.push('Há magias, mas a classe não conjura no app: escolha a classe que conjura na aba Magias.');

  const ficha = normalizar(f);
  ficha.id = novoId();
  return { ficha, avisos };
}
