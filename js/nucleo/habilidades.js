// Tipo de cada habilidade (ação, ação bônus, reação, passiva...), recarga e resumo curto, de data/habilidades.json.
import { HABILIDADES } from '../dados/carregar.js';
import { racaPorId } from '../regras.js';
import { ficha } from './estado.js';

export const TIPOS_HAB = {
  A: 'Ação', B: 'Ação bônus', R: 'Reação', E: 'Ativa', P: 'Passiva', M: 'Escolha',
};
export const RECARGAS_HAB = { c: 'Descanso curto', l: 'Descanso longo', cl: 'Curto ou longo' };
/** Grupos do filtro da aba: o que cada botão mostra. */
export const FILTROS_HAB = [
  ['', 'Todas', null],
  ['ativas', 'Ativas', ['A', 'B', 'R', 'E']],
  ['A', 'Ação', ['A']],
  ['B', 'Ação bônus', ['B']],
  ['R', 'Reação', ['R']],
  ['P', 'Passivas', ['P']],
  ['M', 'Escolhas', ['M']],
];

/** Nome sem o que vem entre parênteses: "Fúria (3 usos)" → "Fúria". */
const base = (nome) => String(nome).replace(/\s*\(.*\)\s*$/, '').trim();

/** { tipo, recarga, resumo, usos? } de uma habilidade pelo nome (usos: fórmula de js/nucleo/usos.js); sem registro vale passiva sem resumo. */
export function infoHabilidade(nome) {
  const daRaca = racaPorId(ficha?.racaId)?.detalhes?.get(nome); // raça própria: o texto é da pessoa
  if (daRaca) return { ...daRaca, proprio: true };
  const n = base(nome);
  const tem = (k) => Object.hasOwn(HABILIDADES, k) && HABILIDADES[k];
  const r = tem(nome) || tem(n); // o nome inteiro primeiro: "Aproveitar o Poder Divino (clérigo)"
  if (r) return { tipo: r[0], recarga: r[1], resumo: r[2], usos: r[3] || '' };
  if (/^Canalizar Divindade:/.test(n)) return { tipo: 'A', recarga: 'cl', resumo: 'Opção de Canalizar Divindade.' };
  if (/^Característica d/.test(n)) return { tipo: 'M', recarga: '', resumo: 'Você ganha a característica da sua subclasse neste nível.' };
  if (/^Proficiência/.test(n)) return { tipo: 'P', recarga: '', resumo: '' };
  return { tipo: 'P', recarga: '', resumo: '' };
}

/** O tipo passa pelo filtro escolhido? Filtro vazio mostra tudo. */
export function passaFiltroHab(tipo, filtro) {
  const f = FILTROS_HAB.find(([id]) => id === filtro);
  return !f || !f[2] || f[2].includes(tipo);
}
