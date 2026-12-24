// Desenhar no mapa, lado do mestre: a barra (forma, cor, borracha) e as mudanças. O arraste fica em mapa-gestos.js.
import { FORMAS, CORES, LARGURAS, MAX_DESENHOS } from '../mapa/desenhos.js';
import { metros } from '../mapa/regras.js';
import { toast } from '../interface.js';
import { M, acao } from './estado.js';
import { mudou } from './dados.js';
import { desfazivel } from './desfazer.js';

export const lapis = { forma: 'circulo', cor: 'vermelho', largura: { linha: 1, livre: 1 } };
const ESPESSURAS = ['Fina', 'Média', 'Grossa'];
const mapa = () => M.camp.combate.mapa;
const botao = (id, nome) => `<button type="button" class="botao pequeno" data-m="mapa-forma" data-v="${id}" aria-pressed="${lapis.forma === id}">${nome}</button>`;

/** Largura da linha (em metros) ou espessura do traço livre; as outras formas não têm. */
function larguras() {
  const t = lapis.forma;
  if (!LARGURAS[t]) return '';
  const nome = t === 'linha' ? 'Largura' : 'Espessura';
  return `
      <div class="mapa-grupo" role="group" aria-label="${nome}">
        <span class="dica">${nome}</span>
        ${LARGURAS[t].map((l) => `<button type="button" class="botao pequeno" data-m="mapa-largura" data-v="${l}" aria-pressed="${lapis.largura[t] === l}">${t === 'linha' ? metros(l) : ESPESSURAS[l - 1]}</button>`).join('')}
      </div>`;
}

export function barraDesenho() {
  const n = mapa().desenhos.length;
  return `
    <div class="mapa-barra">
      <div class="mapa-grupo" role="group" aria-label="Forma">
        ${Object.entries(FORMAS).map(([id, nome]) => botao(id, nome)).join('')}
        ${botao('borracha', 'Borracha')}
      </div>
      ${larguras()}
      <div class="mapa-grupo mapa-cores" role="group" aria-label="Cor">
        ${Object.entries(CORES).map(([id, nome]) => `<button type="button" class="mapa-cor" data-m="mapa-cor" data-v="${id}" data-cor="${id}" aria-pressed="${lapis.cor === id}" aria-label="${nome}" title="${nome}"></button>`).join('')}
      </div>
      ${n ? '<div class="mapa-grupo mapa-fim"><button type="button" class="link" data-m="mapa-desenho-ultimo">Tirar o último</button><button type="button" class="link" data-m="mapa-desenho-limpar">Apagar desenhos</button></div>' : ''}
      <p class="dica">${lapis.forma === 'borracha' ? 'Clique num desenho para apagar.' : 'Arraste no mapa. Círculo, cone e linha saem do ponto onde começa.'}</p>
    </div>`;
}

export function porDesenho(desenho) {
  const lista = mapa().desenhos;
  if (lista.length >= MAX_DESENHOS) toast('O mapa está cheio de desenhos: o mais antigo saiu.', 'aviso');
  mapa().desenhos = [...lista, { id: Math.random().toString(36).slice(2, 10), ...desenho }].slice(-MAX_DESENHOS);
  mudou();
}
export function apagarDesenhos(ids) {
  if (!ids.size) return;
  desfazivel('Desenho apagado', () => M.camp.combate, 'mapa', () => { mapa().desenhos = mapa().desenhos.filter((x) => !ids.has(x.id)); });
}

acao('mapa-forma', (alvo) => { lapis.forma = alvo.dataset.v; M.ctx.render(); });
acao('mapa-largura', (alvo) => { lapis.largura[lapis.forma] = Number(alvo.dataset.v); M.ctx.render(); });
acao('mapa-cor', (alvo) => {
  lapis.cor = alvo.dataset.v;
  if (lapis.forma === 'borracha') lapis.forma = 'circulo';
  M.ctx.render();
});
acao('mapa-desenho-ultimo', () => { mapa().desenhos.pop(); mudou(); });
acao('mapa-desenho-limpar', () => desfazivel('Desenhos apagados', () => M.camp.combate, 'mapa', () => { mapa().desenhos = []; }));
