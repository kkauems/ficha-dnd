// Descrições curtas de classes e raças (data/descricoes-regras.json), para entender o que cada uma é.
import { carregarDados } from './carregar.js';

const DESC = await carregarDados('descricoes-regras');

/** Descrição curta de uma classe ('classe') ou raça ('raca'); '' se não houver. */
export const descricaoRegra = (tipo, id) => DESC[`${tipo}:${id}`] || '';

/** Descrição curta de um antecedente pelo nome (ignora maiúsculas e acentos); '' se não houver. */
export const descricaoAntecedente = (nome) => {
  const chave = String(nome || '').trim().toLowerCase();
  if (!chave) return '';
  const ach = Object.keys(DESC).find((k) => k.startsWith('antecedente:') && k.slice(12).toLowerCase() === chave);
  return ach ? DESC[ach] : '';
};
