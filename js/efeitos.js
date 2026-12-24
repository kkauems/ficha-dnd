// Efeitos ativos de magias: o que cada magia muda na ficha de quem a recebe.
//
// Campos de um efeito do catálogo:
//   ca: n            soma na CA          caMin: n   CA mínima (Pele de Árvore)
//   caMago: true     CA vira 13 + DES se for maior (Armadura Arcana)
//   desloc: n        metros a mais       deslocX: n multiplica o deslocamento
//   pvMax: (nivel) => n   aumenta PV máximo e atual enquanto durar
//   pvTemp: (nivel) => expressão   PV temporários ao conjurar
//   ataque / resist / teste / dano: expressão somada nessas rolagens ('1d4', '-1d4', '1')
//   vant: { ataque, teste, resist: ['des'] | 'todas' }   vantagem automática
//   cond: id de condição posta enquanto durar
//   umaVez: true     acaba depois da primeira rolagem que usar o bônus
//   paraConjurador: true   o bônus é de quem conjurou, mesmo com outro alvo (Bruxaria)
//   padrao: 'outro'  alvo sugerido ao conjurar
//   nota: lembrete curto      aoAcabar: aviso quando termina

export const EFEITOS_MAGIA = {
  haste: {
    ca: 2, deslocX: 2, vant: { resist: ['des'] },
    nota: 'Ação extra: um ataque, Disparada, Desengajar, Esconder ou Usar Objeto.',
    aoAcabar: 'Letargia: o alvo não se move nem age até depois do próximo turno dele.',
  },
  shield: { ca: 5, nota: 'Também anula Mísseis Mágicos.' },
  'shield-of-faith': { ca: 2 },
  'mage-armor': { caMago: true, nota: 'Só vale sem armadura.' },
  bless: { ataque: '1d4', resist: '1d4' },
  bane: { ataque: '-1d4', resist: '-1d4', padrao: 'outro' },
  longstrider: { desloc: 3 },
  barkskin: { caMin: 16 },
  aid: { pvMax: (n) => 5 * Math.max(1, n - 1) },
  heroism: { nota: 'Imune a amedrontado; PV temporários iguais ao modificador de conjuração no começo de cada turno.' },
  'divine-favor': { dano: '1d4 radiante', soArma: true },
  'phb-hex': {
    dano: '1d6 necrótico', paraConjurador: true, padrao: 'outro',
    nota: 'O alvo tem desvantagem nos testes de um atributo à sua escolha.',
  },
  'hunters-mark': {
    dano: '1d6', soArma: true, paraConjurador: true, padrao: 'outro',
    nota: 'Vantagem em Percepção e Sobrevivência para achar o alvo.',
  },
  invisibility: { cond: 'invisivel', nota: 'Acaba se o alvo atacar ou conjurar uma magia.' },
  'greater-invisibility': { cond: 'invisivel' },
  fly: { nota: 'Deslocamento de voo de 18 m.' },
  blur: { nota: 'Ataques contra o alvo têm desvantagem (se o atacante depende da visão).' },
  'mirror-image': { nota: 'Três duplicatas podem desviar os ataques.' },
  'protection-from-evil-and-good': { nota: 'Aberrações, celestiais, elementais, fadas, corruptores e mortos-vivos têm desvantagem para atacar o alvo.' },
  'enlarge-reduce': { nota: 'Aumentar: vantagem em FOR e +1d4 de dano com armas. Reduzir: desvantagem em FOR e −1d4 de dano.' },
  jump: { nota: 'Distância de salto triplicada.' },
  'expeditious-retreat': { nota: 'Disparada como ação bônus.' },
  'false-life': { pvTemp: (n) => `1d4+${4 + 5 * Math.max(0, n - 1)}` },
  stoneskin: { nota: 'Resistência a dano de concussão, cortante e perfurante não mágico.' },
  foresight: { vant: { ataque: true, teste: true, resist: 'todas' }, nota: 'Ataques contra o alvo têm desvantagem.' },
  'freedom-of-movement': { nota: 'Terreno difícil e magias não reduzem o deslocamento; escapa de agarrões com 1,5 m de movimento.' },
  'death-ward': { nota: 'Na primeira vez que cairia a 0 PV, fica com 1 PV.' },
  resistance: { resist: '1d4', umaVez: true },
  guidance: { teste: '1d4', umaVez: true },
  'magic-weapon': { nota: 'Arma mágica: +1 no ataque e no dano (+2 com espaço de 4º, +3 com 6º).' },
  'spider-climb': { nota: 'Escala superfícies e tetos; deslocamento de escalada igual ao normal.' },
  darkvision: { nota: 'Visão no escuro de 18 m.' },
  'see-invisibility': { nota: 'Vê criaturas e objetos invisíveis e no plano Etéreo.' },
  'pass-without-trace': { nota: '+10 em Furtividade; não deixa rastros.' },
  shillelagh: { nota: 'Bordão ou clava usa o atributo de conjuração e causa 1d8.' },
  'warding-bond': { ca: 1, resist: '1', nota: 'Resistência a todo dano; quem conjurou sofre o mesmo dano.' },
  'holy-aura': { vant: { resist: 'todas' }, nota: 'Ataques contra os alvos têm desvantagem.' },
  'true-strike': { vant: { ataque: true }, umaVez: true },
  'beacon-of-hope': { vant: { resist: ['sab'] }, nota: 'Vantagem em resistências contra a morte; curas recuperam o máximo.' },
  'protection-from-energy': { nota: 'Resistência a um tipo: ácido, elétrico, fogo, frio ou trovão.' },
  slow: { ca: -2, deslocX: 0.5, padrao: 'outro', nota: '−2 em resistências de DES, sem reações, só uma ação ou ação bônus por turno.' },
  'phb-armor-of-agathys': { pvTemp: (n) => String(5 * Math.max(1, n)), nota: 'Quem acertar corpo a corpo sofre 5 de frio por nível.' },
  'gaseous-form': { nota: 'Voo de 3 m, resistência a dano não mágico.' },
  'water-walk': { nota: 'Anda sobre líquidos.' },
  'feather-fall': { nota: 'Cai devagar, sem dano de queda.' },
  sanctuary: { nota: 'Quem quiser atacar o alvo faz um teste de SAB antes.' },
  polymorph: { padrao: 'outro', nota: 'O alvo vira outra criatura, com os PV dela.' },
  'phb-elemental-weapon': { ataque: '1', dano: '1d4', nota: 'Arma elemental: +1 no ataque e +1d4 de dano do tipo escolhido.' },
  'mind-blank': { nota: 'Imune a dano psíquico, leitura de mente e adivinhação.' },
  etherealness: { nota: 'No plano Etéreo.' },
  'xge-zephyr-strike': { desloc: 9, nota: 'Sem ataques de oportunidade; um ataque com vantagem e +1d8 de força.' },
  'xge-absorb-elements': { nota: 'Resistência ao tipo recebido; +1d6 do tipo no próximo ataque corpo a corpo.' },
  'xge-earthbind': { padrao: 'outro', nota: 'Deslocamento de voo cai a 0; o alvo desce devagar.' },
  'xge-shadow-of-moil': { nota: 'Resistência a radiante; quem ataca você sofre 2d8 necrótico.' },
  'xge-warding-wind': { nota: 'Desvantagem em ataques à distância contra você; vantagem contra vento e gás.' },
  'xge-guardian-of-nature': { nota: 'Fera Primal (+9 m, vantagem em ataques de arma) ou Árvore Grande (PV temporários, vantagem em Des).' },
  'xge-invulnerability': { nota: 'Imune a todo dano.' },
  'tce-mind-sliver': { resist: '-1d4', umaVez: true, padrao: 'outro', nota: 'Só na próxima resistência, até o fim do seu próximo turno.' },
  'tce-intellect-fortress': { vant: { resist: ['int', 'sab', 'car'] }, nota: 'Resistência a dano psíquico.' },
  'tce-spirit-shroud': { dano: '1d8', nota: 'Só contra quem está a até 3 m (radiante, necrótico ou frio); o ferido não recupera PV até seu próximo turno.' },
  'tce-otherworldly-guise': { ca: 2, nota: 'Voo de 12 m, dois ataques, armas mágicas com o atributo de conjuração e imunidades do plano escolhido.' },
  'xge-primordial-ward': { nota: 'Resistência a ácido, frio, fogo, elétrico e trovão.' },
};

/** Rodadas (6 s) que cabem na duração de uma magia. 0 = sem limite ou instantânea. */
export function rodadasDe(texto) {
  const t = String(texto || '').toLowerCase();
  const n = Number((t.match(/(\d+)/) || [])[1]) || 1;
  if (/rodada/.test(t)) return n;
  if (/minuto/.test(t)) return n * 10;
  if (/hora/.test(t)) return n * 600;
  if (/dia/.test(t)) return n * 14400;
  return 0;
}

export const ehInstantanea = (duracao) => /instant/i.test(String(duracao || ''));

/** "8 rodadas", "54 min", "7 h 50 min" ou "sem limite". */
export function tempoRestante(r) {
  if (!r || r <= 0) return 'sem limite';
  if (r < 10) return `${r} rodada${r > 1 ? 's' : ''}`;
  const min = Math.ceil(r / 10);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto ? `${h} h ${resto} min` : `${h} h`;
}

const ATR_CURTO = { for: 'FOR', des: 'DES', con: 'CON', int: 'INT', sab: 'SAB', car: 'CAR' };

/** Pedaços curtos do que o efeito faz: "+2 CA", "deslocamento ×2"... */
export function resumoEfeito(cat, pvMaxAplicado = 0) {
  if (!cat) return [];
  const p = [];
  if (cat.ca) p.push(`${cat.ca > 0 ? '+' : '−'}${Math.abs(cat.ca)} CA`);
  if (cat.caMin) p.push(`CA mínima ${cat.caMin}`);
  if (cat.caMago) p.push('CA 13 + DES');
  if (cat.desloc) p.push(`+${cat.desloc} m de deslocamento`);
  if (cat.deslocX) p.push(cat.deslocX >= 1 ? `deslocamento ×${cat.deslocX}` : 'deslocamento pela metade');
  if (pvMaxAplicado) p.push(`+${pvMaxAplicado} PV máximo`);
  const sinal = (e) => (String(e).startsWith('-') ? `−${String(e).slice(1)}` : `+${e}`);
  if (cat.ataque && cat.ataque === cat.resist) p.push(`${sinal(cat.ataque)} em ataques e resistências`);
  else {
    if (cat.ataque) p.push(`${sinal(cat.ataque)} nos ataques`);
    if (cat.resist) p.push(`${sinal(cat.resist)} ${cat.umaVez ? 'numa resistência' : 'nas resistências'}`);
  }
  if (cat.ataqueMagia && cat.ataqueMagia === cat.cdMagia) p.push(`${sinal(cat.ataqueMagia)} no ataque e na CD de magia`);
  else {
    if (cat.ataqueMagia) p.push(`${sinal(cat.ataqueMagia)} no ataque mágico`);
    if (cat.cdMagia) p.push(`${sinal(cat.cdMagia)} na CD de magia`);
  }
  if (cat.teste) p.push(`${sinal(cat.teste)} ${cat.umaVez ? 'num teste de atributo' : 'nos testes'}`);
  if (cat.dano) p.push(`${sinal(cat.dano)} de dano`);
  const v = cat.vant || {};
  if (v.ataque) p.push(cat.umaVez ? 'vantagem no próximo ataque' : 'vantagem nos ataques');
  if (v.teste) p.push('vantagem nos testes');
  if (v.resist === 'todas') p.push('vantagem nas resistências');
  else if (v.resist) p.push(`vantagem em resistência de ${v.resist.map((a) => ATR_CURTO[a]).join(', ')}`);
  if (cat.cond === 'invisivel') p.push('invisível');
  return p;
}

/** CA com os efeitos. dex = modificador de Destreza de quem recebe. */
export function caComEfeitos(base, cats, dex) {
  let ca = Number(base) || 0;
  // Armadura Arcana troca o 10 da CA sem armadura por 13; o escudo (CA 12 + DES) continua somando.
  const comEscudo = ca === 12 + dex;
  for (const c of cats) if (c.caMago) ca = Math.max(ca, (comEscudo ? 15 : 13) + dex);
  for (const c of cats) if (c.caMin) ca = Math.max(ca, c.caMin);
  for (const c of cats) if (c.ca) ca += c.ca;
  return ca;
}

/** Deslocamento com os efeitos, mantendo o texto ("9 m" → "18 m"). */
export function deslocComEfeitos(texto, cats) {
  const t = String(texto || '');
  const m = t.match(/(\d+(?:[.,]\d+)?)/);
  if (!m) return t;
  let v = Number(m[1].replace(',', '.'));
  for (const c of cats) if (c.desloc) v += c.desloc;
  for (const c of cats) if (c.deslocX !== undefined) v *= c.deslocX;
  const fmt = (Math.round(v * 10) / 10).toString().replace('.', ',');
  return t.replace(m[1], fmt);
}
