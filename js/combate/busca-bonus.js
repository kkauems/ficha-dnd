// O que dá para receber de outro jogador e a busca disso: bônus comuns e todas as magias do app,
// por um pedaço do nome, em português ou inglês, com ou sem acento.
import { EFEITOS_MAGIA, resumoEfeito } from '../efeitos.js';
import { MAGIAS } from '../nucleo/catalogo.js';

// Bônus comuns que não são magia (o jogador ajusta os números).
const COMUNS = [
  { nome: 'Inspiração de Bardo', en: 'Bardic Inspiration', efeito: { ataque: '1d6', resist: '1d6', teste: '1d6', umaVez: true }, rodadas: 100, dica: 'Um uso: some o dado num ataque, teste ou resistência. O dado cresce com o nível do bardo (d8, d10, d12).' },
  { nome: 'Aura de Proteção (paladino)', en: 'Aura of Protection (paladin)', efeito: { resist: '' }, rodadas: 0, dica: 'Escreva em Resistências o modificador de Carisma do paladino. Vale enquanto você estiver a até 3 m dele.' },
  { nome: 'Ação Ajudar', en: 'Help action', efeito: { vant: { ataque: true, teste: true }, umaVez: true }, rodadas: 1, dica: 'Vantagem no próximo ataque ou teste.' },
  { nome: 'Inspiração Heroica / do mestre', en: 'Heroic / DM inspiration', efeito: { vant: { ataque: true, teste: true, resist: 'todas' }, umaVez: true }, rodadas: 0, dica: 'Vantagem numa rolagem à sua escolha.' },
];

const simples = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');

const daMagia = (magia) => ({ nome: magia.nome, en: magia.en || '', magia, efeito: EFEITOS_MAGIA[magia.id] || null });
const nomesDe = (x) => [x.nome, x.en, x.magia?.alt].filter(Boolean).map(simples);
// Montada a cada busca: as magias próprias entram e saem do catálogo com o app aberto.
const todos = () => [...COMUNS, ...MAGIAS.map(daMagia)];

/** 0 nome igual, 1 começo do nome, 2 começo de uma palavra, 3 meio; -1 não bate. */
function proximidade(nomes, busca) {
  const palavras = busca.split(' ');
  if (nomes.includes(busca)) return 0;
  if (nomes.some((n) => n.startsWith(busca))) return 1;
  const servem = nomes.filter((n) => palavras.every((p) => n.includes(p)));
  if (!servem.length) return -1;
  return servem.some((n) => palavras.every((p) => ` ${n}`.includes(` ${p}`))) ? 2 : 3;
}

/**
 * Bônus e magias que batem com a busca, os mais próximos primeiro e, entre iguais, os que têm números prontos.
 * Cada um: { nome, en, efeito (ou null), magia? , rodadas?, dica? }. Sem texto, só os bônus comuns.
 */
export function procurarBonus(texto, limite = 8) {
  const busca = simples(texto);
  if (!busca) return COMUNS;
  return todos()
    .map((x) => ({ x, p: proximidade(nomesDe(x), busca) }))
    .filter(({ p }) => p >= 0)
    .sort((a, b) => a.p - b.p || Boolean(b.x.efeito) - Boolean(a.x.efeito) || a.x.nome.localeCompare(b.x.nome, 'pt-BR'))
    .slice(0, limite)
    .map(({ x }) => x);
}

/** O bônus ou a magia com exatamente este nome, ou null. O nome em português vale antes do inglês. */
export function acharBonus(texto) {
  const busca = simples(texto);
  if (!busca) return null;
  const lista = todos();
  return lista.find((x) => simples(x.nome) === busca) || lista.find((x) => nomesDe(x).includes(busca)) || null;
}

/** Linha de apoio do resultado: o que é e o que muda na ficha. */
export function detalheBonus({ magia, efeito, dica }) {
  if (!magia) return dica;
  const partes = resumoEfeito(efeito);
  if (efeito?.pvMax) partes.push('PV máximo');
  if (efeito?.pvTemp) partes.push('PV temporários');
  return [
    magia.nivel === 0 ? 'Truque' : `${magia.nivel}º nível`,
    magia.fonte || '',
    partes.join(', ') || efeito?.nota || 'Sem números prontos',
  ].filter(Boolean).join(' · ');
}
