// Cartão Acessibilidade: letra maior, cores e sinais para daltônicos e os avisos (esperar, desligar).
// Aparece em Ajustes e, no modo mestre, na aba Campanha. Quem guarda e aplica é js/tema.js.
import { desenhar } from '../nucleo/estado.js';
import { registrar } from '../nucleo/acoes.js';

const LETRAS = [['normal', 'Normal'], ['grande', 'Grande'], ['maior', 'Muito grande']];

export function cartaoAcessibilidade() {
  const t = window.FichaTema.ler();
  return `
    <section class="cartao">
      <h2>Acessibilidade</h2>
      <p class="dica" id="ac-letra">Tamanho da letra</p>
      <div class="tags" role="group" aria-labelledby="ac-letra">
        ${LETRAS.map(([id, nome]) => `<button type="button" class="tag todas" data-acao="letra" data-letra-id="${id}" aria-pressed="${t.letra === id}">${nome}</button>`).join('')}
      </div>
      <label class="marcador espaco"><input type="checkbox" id="ac-sinais" ${t.sinais ? 'checked' : ''}><span>Cores e sinais para daltônicos</span></label>
      <p class="dica">Dano, cura, condições e a vez ganham palavra ou forma, e as cores mudam para tons fáceis de separar.</p>
      <label class="marcador"><input type="checkbox" id="ac-avisos" ${t.avisos ? 'checked' : ''}><span>Avisos esperam eu fechar</span></label>
      <p class="dica">Dá tempo de ler e de usar o botão Desfazer com calma, inclusive com leitor de tela.</p>
      <label class="marcador"><input type="checkbox" id="ac-confirmacoes" ${t.semConfirmacoes ? '' : 'checked'}><span>Mostrar avisos de confirmação</span></label>
      <p class="dica">Desligado, somem os avisos de “feito”. Continuam os erros, os alertas, os que têm botão, como Desfazer, e os que trazem uma informação que não está em outro lugar.</p>
      <p class="dica so-computador">No teclado: Tab anda, Enter abre, as setas trocam de sub-aba, Esc fecha a janela.</p>
    </section>`;
}

function mudar(mudanca) {
  window.FichaTema.salvar({ ...window.FichaTema.ler(), ...mudanca });
  window.dispatchEvent(new Event('resize')); // a altura do topo e as colunas mudam com a letra
  desenhar();
}

registrar('letra', (alvo) => mudar({ letra: alvo.dataset.letraId }));
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'ac-sinais') mudar({ sinais: ev.target.checked });
  if (ev.target.id === 'ac-avisos') mudar({ avisos: ev.target.checked });
  if (ev.target.id === 'ac-confirmacoes') mudar({ semConfirmacoes: !ev.target.checked });
});
