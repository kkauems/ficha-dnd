// Etiquetas das magias: cores, filtro da aba Magias e o cartão de editar as etiquetas.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { campo } from '../nucleo/campos.js';
import { linha, fimDetalhe, excluirDaLista, adicionar, vazio, botaoVazio } from '../nucleo/linha.js';

// Filtro ligado na aba Magias (só da tela). Quem importa lê; muda só por aqui.
export let filtroEtiqueta = '';

export const corValida = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888');
export const etiquetaPorId = (id) => ficha.etiquetas.find((e) => e.id === id);

export function chipEtiqueta(e, atributos = '') {
  const cor = `style="--cor:${corValida(e.cor)}"`;
  const nome = esc(e.nome || 'Etiqueta');
  return atributos ? `<button type="button" class="tag" ${cor} ${atributos}>${nome}</button>` : `<span class="selo ponto" ${cor}>${nome}</span>`;
}

/** Desliga o filtro (ao trocar de personagem) ou se a etiqueta filtrada não existe mais. */
export function limparFiltroEtiqueta(soSeSumiu = false) {
  if (!soSeSumiu || (filtroEtiqueta && !etiquetaPorId(filtroEtiqueta))) filtroEtiqueta = '';
}

export function cartaoEtiquetas() {
  const linhas = ficha.etiquetas.map((e, i) => {
    const n = ficha.magia.lista.filter((m) => m.tags?.includes(e.id)).length;
    return linha({
      chave: `etiqueta-${e.id}`, digitado: Boolean(e.nome), nome: `<i class="cor-etiqueta" style="--cor:${corValida(e.cor)}"></i>${esc(e.nome || 'Etiqueta sem nome')}`,
      apoio: n === 1 ? '1 magia' : `${n} magias`,
      corpo: `
        <div class="nome-e-cor">
          ${campo(`etiquetas.${i}.nome`, { rotulo: 'Nome', rerender: true })}
          <label class="campo"><span>Cor</span><input type="color" data-campo="etiquetas.${i}.cor" value="${corValida(e.cor)}" data-rerender></label>
        </div>
        ${fimDetalhe('', excluirDaLista('etiquetas', i, 'Excluir etiqueta'))}`,
    });
  }).join('');
  const novo = 'data-acao="adicionar" data-lista="etiquetas"';
  return `
    <section class="cartao">
      <h2>Etiquetas <small>${ficha.etiquetas.length || ''}</small>${adicionar(novo, 'etiqueta')}</h2>
      ${linhas ? `<ul class="lista">${linhas}</ul>` : vazio('Etiquetas separam as magias por tema e filtram a lista.', botaoVazio(novo, 'Adicionar etiqueta'))}
    </section>`;
}

// ---------- ações ----------

registrar('etiqueta-magia', (alvo) => {
  const m = ficha.magia.lista[Number(alvo.dataset.i)];
  const tag = alvo.dataset.tag;
  m.tags = (m.tags || []).includes(tag) ? m.tags.filter((t) => t !== tag) : [...(m.tags || []), tag];
  salvarAgora(ficha);
  desenhar();
});

registrar('filtrar', (alvo) => {
  filtroEtiqueta = filtroEtiqueta === alvo.dataset.tag ? '' : alvo.dataset.tag;
  desenhar();
});
