// Ações do mestre que apagam algo de uma vez: guardam como estava e oferecem "Desfazer" no aviso.
import { toast } from '../interface.js';
import { M } from './estado.js';
import { mudou } from './dados.js';

/** Guarda `dono()[chave]`, roda `fazer` e oferece voltar atrás. `dono` acha o objeto de novo na hora de desfazer. */
export function desfazivel(frase, dono, chave, fazer) {
  const camp = M.camp.id;
  const copia = structuredClone(dono()?.[chave]);
  fazer();
  mudou();
  toast(frase, 'info', { duracao: 6000, acao: { texto: 'Desfazer', aoClicar: () => {
    const alvo = M.camp?.id === camp && dono();
    if (!alvo) return;
    alvo[chave] = copia;
    mudou();
  } } });
}
