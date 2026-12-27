// Excluir na hora, sem pergunta: o aviso traz o Desfazer, que devolve a ficha como estava.
import { ficha, definirFicha, salvarAgora, desenhar } from '../nucleo/estado.js';
import { $ } from '../nucleo/utilidades.js';
import { toast, animarSaida } from '../interface.js';

let tirando = false; // um segundo toque no mesmo botão tiraria outro item

/** `alvo`: o botão tocado; `feito`: o aviso; `tirar()`: tira o item da ficha. */
export function excluirComDesfazer(alvo, feito, tirar) {
  if (tirando) return;
  tirando = true;
  const copia = structuredClone(ficha);
  // Com o detalhe na coluna ao lado, quem some é a linha marcada na lista.
  const linha = alvo.closest('#lateral') ? $('#painel .linha-aqui')?.closest('li') : alvo.closest('li');
  animarSaida(linha || alvo, () => {
    tirando = false;
    if (ficha.id !== copia.id) return;
    tirar();
    salvarAgora(ficha);
    desenhar();
    toast(feito, 'sucesso', {
      acao: {
        texto: 'Desfazer',
        aoClicar: () => {
          if (ficha.id !== copia.id) return;
          definirFicha(copia);
          salvarAgora(ficha);
          desenhar();
          toast('Exclusão desfeita', 'info');
        },
      },
    });
  });
}
