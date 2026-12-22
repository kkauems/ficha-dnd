// Partes do PDF vindas do Guia de Xanathar: talentos raciais, ferramentas (aba Perícias) e origem do personagem.
// Cada função devolve o HTML da lista (ou '' se a ficha não tem nada), para a página 2 em html.js.
import { ficha } from '../nucleo/estado.js';
import { esc, nomeAtr } from '../nucleo/utilidades.js';
import { get, formatar } from '../nucleo/calculos.js';
import { PERICIAS } from '../regras.js';
import { talentoPorId } from '../nucleo/talentos.js';
import { ferramentaPorId, atrDaFerramenta, bonusFerramenta } from '../nucleo/ferramentas.js';
import { tabelaPorId } from '../nucleo/origens.js';

const lista = (itens) => (itens.length ? `<ul class="pd-carac">${itens.join('')}</ul>` : '');

/** Talentos raciais: nome, o que somam (atributo, perícia), resumo e anotação. */
export function talentosPDF(f = ficha) {
  return (f.talentos || []).map((x) => {
    const t = talentoPorId(x.id);
    if (!t) return '';
    const soma = [x.atr ? `+1 ${nomeAtr(x.atr)}` : '', x.pericia ? `proficiência em ${PERICIAS.find((p) => p.id === x.pericia)?.nome || ''}` : ''].filter(Boolean);
    return `<li><b>${esc(t.nome)}</b>${soma.length ? ` <small>(${esc(soma.join(', '))})</small>` : ''}${t.resumo ? ` — ${esc(t.resumo)}` : ''}${x.nota ? ` — ${esc(x.nota)}` : ''}</li>`;
  }).filter(Boolean);
}

/** Ferramentas: bônus do teste, atributo, especialista e anotação. */
export function ferramentasPDF(f = ficha) {
  const nivel = get('nivelTotal');
  return lista((f.ferramentas || []).map((x) => {
    const t = ferramentaPorId(x.id);
    if (!t) return '';
    const como = `${x.nivel === 2 ? 'especialista, ' : ''}${nomeAtr(atrDaFerramenta(x))}`;
    return `<li><b>${esc(t.nome)}</b> <small>(${esc(como)})</small> <b>${esc(formatar('pericia', bonusFerramenta(f, x, nivel)))}</b>${x.nota ? ` — ${esc(x.nota)}` : ''}</li>`;
  }).filter(Boolean));
}

/** Origem: uma linha por tabela sorteada, com o resultado e a anotação. */
export function origemPDF(f = ficha) {
  return lista((f.historia.origem || []).map((x) => {
    const t = tabelaPorId(x.tabela);
    if (!t) return '';
    return `<li><b>${esc(t.nome)}:</b> ${esc(x.texto)}${x.nota ? ` — ${esc(x.nota)}` : ''}</li>`;
  }).filter(Boolean));
}
