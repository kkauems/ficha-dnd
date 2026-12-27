// Janela de descrição de um item ou ataque, com a busca no Google. Usa a mesma janela das magias.
import { ficha } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';
import { EQUIPAMENTO } from '../dados/equipamento.js';

const busca = (nome) => `https://www.google.com/search?q=${encodeURIComponent(`${nome} D&D 5e`)}`;

function abrir(nome, texto, meta) {
  $('#im-titulo').textContent = nome;
  $('#im-meta').innerHTML = meta ? `<p class="dica">${esc(meta)}</p>` : '';
  $('#im-texto').innerHTML = texto?.trim()
    ? texto.trim().split(/\n+/).map((l) => `<p>${esc(l)}</p>`).join('')
    : '<p class="dica">Sem descrição na ficha. Pesquise ou escreva uma nos campos de editar.</p>';
  $('#im-acoes').innerHTML = `<a class="botao" href="${esc(busca(nome))}" target="_blank" rel="noopener">Pesquisar no Google ↗</a>`;
  $('#info-magia').showModal();
}

/** A descrição da ficha; item posto antes de o catálogo ter resumo ganha o resumo junto. */
export function descricaoItem(it) {
  const resumo = EQUIPAMENTO.find((e) => e.nome === it.nome)?.resumo;
  const sua = it.descricao || '';
  return resumo && !sua.includes(resumo) ? [resumo, sua].filter(Boolean).join('\n') : sua;
}

registrar('info-item', (alvo) => {
  const it = ficha.inventario[Number(alvo.dataset.i)];
  if (it) abrir(it.nome || 'Item', descricaoItem(it), [`Quantidade ${it.qtd || 0}`, Number(it.peso) ? `${it.peso} kg` : ''].filter(Boolean).join(' · '));
});
registrar('info-ataque', (alvo) => {
  const a = ficha.ataques.find((x) => x.uid === alvo.dataset.uid);
  if (a) abrir(a.nome || 'Ataque', a.descricao, a.tipoDano ? `Dano ${a.tipoDano}` : '');
});
