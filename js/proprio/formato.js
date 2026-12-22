// Formato do conteúdo próprio (raças, magias, itens e monstros criados pela pessoa).
// Tudo o que entra (editor, pacote, ficha de outra pessoa, nuvem) passa por normalizarConteudo():
// só ficam os campos conhecidos, com o tipo e o tamanho certos. O resto do app escapa os textos ao desenhar.
import { ATRIBUTOS, CLASSES } from '../regras.js';

export const CATEGORIAS = [
  { id: 'raca', nome: 'Raça', plural: 'Raças', nova: 'Nova raça' },
  { id: 'magia', nome: 'Magia', plural: 'Magias', nova: 'Nova magia' },
  { id: 'item', nome: 'Item', plural: 'Itens', nova: 'Novo item' },
  { id: 'monstro', nome: 'Monstro', plural: 'Monstros', nova: 'Novo monstro' },
];
export const categoriaPorId = (id) => CATEGORIAS.find((c) => c.id === id) || null;

export const ESCOLAS = ['Abjuração', 'Adivinhação', 'Conjuração', 'Encantamento', 'Evocação', 'Ilusão', 'Necromancia', 'Transmutação'];
export const TIPOS_DANO = ['ácido', 'contundente', 'cortante', 'elétrico', 'fogo', 'força', 'frio', 'necrótico', 'perfurante', 'psíquico', 'radiante', 'trovão', 'veneno'];
export const TAMANHOS = ['Miúdo', 'Pequeno', 'Médio', 'Grande', 'Enorme', 'Imenso'];
export const RARIDADES = ['', 'Comum', 'Incomum', 'Raro', 'Muito raro', 'Lendário', 'Artefato'];
export const TIPOS_ITEM = ['Equipamento', 'Arma', 'Armadura', 'Escudo', 'Item maravilhoso', 'Poção', 'Pergaminho', 'Anel', 'Varinha', 'Cajado', 'Bastão', 'Munição'];
export const TIPOS_CRIATURA = ['aberração', 'besta', 'celestial', 'constructo', 'corruptor', 'dragão', 'elemental', 'fada', 'gigante', 'humanoide', 'limo', 'monstruosidade', 'morto-vivo', 'planta'];
export const NDS = [0, 0.125, 0.25, 0.5, ...Array.from({ length: 30 }, (_, i) => i + 1)];
export const CLASSES_MAGIA = CLASSES.filter((c) => c.id !== 'outra').map((c) => c.id);
const ATRS = ATRIBUTOS.map((a) => a.id);

export const MAX_LISTA = 1000; // conteúdos num pacote ou no acervo
export const ID_PROPRIO = /^cp-[a-z0-9]{6,24}$/;
export const ehProprio = (id) => typeof id === 'string' && ID_PROPRIO.test(id);
export const novoIdProprio = () => `cp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8).padEnd(6, '0')}`;
const novoIdTraco = () => Math.random().toString(36).slice(2, 9).padEnd(6, '0');

// ---------- peças: cada uma recebe um valor qualquer e devolve um valor válido ----------

const ehObjeto = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
/** Texto sem caracteres de controle (fica a quebra de linha), com no máximo `max` caracteres. */
const texto = (max = 80, padrao = '') => (v) => {
  if (typeof v !== 'string' && typeof v !== 'number') return padrao;
  const t = String(v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]/g, ' ').replace(/[\u00a0\u2007\u202f]/g, ' ');
  return t.slice(0, max);
};
const linha = (max = 80, padrao = '') => (v) => texto(max, padrao)(v).replace(/\s*\n\s*/g, ' ');
const numero = (min, max, padrao = 0, casas = 0) => (v) => {
  const n = v === '' || v === null || typeof v === 'object' ? NaN : Number(typeof v === 'string' ? v.replace(',', '.') : v);
  if (!Number.isFinite(n)) return padrao;
  const p = 10 ** casas;
  return Math.min(max, Math.max(min, Math.round(n * p) / p));
};
const sim = (v) => v === true;
const um = (opcoes, padrao = opcoes[0]) => (v) => (opcoes.includes(v) ? v : padrao);
const varios = (opcoes) => (v) => (Array.isArray(v) ? opcoes.filter((o) => v.includes(o)) : []);
const montar = (forma, v) => Object.fromEntries(Object.entries(forma).map(([k, fn]) => [k, fn(ehObjeto(v) && Object.hasOwn(v, k) ? v[k] : undefined)]));
const grupo = (forma) => (v) => montar(forma, v);
const lista = (forma, max = 30) => (v) => (Array.isArray(v) ? v.slice(0, max).filter(ehObjeto).map((x) => montar(forma, x)) : []);
/** Só os atributos com valor: { des: 5 }. */
const porAtributo = (min, max) => (v) => Object.fromEntries(ATRS.map((a) => [a, numero(min, max, null)(ehObjeto(v) ? v[a] : null)]).filter(([, n]) => n !== null && n !== 0));

const DADO = '\\d{1,2}d(?:100|20|12|10|8|6|4|3|2)';
const EXPR = new RegExp(`^(?:${DADO}|\\d{1,3})(?:[+-](?:${DADO}|\\d{1,3})){0,4}$`);
/** Dano ou bônus em dados: "2d6+3", "1d4", "2". O que não for isso vira ''. */
export function dados(v) {
  const t = linha(40)(v).toLowerCase().replace(/[−–]/g, '-').replace(/\s+/g, '').replace(/(^|[+-])d/g, '$11d').replace(/^\+/, '');
  return EXPR.test(t) && !/^0+$/.test(t) ? t : '';
}
const DADO_SIMPLES = /^[1-9]\d?d(?:100|20|12|10|8|6|4)$/;
/** Um grupo de dados só, sem soma ("1d6"): o que cresce por nível ou por círculo. */
export const dadoSimples = (v) => { const t = dados(v); return DADO_SIMPLES.test(t) ? t : ''; };
/** Bônus de item: número (também negativo) ou dado. */
export const bonus = (v) => { const t = linha(12)(v).replace(/[−–]/g, '-').replace(/\s+/g, ''); return /^-[1-9]\d?$/.test(t) ? t : dados(t); };
const idTraco = (v) => (typeof v === 'string' && /^[a-z0-9]{4,16}$/.test(v) ? v : novoIdTraco());
const idMagia = (v) => typeof v === 'string' && /^[a-z0-9-]{2,60}$/.test(v);
const idsMagia = (v) => (Array.isArray(v) ? v.filter(idMagia).slice(0, 60) : []);

// ---------- um molde por categoria ----------

const bloco = { n: linha(100), d: texto(3000) };
/** Bloco de criatura: com o contador de usos, opcional (0 = sem contador). */
const blocoCriatura = { ...bloco, usos: numero(0, 20) };
const acao = {
  ...blocoCriatura, acerto: numero(-10, 30, null), dano: dados, tipo: linha(60),
  cd: numero(1, 40, null), salva: um(['', ...ATRS]), rec: (v) => (/^[2-6](-6)?$/.test(String(v ?? '')) ? String(v) : ''),
};
const conjuracao = (v) => {
  if (!ehObjeto(v)) return null;
  const c = montar({ atr: um(ATRS, 'int'), cd: numero(1, 40, null), acerto: numero(-10, 30, null), nivel: numero(0, 30, 0), nota: texto(3000), aVontade: idsMagia }, v);
  c.porDia = (Array.isArray(v.porDia) ? v.porDia : []).filter(ehObjeto).slice(0, 9).map((x) => ({ n: numero(1, 20, 1)(x.n), m: idsMagia(x.m) }));
  c.espacos = (Array.isArray(v.espacos) ? v.espacos : []).filter(Array.isArray).slice(0, 9).map((x) => [numero(0, 20, 0)(x[0]), idsMagia(x[1])]);
  return c.cd !== null || c.acerto !== null || c.nota.trim() || c.aVontade.length || c.porDia.length || c.espacos.length ? c : null;
};

const MOLDES = {
  raca: {
    descricao: texto(3000), tamanho: um(TAMANHOS, 'Médio'), desloc: linha(60, '9 m'),
    bonus: porAtributo(-4, 6), escolha: numero(0, 6), idiomas: linha(200, 'Comum'),
    tracos: lista({ t: idTraco, n: linha(100), d: texto(3000), tipo: um(['P', 'A', 'B', 'R', 'E']), usos: numero(0, 20), recarga: um(['longo', 'curto']), min: numero(1, 20, 1) }),
  },
  magia: {
    nivel: numero(0, 9), escola: um(ESCOLAS, 'Evocação'), classes: varios(CLASSES_MAGIA),
    tempo: linha(120, '1 ação'), alcance: linha(120, '18 m'), comp: linha(300, 'V, S'), duracao: linha(120, 'Instantânea'), conc: sim, ritual: sim,
    descricao: texto(8000), superior: texto(3000),
    ataque: grupo({ modo: um(['', 'corpo', 'distancia', 'resist', 'auto']), resist: um(ATRS, 'des'), dano: dados, tipo: linha(60), sobe: dadoSimples, cresce: sim }),
  },
  item: {
    tipo: um(TIPOS_ITEM), raridade: um(RARIDADES), magico: sim, sintonia: sim, peso: numero(0, 5000, 0, 2), preco: linha(60), descricao: texto(5000),
    bonus: grupo({ ca: numero(-10, 10), desloc: numero(-30, 60, 0, 1), ataque: bonus, dano: bonus, resist: bonus, ataqueMagia: numero(-10, 10), cdMagia: numero(-10, 10) }),
    arma: grupo({ dano: dados, versatil: dados, tipo: um(TIPOS_DANO, 'cortante'), distancia: sim, acuidade: sim, marcial: sim, propriedades: linha(200) }),
    armadura: grupo({ ca: numero(0, 30, 11), dex: um(['total', 'max2', 'nenhum']), furt: sim }),
  },
  monstro: {
    en: linha(100), tamanho: um(TAMANHOS, 'Médio'), tipo: linha(80, 'humanoide'), tendencia: linha(80),
    ca: numero(0, 50, 10), caDesc: linha(100), pv: numero(1, 9999, 1), dv: dados, desloc: linha(160, '9 m'),
    atr: (v) => Object.fromEntries(ATRS.map((a) => [a, numero(1, 30, 10)(ehObjeto(v) ? v[a] : null)])),
    salv: porAtributo(-10, 30), pericias: linha(300), vulner: linha(300), resistencias: linha(400), imunidades: linha(400), imunCond: linha(300),
    sentidos: linha(300), idiomas: linha(300), nd: (v) => (NDS.includes(Number(v)) && v !== '' && v !== null && typeof v !== 'object' ? Number(v) : 0),
    tracos: lista(blocoCriatura), acoes: lista(acao), bonus: lista(blocoCriatura), reacoes: lista(blocoCriatura), lendN: numero(0, 10), lendarias: lista(blocoCriatura), conj: conjuracao,
  },
};

/** Um conteúdo novo, em branco, da categoria pedida. */
export const novoConteudo = (categoria) => normalizarConteudo({ id: novoIdProprio(), categoria, em: Date.now() });

/**
 * Devolve uma cópia limpa do conteúdo (só campos conhecidos e válidos) ou null se não dá para usar:
 * categoria desconhecida ou id fora do padrão. Nunca lança erro.
 */
export function normalizarConteudo(x) {
  if (!ehObjeto(x) || !Object.hasOwn(MOLDES, String(x.categoria)) || !ehProprio(x.id)) return null;
  return {
    id: x.id, categoria: x.categoria, nome: linha(100)(x.nome).trim(),
    ...montar(MOLDES[x.categoria], x),
    autor: linha(60)(x.autor).trim(), pacote: linha(80)(x.pacote).trim(),
    em: numero(0, 8.64e15)(x.em),
  };
}

/** Limpa uma lista: descarta o que não serve e fica só com o primeiro de cada id. */
export function normalizarLista(v) {
  const vistos = new Map();
  for (const x of Array.isArray(v) ? v.slice(0, MAX_LISTA) : []) {
    const c = normalizarConteudo(x);
    if (c && !vistos.has(c.id)) vistos.set(c.id, c);
  }
  return [...vistos.values()];
}

/** O conteúdo mudou de verdade? (ignora a data) */
export const iguais = (a, b) => JSON.stringify({ ...a, em: 0 }) === JSON.stringify({ ...b, em: 0 });
export const nomeConteudo = (x) => x.nome || categoriaPorId(x.categoria)?.nova || 'Sem nome';
