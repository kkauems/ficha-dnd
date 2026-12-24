// Sessão ao vivo: o que sai do aparelho do mestre e o que sai do aparelho do jogador.
// Só contas, sem rede nem tela. É aqui que os segredos do mestre ficam de fora: criatura
// escondida, PV e CA dos inimigos, iniciativas e notas nunca entram no que é publicado.
import { lerFeito } from './feito.js';
import { CONDICOES } from '../regras.js';
import { lerCor } from '../nucleo/cor.js';

/** Só consoantes: não forma palavra sem querer e não confunde O com 0 nem I com 1. */
const LETRAS = 'BCDFGHJKLMNPQRSTVWXYZ';
export function novoCodigo() {
  let c = '';
  while (c.length < 4) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    if (n < 252) c += LETRAS[n % LETRAS.length]; // 252 = 12 × 21: todas as letras com a mesma chance
  }
  return c;
}
/** O código como a pessoa digitou (minúsculas, espaços, traços) ou '' se não serve. */
export function lerCodigo(texto) {
  const c = String(texto || '').toUpperCase().replace(/[\s.-]/g, '');
  return /^[A-Z]{4}$/.test(c) ? c : '';
}

export const ESTADOS = { ileso: 'Ileso', ferido: 'Ferido', 'muito-ferido': 'Muito ferido', caido: 'Caído' };
export function estadoDe(pv, max) {
  if (!(max > 0)) return '';
  if (pv <= 0) return 'caido';
  return pv >= max ? 'ileso' : pv > max / 2 ? 'ferido' : 'muito-ferido';
}

const txt = (v, n = 80) => String(v ?? '').slice(0, n);
const num = (v) => Math.max(0, Math.min(99999, Math.floor(Number(v)) || 0));
const conds = (v) => (Array.isArray(v) ? CONDICOES.map((c) => c.id).filter((id) => v.includes(id)) : []);
const lerJSON = (t) => { try { const o = JSON.parse(t); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };

/** Resumo que o jogador manda ao mestre. `base` vem de resumoParaMestre(ficha). */
export function resumoDoJogador(ficha, base) {
  return {
    ...base,
    pv: num(ficha.pv.atual), temp: num(ficha.pv.temp), cond: conds(ficha.condicoes),
    conc: txt(ficha.concentracao), exaustao: num(ficha.exaustao),
    ...(ficha.forma ? { forma: { nome: txt(ficha.forma.nome), pv: num(ficha.forma.pv), max: num(ficha.forma.pvMax), ca: num(ficha.forma.ca) } } : {}), morto: ficha.morte?.falhas >= 3 || ficha.exaustao >= 6,
  };
}
/** Lê um resumo recebido. Vem do aparelho de outra pessoa: nada entra sem conferir. */
export function lerResumo(texto) {
  const r = lerJSON(texto);
  return {
    nome: txt(r.nome), classe: txt(r.classe, 120), ca: txt(r.ca, 6), pvMax: num(r.pvMax), perc: txt(r.perc, 6), intu: txt(r.intu, 6),
    inv: txt(r.inv, 6), cd: txt(r.cd, 20), cor: lerCor(r.cor), pv: num(r.pv), temp: num(r.temp), cond: conds(r.cond), conc: txt(r.conc),
    exaustao: Math.min(6, num(r.exaustao)), morto: Boolean(r.morto),
    ...(r.forma && typeof r.forma === 'object' ? { forma: { nome: txt(r.forma.nome), pv: num(r.forma.pv), max: num(r.forma.max), ca: num(r.forma.ca) } } : {}),
  };
}

/** Na Forma Selvagem quem se defende é a fera: é a CA dela que o mestre usa para julgar os ataques. */
export const resumoEmJogo = (r) => (r.forma ? { ...r, ca: String(r.forma.ca) } : r);

const vidaPublica = (r, modo) => ({
  estado: r.morto ? 'caido' : estadoDe(r.pv, r.pvMax),
  ...(modo === 'exato' ? { pv: r.pv, max: r.pvMax, temp: r.temp } : {}),
});

/**
 * De quem é a vez, para os jogadores. Na vez de uma criatura escondida, a marca fica em quem
 * agiu antes dela: nada na tela denuncia que existe alguém ali.
 */
export function vezPublica(ordem, vez, rodada) {
  let i = ordem.findIndex((x) => x.uid === vez);
  if (i < 0) return { vez: null, rodada };
  const serve = (x) => x.uid === vez || !(x.tipo === 'mon' && x.pvMax > 0 && x.pv <= 0);
  for (let n = 0; n < ordem.length; n++) {
    if (!ordem[i].oculto && serve(ordem[i])) return { vez: ordem[i].uid, rodada };
    if (--i < 0) { i = ordem.length - 1; rodada -= 1; }
    if (rodada < 1) return { vez: null, rodada: 1 };
  }
  return { vez: null, rodada: Math.max(1, rodada) };
}

/**
 * O estado que os jogadores recebem.
 * ordem: combatentes na ordem de iniciativa; participantes: [{ conta, resumo }];
 * contaDoCartao(uid do cartão) → conta de quem joga com ele; opcoes: { grupo: 'exato' | 'aprox', inimigos: 'aprox' | 'nada' }
 */
export function montarPublico({ nome, combate, ordem, seguinte, participantes, contaDoCartao, opcoes, feito = [] }) {
  const porConta = new Map(participantes.map((p) => [p.conta, p.resumo]));
  const emCombate = Boolean(combate.vez); // antes de "Começar combate" o mestre ainda está preparando
  // Antes do combate vão só o grupo e os aliados; os inimigos, só se o mestre mandar mostrar já.
  const aVista = (x) => !x.oculto && (emCombate || combate.aVista || x.tipo === 'pj' || x.aliado);
  const lista = ordem.filter(aVista).map((x) => {
    if (x.tipo === 'pj') {
      const conta = contaDoCartao(x.ref);
      const r = conta && porConta.get(conta);
      return {
        id: x.uid, tipo: 'pj', nome: x.nome, cond: conds([...x.cond, ...(r?.cond || [])]),
        ...(r ? { conta, ...(r.cor ? { cor: r.cor } : {}), ...vidaPublica(r, opcoes.grupo) } : {}),
      };
    }
    const estado = estadoDe(x.pv, x.pvMax);
    // Aliado mostra sempre o estado em palavras, nunca os números.
    return { id: x.uid, tipo: 'mon', ...(x.aliado ? { aliado: true } : {}), nome: x.apelido || x.nome, cond: conds(x.cond), estado: x.aliado || opcoes.inimigos === 'aprox' || estado === 'caido' ? estado : '' };
  });
  // Com troca de ordem só nesta rodada, a próxima começa com outra pessoa: o aviso de "próximo" precisa saber.
  const primeiro = emCombate && seguinte?.find((x) => aVista(x) && !(x.tipo === 'mon' && x.pvMax > 0 && x.pv <= 0));
  return {
    ...(primeiro ? { primeiro: primeiro.uid } : {}),
    v: 1, nome: txt(nome), emCombate, feito: lerFeito(feito.filter((x) => x.p)), ...(emCombate ? vezPublica(ordem, combate.vez, combate.rodada) : { vez: null, rodada: 1 }), lista,
    grupo: participantes.map(({ conta, resumo: r }) => ({ conta, nome: r.nome || 'Sem nome', classe: r.classe, cond: r.cond, exaustao: r.exaustao, ...(r.cor ? { cor: r.cor } : {}), ...vidaPublica(r, opcoes.grupo) }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
  };
}

/** Lê o estado recebido do mestre, com os campos sempre no formato que a tela espera. */
export function lerPublico(texto) {
  const p = lerJSON(texto);
  const pessoa = (x) => ({
    id: txt(x.id, 40), conta: txt(x.conta, 128), tipo: x.tipo === 'mon' ? 'mon' : 'pj', aliado: x.aliado === true, nome: txt(x.nome) || 'Sem nome', classe: txt(x.classe, 120), cor: lerCor(x.cor),
    cond: conds(x.cond), exaustao: Math.min(6, num(x.exaustao)), estado: Object.hasOwn(ESTADOS, x.estado) ? x.estado : '',
    pv: Number.isFinite(x.pv) ? num(x.pv) : null, max: num(x.max), temp: num(x.temp),
  });
  const lista = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').map(pessoa) : []);
  return { feito: lerFeito(p.feito), nome: txt(p.nome), emCombate: Boolean(p.emCombate), rodada: Math.max(1, num(p.rodada)), vez: p.vez ? txt(p.vez, 40) : null, primeiro: p.primeiro ? txt(p.primeiro, 40) : null, lista: lista(p.lista), grupo: lista(p.grupo) };
}

/** 'agora' se é a vez desta conta, 'proximo' se é a seguinte, '' se não. */
export function minhaVez(mesa, conta) {
  if (!mesa?.emCombate || !mesa.vez || !conta) return '';
  const ativos = mesa.lista.filter((x) => x.id === mesa.vez || !(x.tipo === 'mon' && x.estado === 'caido'));
  const i = ativos.findIndex((x) => x.id === mesa.vez);
  if (i < 0) return '';
  if (ativos[i].conta === conta) return 'agora';
  const depois = ativos[i + 1] || ativos.find((x) => x.id === mesa.primeiro) || ativos[0];
  return depois.conta === conta ? 'proximo' : '';
}
