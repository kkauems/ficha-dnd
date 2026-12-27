// "O que mudou": depois de uma atualização, mostra uma vez o que é novo e onde fica.
// Os textos estão em data/novidades.json, uma versão por linha, da mais nova para a mais antiga.
import { carregarDados } from '../dados/carregar.js';
import { idiomaAtual } from '../idioma/preferencia.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc } from '../nucleo/utilidades.js';

const CHAVE = 'ficha-dnd:novidades-vistas';

/** O que mostrar sozinho: as versões depois da última vista. Quem chega agora não vê nada. */
export function novidadesNaoVistas(lista, visto, jaUsava) {
  if (!visto) return jaUsava ? lista.slice(0, 1) : [];
  return lista.filter((v) => v.id > visto);
}

const data = (id, en) => new Date(`${id.slice(0, 10)}T12:00`).toLocaleDateString(en ? 'en' : 'pt-BR', { day: 'numeric', month: 'long' });

/** O conteúdo da janela. Exportado para os testes. */
export function htmlNovidades(versoes, en) {
  return versoes.map((v) => `${versoes.length > 1 ? `<h3>${esc(data(v.id, en))}</h3>` : ''}<dl class="ajuda-itens">${
    v.itens.map((i) => { const [nome, texto] = i[en ? 'en' : 'pt']; return `<dt>${esc(nome)}</dt><dd>${esc(texto)}</dd>`; }).join('')}</dl>`).join('');
}

function abrir(versoes) {
  const en = idiomaAtual() === 'en';
  $('#nv-titulo').textContent = en ? "What's new" : 'O que mudou';
  $('#nv-corpo').innerHTML = htmlNovidades(versoes, en);
  $('#novidades').showModal();
  $('#nv-corpo').scrollTop = 0;
}

const lerVisto = () => { try { return localStorage.getItem(CHAVE); } catch { return null; } };
const marcarVisto = (id) => { try { localStorage.setItem(CHAVE, id); } catch { /* sem armazenamento */ } };

/** Ao abrir o app. `jaUsava`: o aparelho já tinha o app guardado (há service worker no controle). */
export async function mostrarNovidades(jaUsava) {
  const lista = await carregarDados('novidades').catch(() => null);
  if (!lista?.length) return;
  const novas = novidadesNaoVistas(lista, lerVisto(), jaUsava);
  if (!novas.length) { if (!lerVisto()) marcarVisto(lista[0].id); return; }
  // Com outra janela aberta ou chegando por um link, fica para a próxima abertura.
  if (document.querySelector('dialog[open]') || location.hash.length > 1) return;
  marcarVisto(lista[0].id);
  abrir(novas);
}

registrar('novidades', async () => {
  const lista = await carregarDados('novidades').catch(() => null);
  if (lista) abrir(lista);
});
