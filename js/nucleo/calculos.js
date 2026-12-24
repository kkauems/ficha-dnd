// Cálculos da ficha: valores automáticos (AUTO), valores personalizados e bônus de itens e estilos.
// Lê a ficha atual de estado.js; não toca no DOM, então roda nos testes (testes/calculos.test.js).
import {
  ATRIBUTOS, PERICIAS, modificador, bonusProficiencia, comSinal, nivelTotal,
  nivelConjurador, espacosPorNivel, espacosPacto, classePorId, recursoPreset,
} from '../regras.js';
import { ARMAS } from '../dados/carregar.js';
import { ANCESTRAIS, RECURSOS_RACA } from '../dados/opcoes.js';
import { calcularUsos } from './usos.js';
import { foiTrocada } from './opcionais.js';
import { MAGIAS } from './catalogo.js';
import { ficha } from './estado.js';

// ---------- cálculos ----------
// Todo número calculado tem um valor automático (AUTO) e pode ser personalizado:
// o valor personalizado fica em ficha.sobrescritas e vale até o jogador voltar ao automático.
// Os cálculos leem uns aos outros por get(), então um valor personalizado entra nos demais.

export const ataquePorUid = (uid) => ficha.ataques.find((a) => a.uid === uid);
export const classePorUid = (uid) => ficha.classes.find((c) => c.uid === uid);
export const companheiroPorUid = (uid) => ficha.companheiros.find((c) => c.uid === uid);
export const nomeClasse = (c) => c?.nome || classePorId(c?.classe)?.nome || 'Classe';

export function modAtaque(a) {
  if (a.atr === 'nenhum') return 0;
  if (a.atr === 'conj') return get('mod', classePorUid(a.classeUid)?.atrConj || 'int');
  if (a.atr === 'acuidade') return Math.max(get('mod', 'for'), get('mod', 'des'));
  return get('mod', a.atr);
}

export const recursoPorUid = (uid) => ficha.recursos.find((r) => r.uid === uid);

/** Máximo automático de um recurso de classe (ou o valor digitado, se for um recurso seu). */
export const presetDe = (id) => recursoPreset(id) || RECURSOS_RACA.find((x) => x.id === id);
/** Preset do recurso, se a classe (ou a raça) dele ainda existe na ficha. */
export function presetAtivo(r) {
  const p = presetDe(r.preset);
  if (!p) return null;
  return p.raca ? (ficha.racaId === p.raca ? p : null) : (classePorUid(r.classeUid) ? p : null);
}

export function maxAutoRecurso(r) {
  const p = presetAtivo(r);
  const c = classePorUid(r.classeUid);
  if (p) return p.max(c, (atr) => get('mod', atr));
  if (r.usos) return calcularUsos(r.usos, { nivel: Number(c?.nivel) || get('nivelTotal'), prof: get('prof'), mod: (atr) => get('mod', atr) });
  return Number(r.max) || 0;
}

/** O máximo segue o nível (preset da classe ou fórmula da habilidade) em vez de um número digitado? */
export const maximoAutomatico = (r) => Boolean(presetAtivo(r) || r.usos);

export const maxRecurso = (r) => Math.max(0, Math.floor(get('recursoMax', r.uid)) || 0);

/** Usos sem limite (ex.: Fúria no nível 20), a menos que o jogador tenha digitado um máximo. */
export function recursoIlimitado(r) {
  if (personalizado('recursoMax', r.uid)) return false;
  const p = presetAtivo(r);
  return Boolean(p?.ilimitado?.(classePorUid(r.classeUid)));
}

/** Em qual descanso o recurso volta: curto, longo ou nenhum. */
export function recargaDe(r) {
  if (r.recarga !== 'auto') return r.recarga;
  const p = presetAtivo(r);
  return p ? p.recarga(classePorUid(r.classeUid)) : 'longo';
}

export const nivelBruxo = () => ficha.classes
  .filter((c) => c.conj === 'pacto')
  .reduce((s, c) => s + (Number(c.nivel) || 0), 0);

const temTalento = (id) => (ficha.talentos || []).some((t) => t.id === id);
const nivelDe = (classe) => Number(ficha.classes.find((c) => c.classe === classe)?.nivel) || 0;
/** Pau para Toda Obra (bardo 2): meia proficiência onde não há proficiência. */
const meiaProficiencia = () => (nivelDe('bardo') >= 2 ? Math.floor(get('prof') / 2) : 0);
/** Aura de Proteção (paladino 6): Carisma, no mínimo +1, nas suas resistências. */
const auraDeProtecao = () => (nivelDe('paladino') >= 6 ? Math.max(1, get('mod', 'car')) : 0);

export const AUTO = {
  nivelTotal: () => nivelTotal(ficha.classes),
  prof: () => bonusProficiencia(get('nivelTotal')),
  mod: (atr) => modificador(ficha.atr[atr]),
  resist: (atr) => get('mod', atr) + (ficha.resist[atr] ? get('prof') : 0) + bonusFixoItens('resist') + auraDeProtecao(),
  pericia(id) {
    const p = PERICIAS.find((x) => x.id === id);
    return get('mod', p.atr) + (ficha.pericias[id] ? ficha.pericias[id] * get('prof') : meiaProficiencia());
  },
  passiva: () => 10 + get('pericia', 'percepcao') + (temTalento('phb-observador') ? 5 : 0),
  iniciativa: () => get('mod', 'des') + (Number(ficha.iniciativaBonus) || 0) + meiaProficiencia() + (temTalento('phb-alerta') ? 5 : 0) + (ficha.racaId === 'mpm-harengon' ? get('prof') : 0),
  acerto(uid) {
    const a = ataquePorUid(uid);
    if (!a) return 0;
    if (a.origem?.startsWith('magia:')) return get('ataqueMagia', a.classeUid) + (Number(a.bonus) || 0) + bonusFixoItens('ataque', uid);
    const arquearia = a.distancia && ['estilo-guerreiro', 'estilo-paladino', 'estilo-patrulheiro'].some((g) => temEscolha(g, 'arquearia')) ? 2 : 0;
    return modAtaque(a) + (a.prof ? get('prof') : 0) + (Number(a.bonus) || 0) + arquearia + bonusFixoItens('ataque', uid);
  },
  cdAtaque(uid) {
    const a = ataquePorUid(uid);
    if (!a) return 0;
    if (a.origem === 'sopro') return 8 + get('mod', 'con') + get('prof');
    return get('cdMagia', a.classeUid) + (Number(a.bonus) || 0);
  },
  dano(uid) {
    const a = ataquePorUid(uid);
    if (!a) return '—';
    return textoDano(expressaoDano(a));
  },
  cdMagia: (uid) => 8 + get('prof') + get('mod', classePorUid(uid)?.atrConj || 'int') + bonusFixoItens('cdMagia'),
  ataqueMagia: (uid) => get('prof') + get('mod', classePorUid(uid)?.atrConj || 'int') + bonusFixoItens('ataqueMagia'),
  nivelConjurador: () => nivelConjurador(ficha.classes),
  pactoTotal: () => espacosPacto(nivelBruxo()).total,
  pactoCirculo: () => espacosPacto(nivelBruxo()).circulo,
  peso: () => ficha.inventario.reduce((s, i) => s + (Number(i.qtd) || 0) * (Number(i.peso) || 0), 0),
  carga: () => (Number(ficha.atr.for) || 0) * 7.5,
  recursoMax: (uid) => { const r = recursoPorUid(uid); return r ? maxAutoRecurso(r) : 0; },
};

export const TEXTO = new Set(['dano']);

/** Quantos degraus de truque o personagem tem (níveis 5, 11 e 17 aumentam). */
export const degrauTruque = () => { const n = get('nivelTotal'); return 1 + (n >= 5) + (n >= 11) + (n >= 17); };
export const temEscolha = (grupo, item) => ficha.classes.some((c) => (c.escolhas?.[grupo] || []).includes(item))
  || (ficha.escolhasRaca?.[grupo] || []).includes(item);

/** Dados de dano de um ataque, já com a escala por nível: { vezes, dados, mod, tipo }. */
/** Artes Marciais: nas armas de monge o dado cresce com o nível, mesmo num ataque criado antes. */
function dadoDeMonge(a, dados) {
  const w = armaDoAtaque(a);
  const de = /^1d(\d+)$/.exec(dados);
  if (!w || !de || !(w.id === 'espada-curta' || (w.simples && !w.distancia && !(w.props || []).includes('2')))) return dados;
  const n = Number(ficha.classes.find((c) => c.classe === 'monge')?.nivel) || 0;
  const marcial = !n ? 0 : n >= 17 ? 10 : n >= 11 ? 8 : n >= 5 ? 6 : 4;
  return marcial > Number(de[1]) ? `1d${marcial}` : dados;
}

export function expressaoDano(a) {
  let dados = String(a.dano || '').trim();
  let vezes = Math.max(1, Number(a.vezes) || 1);
  const n = get('nivelTotal');
  if (a.escala === 'truque') dados = dados.replace(/^(\d*)d(\d+)/, (_, q, f) => `${(Number(q) || 1) * degrauTruque()}d${f}`);
  if (a.escala === 'raios') vezes = degrauTruque();
  if (a.escala === 'sopro') dados = `${2 + (n >= 6) + (n >= 11) + (n >= 16)}d6`;
  dados = dadoDeMonge(a, dados);
  let mod = (a.somarMod ? modAtaque(a) : 0) + (Number(a.bonusDano) || 0);
  if (/\bMOD\b/.test(dados)) {
    dados = dados.replace(/\s*\+\s*MOD\b/, '').trim();
    mod += get('mod', classePorUid(a.classeUid)?.atrConj || 'int');
  }
  if (a.origem === 'magia:eldritch-blast' && !a.somarMod && temEscolha('invocacoes', 'agonizante')) mod += get('mod', 'car');
  // Afinidade Elemental, Alma Radiante e Evocação somam numa só rolagem de dano, não em cada raio.
  const carac = bonusDanoCaracteristicas(a);
  const umRaio = vezes > 1 && a.origem?.startsWith('magia:') ? carac : 0;
  mod += carac - umRaio + bonusFixoItens('dano', a.uid);
  return { vezes, dados, mod, tipo: a.tipoDano || '', ...(umRaio > 0 ? { umRaio } : {}) };
}

export function textoDano({ vezes, dados, mod, tipo, umRaio }) {
  const parte = mod === 0 ? '' : mod > 0 ? `+${mod}` : `−${Math.abs(mod)}`;
  const base = dados ? `${dados}${parte}` : (mod ? String(mod) : '—');
  return `${vezes > 1 ? `${vezes}× ` : ''}${base}${tipo ? ` ${tipo}` : ''}${umRaio > 0 ? ` · +${umRaio} em um raio` : ''}`;
}
/** O pedaço do texto do dano que vale num raio só (ver textoDano). */
export const UM_RAIO = / · \+(\d+) em um raio/;
export const COM_SINAL = new Set(['prof', 'mod', 'resist', 'pericia', 'iniciativa', 'acerto', 'ataqueMagia']);
export const KG = new Set(['peso', 'carga']);

export const chaveDe = (tipo, arg) => (arg === undefined || arg === '' ? tipo : `${tipo}:${arg}`);

export function personalizado(tipo, arg) {
  const v = ficha.sobrescritas[chaveDe(tipo, arg)];
  return v !== undefined && v !== null && v !== '';
}

export function get(tipo, arg) {
  if (personalizado(tipo, arg)) {
    const v = ficha.sobrescritas[chaveDe(tipo, arg)];
    return TEXTO.has(tipo) ? String(v) : Number(v);
  }
  return AUTO[tipo](arg);
}

export const fmtKg = (n) => `${(Math.round(n * 10) / 10).toLocaleString('pt-BR')} kg`;

export function formatar(tipo, v) {
  if (COM_SINAL.has(tipo)) return comSinal(v);
  if (KG.has(tipo)) return fmtKg(v);
  return String(v);
}

export function rotulo(tipo, arg) {
  const atr = ATRIBUTOS.find((a) => a.id === arg)?.nome;
  switch (tipo) {
    case 'nivelTotal': return 'Nível total';
    case 'prof': return 'Bônus de proficiência';
    case 'mod': return `Modificador de ${atr}`;
    case 'resist': return `Teste de resistência de ${atr}`;
    case 'pericia': return PERICIAS.find((p) => p.id === arg)?.nome ?? 'Perícia';
    case 'passiva': return 'Percepção passiva';
    case 'iniciativa': return 'Iniciativa';
    case 'acerto': return `Acerto: ${ataquePorUid(arg)?.nome || 'ataque'}`;
    case 'dano': return `Dano: ${ataquePorUid(arg)?.nome || 'ataque'}`;
    case 'cdAtaque': return `CD: ${ataquePorUid(arg)?.nome || 'ataque'}`;
    case 'cdMagia': return `CD de magia: ${nomeClasse(classePorUid(arg))}`;
    case 'ataqueMagia': return `Ataque mágico: ${nomeClasse(classePorUid(arg))}`;
    case 'nivelConjurador': return 'Nível de conjurador';
    case 'pactoTotal': return 'Espaços de pacto';
    case 'pactoCirculo': return 'Círculo dos espaços de pacto';
    case 'peso': return 'Peso carregado (kg)';
    case 'carga': return 'Capacidade de carga (kg)';
    case 'recursoMax': return `Usos de ${recursoPorUid(arg)?.nome || 'recurso'}`;
    default: return 'Valor';
  }
}

export const calc = {
  nivel: () => get('nivelTotal'),
  prof: () => get('prof'),
  nivelConjurador: () => get('nivelConjurador'),
  /** Totais de espaços do 1º ao 9º círculo (automático ou definidos à mão). */
  espacosTotais: () => (ficha.magia.espacosAuto
    ? espacosPorNivel(get('nivelConjurador'))
    : ficha.magia.espacos.map((e) => Number(e.total) || 0)),
  pacto: () => ({ total: Math.max(0, get('pactoTotal')), circulo: get('pactoCirculo') }),
  classe: classePorUid,
  /** Espaços do círculo i+1, somando os criados com Fonte de Magia. */
  espaco: (i) => calc.espacosTotais()[i] + (ficha.magia.extras[i] || 0),
};

// Itens mágicos: viram efeitos permanentes enquanto estiverem ativos.
export const itemAtivo = (it) => Boolean(it?.magico) && (!it.sintonia || Boolean(it.sintonizado));
/** Itens que o personagem pode ter em sintonia: 3, ou 4, 5 e 6 para artífice dos níveis 10, 14 e 18. */
export function limiteSintonia() {
  const n = Math.max(0, ...ficha.classes.filter((c) => c.classe === 'artifice').map((c) => Number(c.nivel) || 0));
  return n >= 18 ? 6 : n >= 14 ? 5 : n >= 10 ? 4 : 3;
}
export function catDoItem(it) {
  const b = it.bonus || {};
  const cat = {};
  if (Number(b.ca)) cat.ca = Number(b.ca);
  for (const k of ['desloc', 'ataqueMagia', 'cdMagia']) if (Number(b[k])) cat[k] = Number(b[k]);
  for (const k of ['ataque', 'dano', 'resist']) {
    const v = String(b[k] ?? '').trim().replace(/^\+/, '');
    if (v && v !== '0') cat[k] = v;
  }
  return cat;
}
export const ehNumero = (v) => /^[+-]?\d+$/.test(String(v ?? '').trim());
/** Bônus fixos (números) dos itens ativos: já entram no acerto, no dano e nas resistências mostrados. */
/** Itens mágicos com bônus de ataque/dano: marcar ou desmarcar aqui muda a mesma escolha do item. */
/** Se o bônus de ataque/dano de um item vale neste ataque: em todos, em nenhum ou só nos marcados. */
/** O ataque é de uma magia ou do sopro, não de uma arma. */
export const ehDeMagia = (ataqueUid) => /^(magia:|sopro)/.test(ataquePorUid(ataqueUid)?.origem || '');
export function valeNoAtaque(ef, ataqueUid) {
  if (!ef.item) return !ef.ataqueUid || ef.ataqueUid === ataqueUid;
  if (ef.alcance === 'todos' && ehDeMagia(ataqueUid)) return false; // arma +1 não melhora magia
  if (ef.alcance === 'nenhum') return false;
  if (ef.alcance === 'alguns') return Boolean(ataqueUid) && ef.ataques.includes(ataqueUid);
  return true;
}
export function bonusFixoItens(campo, ataqueUid) {
  return efeitosItens().reduce((soma, ef) => {
    if (!ehNumero(ef.cat[campo])) return soma;
    if ((campo === 'ataque' || campo === 'dano') && !valeNoAtaque(ef, ataqueUid)) return soma;
    return soma + Number(ef.cat[campo]);
  }, 0);
}
export const efeitosItens = () => ficha.inventario.filter(itemAtivo)
  .map((it) => ({ uid: `item:${it.uid}`, nome: it.nome || 'Item mágico', alvos: [{ tipo: 'eu' }], proprio: true, item: true, alcance: it.bonus?.alcance || 'todos', ataques: it.bonus?.ataques || [], cat: catDoItem(it) }))
  .filter((ef) => Object.keys(ef.cat).length);

/** Bônus de dano que vem de características (ex.: Alma Radiante, Afinidade Elemental). */
// ---------- estilos de luta (guerreiro, paladino, patrulheiro) ----------

export const temEstilo = (id) => ['estilo-guerreiro', 'estilo-paladino', 'estilo-patrulheiro'].some((g) => temEscolha(g, id));
export const armaDoAtaque = (a) => (a?.origem?.startsWith('arma:') ? ARMAS.find((w) => w.id === a.origem.slice(5)) : null);
export const ataqueDeArmaCorpo = (a) => a && !a.distancia && !a.origem?.startsWith('magia:') && a.origem !== 'sopro';
/** Duelismo: +2 de dano com arma corpo a corpo de uma mão (não vale em armas de duas mãos). */
export const usaDuelismo = (a) => temEstilo('duelismo') && !a.semEstilo && ataqueDeArmaCorpo(a) && !armaDoAtaque(a)?.props.includes('2');
/** Arma com a propriedade arremesso (o ataque com ela pode ser marcado como arremessado). */
export const ehDeArremesso = (a) => Boolean(armaDoAtaque(a)?.props.includes('r'));
/** Combate com Armas de Arremesso: +2 de dano no ataque à distância com arma de arremesso. */
export const usaArremesso = (a) => temEstilo('arremesso') && ehDeArremesso(a) && Boolean(a.distancia || a.arremessada);
/** Armas Grandes: rerrola 1 e 2 no dano de armas de duas mãos ou versáteis. */
export const usaArmasGrandes = (a) => temEstilo('armas-grandes') && !a.semEstilo && ataqueDeArmaCorpo(a) && ['2', 'v'].some((x) => armaDoAtaque(a)?.props.includes(x));
export const defesaAtiva = () => temEstilo('defesa') && !ficha.semArmadura;

export function bonusDanoCaracteristicas(a) {
  const deEstilo = (usaArremesso(a) ? 2 : 0) + (usaDuelismo(a) ? 2 : 0);
  if (deEstilo) return deEstilo;
  if (!a.origem?.startsWith('magia:')) return 0;
  const c = classePorUid(a.classeUid);
  if (!c) return 0;
  const n = Number(c.nivel) || 0;
  const id = a.origem.slice(6);
  const s = MAGIAS.find((m) => m.id === id);
  const tipo = String(a.tipoDano || '').toLowerCase();
  if (c.classe === 'bruxo' && c.subclasse === 'celestial' && n >= 6 && (tipo === 'radiante' || tipo === 'fogo')) return get('mod', 'car');
  if (c.classe === 'feiticeiro' && c.subclasse === 'draconica' && n >= 6) {
    const anc = ANCESTRAIS.find((x) => x.id === c.escolhas?.['ancestral-feiticeiro']?.[0]);
    if (anc && tipo === anc.dano) return get('mod', 'car');
  }
  if (c.classe === 'mago' && c.subclasse === 'evocacao' && n >= 10 && s?.escola === 'Evocação') return get('mod', 'int');
  if (c.classe === 'clerigo' && ['luz', 'conhecimento', 'sepultura', 'paz'].includes(c.subclasse) && n >= 8 && s?.nivel === 0
    && !foiTrocada(c, 'Conjuração Poderosa')) return get('mod', 'sab');
  return 0;
}
