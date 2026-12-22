// Criaturas da aba Companheiros: as do SRD, com números fixos, e as do Caldeirão de Tasha, cujos números
// seguem o personagem (espíritos das magias Invocar… e companheiros de classe). O companheiro guarda os
// números já calculados, para o jogador poder mudar; `escala` diz de que cálculo eles vieram.
import { CRIATURAS, CRIATURAS_FORMULA } from '../dados/carregar.js';
import { calcularUsos, degrauDaFormula } from './usos.js';
import { get, classePorUid } from './calculos.js';
import { magiaPorId, naLista } from './catalogo.js';
import { ficha } from './estado.js';

const formulaPorId = new Map(CRIATURAS_FORMULA.map((c) => [c.id, c]));
/** O registro com fórmulas de um companheiro ("tce-bestial:ar" → Espírito Bestial), ou undefined. */
export const comFormula = (id) => formulaPorId.get(String(id || '').split(':')[0]);
/** Opções da criatura que tem formas: [["tce-bestial:ar", "Ar"], ...]. */
export const formasDe = (cr) => (cr.formas || []).map((f) => [`${cr.id}:${f.id}`, f.nome]);

/** "1d8+4+circulo" com o contexto → "1d8+7": soma os números e mantém os dados. */
export function danoDaFormula(formula, ctx) {
  const partes = degrauDaFormula(formula, ctx.nivel).split('+');
  const dados = partes.filter((p) => /^\d*d\d+$/.test(p));
  const fixo = partes.filter((p) => !/^\d*d\d+$/.test(p)).reduce((s, p) => s + calcularUsos(p, ctx), 0);
  return dados.join('+') + (fixo ? `${fixo > 0 ? '+' : ''}${fixo}` : '');
}

function descricaoAcao(a, dano, ctx) {
  if (!a.dano) return a.d;
  if (a.semAcerto) return `${a.d} ${a.tipo.startsWith('PV') ? 'Dá' : 'Dano:'} ${dano} ${a.tipo}.`;
  const tipo = a.distancia ? 'à distância' : 'corpo a corpo';
  return `Ataque ${tipo}: ${ctx.ataque >= 0 ? '+' : ''}${ctx.ataque} para acertar, alcance ${a.alcance}. Acerto: ${dano} de dano ${a.tipo}.${a.d ? ` ${a.d}` : ''}`;
}

/** A criatura com os números prontos, no mesmo formato das do SRD. ctx: { nivel, prof, mod, ataque, cd, circulo }. */
export function calcularCriatura(cr, formaId, ctx) {
  const forma = cr.formas?.find((f) => f.id === formaId) || cr.formas?.[0] || {};
  const c = { ...cr, ...forma, id: forma.id ? `${cr.id}:${forma.id}` : cr.id, nome: cr.nome };
  if (forma.id) c.nome = cr.classe === 'patrulheiro' ? forma.nome : `${cr.nome} (${forma.nome})`;
  const conta = { ...ctx, acima: Math.max(0, (ctx.circulo || 0) - (cr.circulo || 0)), semMinimo: true };
  const acoes = [...(cr.acoes || []), ...(forma.acoes || [])].map((a) => {
    const dano = a.dano ? danoDaFormula(a.dano, conta) : '';
    const base = { n: a.n, d: descricaoAcao(a, dano, ctx) };
    if (!dano) return base;
    return { ...base, dano, tipo: a.tipo, acerto: a.semAcerto ? 0 : ctx.ataque, ...(a.semAcerto ? { semAcerto: true } : {}) };
  });
  if (cr.magia) {
    const n = Math.floor(ctx.circulo / 2);
    acoes.unshift({ n: 'Ataque Múltiplo', d: `${n} ${n === 1 ? 'ataque' : 'ataques'} por ação (metade do círculo do espaço).` });
  }
  return {
    ...c, formas: undefined, pericias: '', ca: calcularUsos(c.ca, conta), pv: Math.max(1, calcularUsos(c.pv, conta)),
    tracos: [...(forma.tracos || []), ...(cr.tracos || [])], acoes,
  };
}

/** A classe da ficha que dá os números: a da magia ou a do companheiro de classe. */
function classeDaCriatura(cr) {
  if (cr.classe) return ficha.classes.find((c) => c.classe === cr.classe);
  const daFicha = ficha.magia.lista.find((m) => m.srd === cr.magia);
  const magia = magiaPorId.get(cr.magia);
  return classePorUid(daFicha?.classeUid)
    || ficha.classes.find((c) => magia && naLista(magia, c.classe))
    || ficha.classes.find((c) => c.conj);
}

export function contextoDaCriatura(cr, circulo) {
  const c = classeDaCriatura(cr);
  return {
    nivel: Number(c?.nivel) || get('nivelTotal'), prof: get('prof'), mod: (atr) => get('mod', atr),
    ataque: get('ataqueMagia', c?.uid), cd: get('cdMagia', c?.uid),
    circulo: Math.min(9, Math.max(cr.circulo || 0, Number(circulo) || 0)),
  };
}

/** Criatura pelo id, já calculada para a ficha aberta. */
export function criaturaPorId(id, circulo) {
  const cr = comFormula(id);
  if (!cr) return CRIATURAS.find((c) => c.id === id);
  return calcularCriatura(cr, String(id).split(':')[1], contextoDaCriatura(cr, circulo));
}

const doAtaque = (a) => ({ n: a.n, acerto: a.acerto, dano: a.dano, tipo: a.tipo, ...(a.semAcerto ? { semAcerto: true } : {}) });
export const ataquesDaCriatura = (cr) => cr.acoes.filter((a) => (a.acerto ?? null) !== null).map(doAtaque);

/**
 * Refaz os números de um companheiro que segue o personagem quando a conta muda (nível, círculo, forma).
 * O que o jogador digitou continua valendo até lá; bônus de PV (ex.: Auxílio) são mantidos. Diz se mudou.
 */
export function atualizarEscala(cp) {
  const base = comFormula(cp.criatura);
  if (!base) return false;
  const cr = criaturaPorId(cp.criatura, cp.circulo);
  const chave = [cr.id, cr.ca, cr.pv, ...cr.acoes.map((a) => `${a.acerto ?? ''}${a.dano ?? ''}`)].join('|');
  const antes = cp.escala;
  if (antes?.chave === chave) return false;
  const outraForma = antes?.id !== cr.id;
  const cheio = cp.pv >= cp.pvMax;
  cp.pvMax = antes ? Math.max(1, cp.pvMax + cr.pv - antes.pv) : cr.pv;
  cp.pv = cheio || !antes ? cp.pvMax : Math.min(cp.pv, cp.pvMax);
  cp.ca = cr.ca;
  if (outraForma) Object.assign(cp, { desloc: cr.desloc, atr: { ...cr.atr }, acoes: ataquesDaCriatura(cr) });
  else for (const a of ataquesDaCriatura(cr)) Object.assign(cp.acoes.find((x) => x.n === a.n) || {}, a);
  cp.escala = { id: cr.id, chave, pv: cr.pv };
  return true;
}
