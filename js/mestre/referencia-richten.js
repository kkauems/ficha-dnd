// Tabelas do mestre com o Guia de Van Richten: domínios do medo e regras de terror
// (data/mestre-richten.json, resumos e ganchos próprios). Aparecem só com o livro ligado nos Ajustes.
import { carregarDados } from '../dados/carregar.js';
import { RICHTEN } from '../nucleo/fontes.js';
import { toast } from '../interface.js';
import { esc, M, acao, editor } from './estado.js';
import { guardarNoMundo } from './mundo.js';
import { anotar } from './diario.js';
import { comDado } from '../dados-rolagem/manual.js';

const TUDO = await carregarDados('mestre-richten');
export const DOMINIOS = TUDO.filter((x) => x.grupo === 'dominio');
export const REGRAS_TERROR = TUDO.filter((x) => x.grupo === 'regra');

const est = { dominio: '' };
const escolhido = () => DOMINIOS.find((d) => d.id === est.dominio) || null;
const lista = (itens) => `<ul class="lista-simples">${itens.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;

function cartaoDominios() {
  const d = escolhido();
  return `
    <section class="cartao">
      <h2>Domínios do medo <small>${RICHTEN}</small></h2>
      <label class="campo"><span>Domínio</span><select data-m-vrg="dominio"><option value="">Escolha</option>${DOMINIOS.map((x) => `<option value="${x.id}" ${x.id === est.dominio ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
      <button type="button" class="botao largo destaque m-espaco" data-m="vrg-sortear">🎲 Sortear domínio</button>
      ${d ? `
      <div class="m-reg m-espaco">
        <p><b>Lorde Sombrio:</b> <span>${esc(d.lorde)}</span></p>
        <p><b>Gênero:</b> <span>${esc(d.genero)}</span></p>
        <p>${esc(d.resumo)}</p>
        <p><b>Ganchos</b></p>${lista(d.ganchos)}
        <div class="botoes"><button type="button" class="botao" data-m="vrg-guardar">Guardar no Mundo</button><button type="button" class="botao" data-m="vrg-anotar">Anotar na sessão</button></div>
      </div>` : '<p class="dica">Os domínios detalhados no livro, cada um com seu Lorde Sombrio. Os ganchos são ideias do app.</p>'}
    </section>`;
}

const cartaoTerror = () => `
    <section class="cartao">
      <h2>Regras de terror <small>${RICHTEN}</small></h2>
      ${REGRAS_TERROR.map((r) => `<details data-chave="vrg-${r.id}"><summary>${esc(r.nome)}</summary>${lista(r.itens)}</details>`).join('')}
    </section>`;

/** [id, nome na escolha do topo, desenho, livro] */
export const CARTOES_RICHTEN = [['dominios', 'Domínios', cartaoDominios, RICHTEN], ['terror', 'Terror', cartaoTerror, RICHTEN]];
/** Para a busca do mestre: deixa o domínio escolhido no cartão. */
export function escolherDominio(id) { est.dominio = id; }

acao('vrg-sortear', () => comDado('Domínio do medo', `1d${DOMINIOS.length}`, (v) => { est.dominio = DOMINIOS[v - 1].id; M.ctx.render(); }));
acao('vrg-guardar', () => {
  const d = escolhido();
  if (d) guardarNoMundo(d.nome, `Lorde Sombrio: ${d.lorde}. ${d.genero}. ${d.resumo}\n\nGanchos:\n${d.ganchos.map((g) => `- ${g}`).join('\n')}`, 'domínio', 'lugar');
});
acao('vrg-anotar', () => {
  const d = escolhido();
  if (d) toast(`Anotado em ${anotar(`Domínio: ${d.nome} (Lorde Sombrio: ${d.lorde}).`)}`, 'sucesso');
});
editor((el, ev) => {
  if (!el.dataset?.mVrg) return false;
  if (ev.type !== 'change') return true;
  escolherDominio(el.value);
  M.ctx.render();
  return true;
});
