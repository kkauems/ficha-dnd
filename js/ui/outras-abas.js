// A ficha aberta mudou por fora (outra aba, o app instalado junto do navegador, ou a nuvem): relê do
// aparelho, para a próxima edição não apagar o que chegou.
import { toast } from '../interface.js';
import { ficha, definirFicha, desenhar, avisarTrocaDeFicha } from '../nucleo/estado.js';
import { chavePersonagem, lerPersonagem, carregar, definirAtual, descartarPendente } from '../armazenamento.js';

function reler(id) {
  if (!ficha || id !== ficha.id) return;
  descartarPendente();
  let nova = lerPersonagem(id);
  if (!nova) {
    nova = carregar();
    definirAtual(nova.id);
    toast('Esta ficha foi excluída em outro lugar', 'info', { duracao: 6000, essencial: true });
  }
  definirFicha(nova);
  avisarTrocaDeFicha();
  desenhar();
}

window.addEventListener('storage', (ev) => { if (ficha && ev.key === chavePersonagem(ficha.id)) reler(ficha.id); });
window.addEventListener('ficha-trocada', (ev) => reler(ev.detail));
