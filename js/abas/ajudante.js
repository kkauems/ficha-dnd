// Classe de ajudante de um companheiro (Caldeirão de Tasha): os dois campos em "Editar ficha" e as características no cartão.
import { AJUDANTES, ND_AJUDANTE, DICA_AJUDANTE, ajudantePorId, htmlAjudante } from '../nucleo/ajudantes.js';
import { get } from '../nucleo/calculos.js';
import { campo, selecao } from '../nucleo/campos.js';
import { livroLigado, TASHA } from '../nucleo/fontes.js';

const nivelDe = (cp) => Number(cp.ajudanteNivel) || get('nivelTotal') || 1;

/** "Combatente nível 3" para a linha embaixo do nome. */
export function resumoAjudante(cp) {
  const def = ajudantePorId(cp.ajudante);
  return def ? `${def.nome} nível ${nivelDe(cp)}` : '';
}

/** `cr`: criatura da lista (vazio no companheiro personalizado). Só criaturas de ND até 1/2 podem ser ajudantes. */
export function camposAjudante(cp, i, cr) {
  if (!cp.ajudante && (!livroLigado(TASHA) || (cr && !(cr.nd <= ND_AJUDANTE)))) return '';
  return `<div class="grade-2">
            ${selecao(`companheiros.${i}.ajudante`, [['', 'Nenhuma'], ...AJUDANTES.map((a) => [a.id, a.nome])], { rotulo: 'Classe de ajudante', rerender: true })}
            ${cp.ajudante ? campo(`companheiros.${i}.ajudanteNivel`, { rotulo: 'Nível do ajudante', tipo: 'number', modo: 'numeric', min: 1, max: 20, placeholder: String(nivelDe(cp)), rerender: true }) : ''}
          </div>`;
}

export function tracosAjudante(cp) {
  if (!ajudantePorId(cp.ajudante)) return '';
  return `
      <details data-chave="comp-ajudante-${cp.uid}">
        <summary>Ajudante: ${resumoAjudante(cp)}</summary>
        <div class="im-texto">${htmlAjudante(cp.ajudante, nivelDe(cp))}<p class="dica">${DICA_AJUDANTE} Ajuste PV, CA e ataques em Editar ficha.</p></div>
      </details>`;
}
