// Descrições curtas de classes e raças (data/descricoes-regras.json), para entender o que cada uma é.
import { carregarDados } from './carregar.js';

const DESC = await carregarDados('descricoes-regras');

/** Descrição curta de uma classe ('classe') ou raça ('raca'); '' se não houver. */
export const descricaoRegra = (tipo, id) => DESC[`${tipo}:${id}`] || '';
