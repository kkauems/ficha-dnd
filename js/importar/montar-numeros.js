// Proficiências, iniciativa e ataques deduzidos dos números impressos no PDF. É refeito quando a pessoa
// corrige um atributo ou o nível na conferência (js/importar/rascunho.js).
import { novoUid, PERICIAS, ATRIBUTOS, modificador, bonusProficiencia } from '../regras.js';
import { DANOS_EN } from './monstro.js';

/** Perfil do valor lido: 0 sem proficiência, 1 proficiente, 2 especialista (pelo valor impresso). */
export function proficienciaPorValor(valor, mod, prof) {
  if (!Number.isFinite(valor)) return 0;
  if (valor >= mod + 2 * prof && prof > 0) return 2;
  return valor > mod ? 1 : 0;
}

const DANO_EN = new RegExp(`\\b(${Object.keys(DANOS_EN).join('|')})\\b(?!.*\\b(${Object.keys(DANOS_EN).join('|')})\\b)`, 'i');
const tipoDoDano = (texto) => texto.match(/ácido|contundente|concussão|cortante|elétrico|fogo$|força$|frio|necrótico|perfurante|psíquico|radiante|trovão|veneno$/i)?.[0].toLowerCase().replace('concussão', 'contundente')
  || DANOS_EN[texto.match(DANO_EN)?.[1].toLowerCase()] || '';

/** Uma linha de ataque: [nome, bônus, dano] ou { celulas, nota }. O atributo é o que fecha a conta do bônus impresso. */
function atacar(linha, ficha, pb) {
  const celulas = linha.celulas || linha;
  const bonusCel = celulas.find((c) => /^[+\-−]\d+$/.test(c.trim()));
  const texto = celulas.filter((c) => c !== bonusCel).join(' ').replace(/\s+/g, ' ').trim();
  const dado = texto.match(/(\d+d\d+)(?:\s*\+\s*(\d+))?/);
  const total = bonusCel ? Number(bonusCel.replace('−', '-')) : null;
  const pelaArma = /dest|\bdes\b|arremesso|besta|arco|pistola|fund|dex|ranged|bow|crossbow/i.test(texto) ? 'des' : 'for';
  const fecha = (a) => total !== null && total === modificador(ficha.atr[a]) + pb;
  const atr = fecha(pelaArma) ? pelaArma : ['for', 'des'].find(fecha) || pelaArma;
  const nome = texto.slice(0, dado ? dado.index : undefined).replace(/[\s\-–—:]+$/, '').trim() || texto;
  const mod = modificador(ficha.atr[atr]);
  const bonusDano = dado && dado[2] ? Number(dado[2]) : 0;
  const doAtributo = fecha(atr) && mod > 0 && bonusDano === mod; // cresce junto com o atributo
  return {
    uid: novoUid(), nome: nome.slice(0, 60), atr, prof: total === null || fecha(atr),
    bonus: total === null || fecha(atr) ? 0 : total - mod,
    dano: dado ? dado[1] : '', tipoDano: tipoDoDano(texto), somarMod: doAtributo || /\+\s*(dest|des|for|mod)/i.test(texto),
    bonusDano: doAtributo ? 0 : bonusDano,
    descricao: [texto, linha.nota].filter(Boolean).join(' · '),
  };
}

/** Preenche em `f` o que depende dos atributos e do nível dela. `tocadas`: caminhos que a pessoa já decidiu. */
export function aplicarNumeros(f, d, tocadas = new Set()) {
  const pb = bonusProficiencia(f.classes.reduce((s, c) => s + (Number(c.nivel) || 0), 0));
  for (const a of ATRIBUTOS) {
    if (tocadas.has(`resist.${a.id}`)) continue;
    const v = d.resist?.[a.id];
    if (Number.isFinite(d.marcas?.resist?.[a.id])) f.resist[a.id] = d.marcas.resist[a.id] > 0;
    else if (Number.isFinite(v)) f.resist[a.id] = proficienciaPorValor(v, modificador(f.atr[a.id]), pb) > 0;
  }
  for (const p of PERICIAS) {
    if (tocadas.has(`pericias.${p.id}`)) continue;
    const v = d.pericias?.[p.id];
    if (Number.isFinite(d.marcas?.pericias?.[p.id])) f.pericias[p.id] = d.marcas.pericias[p.id];
    else if (Number.isFinite(v)) f.pericias[p.id] = proficienciaPorValor(v, modificador(f.atr[p.atr]), pb);
  }
  const ini = parseInt(String(d.iniciativa ?? '').replace('−', '-'), 10);
  if (Number.isFinite(ini)) f.iniciativaBonus = ini - modificador(f.atr.des);
  f.ataques = (d.ataques || []).filter((l) => (l.celulas || l).join('').trim()).map((l) => atacar(l, f, pb));
}
