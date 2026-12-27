// Etiquetas das magias: cores, filtro da aba Magias e o cartão de editar as etiquetas.
import { ficha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { esc } from '../nucleo/utilidades.js';
import { campo } from '../nucleo/campos.js';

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
  const linhas = ficha.etiquetas.map((e, i) => `
    <li class="linha-etiqueta">
      <input type="color" data-campo="etiquetas.${i}.cor" value="${corValida(e.cor)}" data-rerender aria-label="Cor">
      ${campo(`etiquetas.${i}.nome`, { placeholder: 'Nome da etiqueta', rerender: true })}
      <button class="icone perigo" data-acao="remover" data-lista="etiquetas" data-i="${i}" aria-label="Remover etiqueta">✕</button>
    </li>`).join('');
  return `
    <section class="cartao">
      <details data-chave="etiquetas">
        <summary>Editar etiquetas</summary>
        <ul class="lista-etiquetas">${linhas}</ul>
        <button class="botao largo" data-acao="adicionar" data-lista="etiquetas">+ Nova etiqueta</button>
      </details>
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
