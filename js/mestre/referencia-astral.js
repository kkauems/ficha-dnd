// Tabelas do mestre com o Guia do Aventureiro Astral: naves de spelljamming e regras da viagem no espaço
// (data/mestre-aag.json, resumos próprios). Aparecem só com o livro ligado nos Ajustes.
import { carregarDados } from '../dados/carregar.js';
import { ASTRAL } from '../nucleo/fontes.js';
import { esc, M, acao, editor } from './estado.js';
import { guardarNoMundo } from './mundo.js';

const TUDO = await carregarDados('mestre-aag');
export const NAVES = TUDO.filter((x) => x.grupo === 'nave');
export const VIAGEM = TUDO.filter((x) => x.grupo === 'viagem');

const est = { nave: '' };
const naveEscolhida = () => NAVES.find((n) => n.id === est.nave) || null;
const linhas = (n) => [['CA', n.ca], ['PV', n.pv], ['Dano mínimo', n.limiar], ['Voo', n.voo], ['Tripulação', n.tripulacao],
  ['Carga', n.carga], ['Tamanho', n.tamanho], ['Custo', n.custo], ['Armas', n.armas]];

function cartaoNaves() {
  const n = naveEscolhida();
  return `
    <section class="cartao">
      <h2>Naves <small>${ASTRAL}</small></h2>
      <label class="campo"><span>Nave</span><select data-m-aag="nave"><option value="">Escolha</option>${NAVES.map((x) => `<option value="${x.id}" ${x.id === est.nave ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
      ${n ? `
      <div class="m-reg im-texto m-espaco">
        ${linhas(n).map(([r, v]) => `<p><b>${r}</b>: <span>${esc(v)}</span></p>`).join('')}
        ${n.nota ? `<p>${esc(n.nota)}</p>` : ''}
        <div class="botoes"><button type="button" class="botao" data-m="aag-guardar-nave">Guardar no Mundo</button></div>
      </div>` : '<p class="dica">Escolha uma nave para ver os números.</p>'}
    </section>`;
}

const cartaoViagem = () => `
    <section class="cartao">
      <h2>Viagem no espaço <small>${ASTRAL}</small></h2>
      ${VIAGEM.map((s) => `<details data-chave="aag-${s.id}"><summary>${esc(s.nome)}</summary><ul class="lista-simples">${s.itens.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></details>`).join('')}
    </section>`;

/** [id, nome na escolha do topo, desenho, livro] */
export const CARTOES_ASTRAL = [['naves', 'Naves', cartaoNaves, ASTRAL], ['viagem', 'Viagem no espaço', cartaoViagem, ASTRAL]];
/** Para a busca do mestre: deixa a nave escolhida no cartão. */
export function escolherNave(id) { est.nave = id; }

acao('aag-guardar-nave', () => {
  const n = naveEscolhida();
  if (n) guardarNoMundo(`Nave: ${n.nome}`, [...linhas(n).map(([r, v]) => `${r}: ${v}`), n.nota || ''].filter(Boolean).join('\n'), 'nave', 'lugar');
});
editor((el, ev) => {
  if (!el.dataset?.mAag) return false;
  if (ev.type !== 'change') return true;
  escolherNave(el.value);
  M.ctx.render();
  return true;
});
