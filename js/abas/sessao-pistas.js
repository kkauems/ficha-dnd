// Cartas e pistas que o mestre mostrou, na aba Sessão: a lista e a janela de ler, com a imagem e "Guardar no Diário".
// Quem recebe e busca a imagem é js/sessao/pedidos-jogador.js.
import { toast } from '../interface.js';
import { registrar } from '../nucleo/acoes.js';
import { $, esc, horaAgora } from '../nucleo/utilidades.js';
import { anotarNaFicha } from '../ui/nota-rapida.js';
import { imagemDaPista, pistasRecebidas, verPista } from '../sessao/pedidos-jogador.js';

export function cartaoPistas() {
  const lista = pistasRecebidas();
  if (!lista.length) return '';
  return `
    <section class="cartao">
      <h2>Cartas e pistas <small>${lista.length}</small></h2>
      <ul class="sv-pistas">${lista.map((p) => `
        <li><button type="button" class="sv-pista" data-acao="pista-abrir" data-id="${esc(p.id)}">
          <span><b>${esc(p.t)}</b>${p.img ? ' <small>com imagem</small>' : ''}</span>${p.nova ? '<em class="selo destaque">Nova</em>' : ''}
        </button></li>`).join('')}</ul>
    </section>`;
}

let aberta = null;
async function abrir(id) {
  aberta = pistasRecebidas().find((p) => p.id === id) || null;
  if (!aberta) return;
  $('#pista-titulo').textContent = aberta.t;
  $('#pista-texto').textContent = aberta.x;
  $('#pista-imagem').innerHTML = aberta.img ? '<p class="dica">Baixando a imagem…</p>' : '';
  $('#pista-imagem').classList.remove('ampliada');
  $('[data-acao="pista-ampliar"]').hidden = !aberta.img;
  $('#pista').showModal();
  verPista(id);
  if (!aberta.img) return;
  let dados = '';
  try { dados = await imagemDaPista(id); } catch { /* sem internet */ }
  if (aberta?.id !== id) return;
  $('#pista-imagem').innerHTML = dados ? `<img src="${dados}" alt="${esc(aberta.t)}">` : '<p class="dica erro">Não consegui baixar a imagem. Feche e abra de novo.</p>';
}

registrar('pista-abrir', (alvo) => abrir(alvo.dataset.id));
registrar('pista-ampliar', (alvo) => {
  const ampliada = $('#pista-imagem').classList.toggle('ampliada');
  alvo.textContent = ampliada ? 'Imagem inteira' : 'Ampliar';
});
registrar('pista-guardar', () => {
  if (!aberta) return;
  const titulo = anotarNaFicha(`[${horaAgora()}] Pista: ${aberta.t}${aberta.x ? `. ${aberta.x}` : ''}`);
  toast(`Guardada no seu Diário, em ${titulo}`, 'sucesso');
});
