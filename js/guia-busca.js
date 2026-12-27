// Busca dentro do Guia rápido: mostra só os tópicos com as palavras, abertos.
// Compara com o texto da tela, então vale também no guia em inglês.

const limpo = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** O texto tem todas as palavras digitadas, sem contar acento nem maiúscula. */
export const combina = (texto, termo) => {
  const t = limpo(texto);
  return limpo(termo).split(/\s+/).filter(Boolean).every((p) => t.includes(p));
};

export function filtrarGuia(termo, doc = document) {
  const buscando = Boolean(termo.trim());
  let achou = 0;
  for (const cartao of doc.querySelectorAll('.guia-lista')) {
    let noCartao = 0;
    for (const d of cartao.querySelectorAll('details.guia-secao')) {
      const serve = !buscando || combina(d.textContent, termo);
      // Guarda o que estava aberto antes da busca, para devolver quando o campo esvaziar.
      if (buscando) d.dataset.antes ??= d.open ? '1' : '';
      d.hidden = !serve;
      if (buscando) d.open = serve;
      else if (d.dataset.antes !== undefined) { d.open = Boolean(d.dataset.antes); delete d.dataset.antes; }
      if (serve) noCartao += 1;
    }
    // Cartão recolhido abre durante a busca, sem mudar a escolha guardada.
    if (buscando && cartao.classList.contains('recolhido')) { cartao.dataset.recolhia = '1'; cartao.classList.remove('recolhido'); }
    if (!buscando && cartao.dataset.recolhia) { delete cartao.dataset.recolhia; cartao.classList.add('recolhido'); }
    cartao.hidden = !noCartao;
    achou += noCartao;
  }
  const vazio = doc.querySelector('#guia-vazio');
  if (vazio) vazio.hidden = !buscando || achou > 0;
}
