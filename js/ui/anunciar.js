// Fala com o leitor de tela: o que muda sem mover o foco (avisos, resultado do dado, troca de turno, de aba)
// passa por aqui. Nada aparece na tela. Mensagem vazia é ignorada.

const TEMPO_NA_PAGINA = 6000;

function regiao() {
  // Com uma janela aberta o resto da página fica mudo: a região precisa estar dentro dela.
  const destino = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
  let el = [...destino.children].find((x) => x.classList.contains('anuncio'));
  const nova = !el;
  if (nova) {
    el = document.createElement('div');
    el.className = 'anuncio so-leitor';
    el.setAttribute('aria-live', 'polite');
    destino.append(el);
  }
  return { el, nova };
}

/** Lê o texto em voz alta quando o leitor de tela terminar o que está dizendo. */
export function anunciar(texto) {
  if (!texto || !document.body) return;
  const falar = (tentativas = 5) => {
    // Janela descendo: espera ela sair, senão a mensagem some junto.
    if (tentativas && document.querySelector('dialog.fechando')) { setTimeout(falar, 120, tentativas - 1); return; }
    const { el, nova } = regiao();
    const p = document.createElement('p');
    p.textContent = texto;
    // Região recém-criada: o leitor precisa conhecê-la vazia antes de ouvir a mudança.
    setTimeout(() => el.append(p), nova ? 150 : 0);
    setTimeout(() => p.remove(), TEMPO_NA_PAGINA);
  };
  setTimeout(falar, 60);
}

let contagem = 0;
/** Diz quantos resultados uma busca achou, depois que a pessoa para de digitar. */
export function anunciarContagem(n) {
  clearTimeout(contagem);
  contagem = setTimeout(() => anunciar(n === 0 ? 'Nenhum resultado' : n === 1 ? '1 resultado' : `${n} resultados`), 700);
}
