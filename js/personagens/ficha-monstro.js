// Transforma uma ficha de personagem (PDF ou arquivo do app) numa criatura, no formato de
// js/proprio/formato.js, para o mestre usar como aliado ou inimigo. A ficha aberta não muda.
import { ATRIBUTOS, PERICIAS, comSinal, classePorId, espacosPorNivel } from '../regras.js';
import { ficha, definirFicha } from '../nucleo/estado.js';
import { get, expressaoDano } from '../nucleo/calculos.js';
import { srdDaMagia } from '../nucleo/catalogo.js';
import { infoHabilidade } from '../nucleo/habilidades.js';
import { caEfetiva } from '../combate/efeitos-ativos.js';
import { listaCaracteristicas } from '../abas/caracteristicas.js';
import { magiaPronta } from '../magias/lista.js';
import { normalizarConteudo, novoIdProprio } from '../proprio/formato.js';

/** Marca, no conteúdo próprio, as criaturas que vieram de uma ficha: não têm ND nem XP. */
export const PACOTE_FICHA = 'Ficha importada';

const nomeDaClasse = (c) => `${c.nome || classePorId(c.classe)?.nome || 'Classe'} ${c.nivel}`;

function ataque(a) {
  const d = expressaoDano(a);
  const mod = d.mod ? `${d.mod > 0 ? '+' : '-'}${Math.abs(d.mod)}` : '';
  const resiste = a.modo === 'resist';
  const nota = [d.vezes > 1 ? `${d.vezes} ataques.` : '', a.descricao || ''].filter(Boolean).join(' ');
  return {
    n: a.nome || 'Ataque', d: nota, tipo: d.tipo,
    dano: d.dados ? `${d.dados}${mod}` : (d.mod > 0 ? String(d.mod) : ''),
    ...(resiste ? { cd: get('cdAtaque', a.uid), salva: a.resistAtr || '' } : a.modo === 'auto' ? {} : { acerto: get('acerto', a.uid) }),
  };
}

/** Conjuração da primeira classe que conjura, com as magias prontas (truques e preparadas). */
function conjuracao(f) {
  const classe = f.classes.find((c) => c.conj !== 'nenhuma');
  const prontas = f.magia.lista.filter(magiaPronta);
  if (!classe || !prontas.length) return null;
  const ids = (nivel) => prontas.filter((m) => Number(m.nivel) === nivel).map((m) => srdDaMagia(m)?.id).filter(Boolean);
  const soltas = prontas.filter((m) => !srdDaMagia(m)).map((m) => m.nome).filter(Boolean);
  const totais = espacosDe(f);
  return {
    atr: classe.atrConj || 'int', cd: get('cdMagia', classe.uid), acerto: get('ataqueMagia', classe.uid),
    nivel: Number(classe.nivel) || 0, aVontade: ids(0),
    espacos: totais.map((qtd, i) => [qtd, ids(i + 1)]),
    nota: soltas.length ? `Outras magias: ${soltas.join(', ')}.` : '',
  };
}

/** Espaços do 1º ao 9º círculo; o bruxo sem outra classe conjuradora usa os de pacto. */
function espacosDe(f) {
  const n = get('nivelConjurador');
  const totais = f.magia.espacosAuto ? espacosPorNivel(n) : f.magia.espacos.map((e) => Number(e.total) || 0);
  if (totais.some(Boolean)) return totais;
  const qtd = get('pactoTotal');
  const circulo = get('pactoCirculo');
  return qtd ? totais.map((_, i) => (i + 1 <= circulo ? qtd : 0)) : totais;
}

function tracos(f) {
  const quem = [f.raca, f.classes.map(nomeDaClasse).join(' / '), f.antecedente].filter(Boolean).join(' · ');
  const daClasse = f.classes.flatMap((c) => listaCaracteristicas(c).map(([, nome]) => ({ n: nome, d: infoHabilidade(nome)?.resumo || '' })));
  const suas = f.caracteristicas.map((x) => ({ n: x.nome || '', d: x.descricao || '' }));
  const livre = f.tracos?.trim() ? [{ n: 'Outras características', d: f.tracos }] : [];
  const todas = [{ n: 'Personagem', d: quem }, ...suas, ...livre, ...daClasse];
  // O molde guarda até 30: o que passar vira um resumo com os nomes.
  if (todas.length <= 30) return todas;
  return [...todas.slice(0, 29), { n: 'E mais', d: todas.slice(29).map((t) => t.n).join(', ') }];
}

function converter(f, id) {
  const pericias = PERICIAS.filter((p) => f.pericias[p.id]).map((p) => `${p.nome} ${comSinal(get('pericia', p.id))}`);
  return normalizarConteudo({
    id, categoria: 'monstro', em: Date.now(), pacote: PACOTE_FICHA,
    nome: (f.nome || '').trim() || 'Personagem sem nome',
    tipo: 'humanoide', tendencia: f.alinhamento, ca: caEfetiva(), pv: f.pv.max, desloc: f.deslocamento,
    atr: f.atr,
    salv: Object.fromEntries(ATRIBUTOS.filter((a) => f.resist[a.id]).map((a) => [a.id, get('resist', a.id)])),
    pericias: pericias.join(', '),
    sentidos: `Percepção passiva ${10 + get('pericia', 'percepcao')}`,
    tracos: tracos(f),
    acoes: f.ataques.map(ataque),
    conj: conjuracao(f),
  });
}

/** `des` é o modificador de iniciativa que a ficha usa. Devolve {criatura, iniciativa}. */
export function criaturaDaFicha(f, id = novoIdProprio()) {
  const antes = ficha;
  definirFicha(f);
  try {
    return { criatura: converter(f, id), iniciativa: get('iniciativa') };
  } finally {
    definirFicha(antes);
  }
}
