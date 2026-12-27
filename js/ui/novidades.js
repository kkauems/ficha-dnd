// "O que mudou": depois de uma atualização, mostra uma vez o que é novo e onde fica.
// Os textos estão em data/novidades.json, uma versão por linha, da mais nova para a mais antiga.
// O histórico completo fica no fim da aba Ajuda (js/ajuda/versoes.js).
import { itens } from '../ajuda/secoes.js';
import { dataPorExtenso } from '../ajuda/versoes.js';
import { carregarDados } from '../dados/carregar.js';
import { idiomaAtual } from '../idioma/preferencia.js';
import { $, esc } from '../nucleo/utilidades.js';

const CHAVE = 'ficha-dnd:novidades-vistas';

const dia = (v) => v.id.slice(0, 10);
/** Ordem das versões: a 10ª do dia (`2026-12-27.10`) vem depois da 9ª. */
export const compararVersoes = (a, b) => a.localeCompare(b, 'en', { numeric: true });

/** O que mostrar sozinho: o que veio depois da última vista (sem ela, o último dia). Quem chega agora não vê nada. */
export function novidadesNaoVistas(lista, visto, jaUsava) {
  if (!visto) return jaUsava ? lista.filter((v) => dia(v) === dia(lista[0])) : [];
  return lista.filter((v) => compararVersoes(v.id, visto) > 0);
}

/** O conteúdo da janela, um bloco por dia. Exportado para os testes. */
export function htmlNovidades(versoes, en) {
  const dias = [...new Set(versoes.map(dia))];
  return dias.map((d) => `${dias.length > 1 ? `<h3>${esc(dataPorExtenso(d, en))}</h3>` : ''}${
    itens(versoes.filter((v) => dia(v) === d).flatMap((v) => v.itens).map((i) => i[en ? 'en' : 'pt']))}`).join('');
}

function abrir(versoes) {
  const en = idiomaAtual() === 'en';
  $('#nv-titulo').textContent = en ? "What's new" : 'O que mudou';
  $('#nd-corpo').innerHTML = htmlNovidades(versoes, en);
  $('#novidades').showModal();
  $('#nd-corpo').scrollTop = 0;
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
