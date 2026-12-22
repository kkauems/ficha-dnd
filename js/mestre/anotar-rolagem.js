// Rolagem marcante no Diário. Fica fora de registro.js porque a sessão ao vivo também usa, e registro.js
// depende da mesa do computador, que depende da sessão.
import { M } from './estado.js';
import { salvarCamp } from './dados.js';
import { sessaoDeHoje } from './diario.js';
import { fatoNovo, mudarFatos, textoDaRolagem } from './registro-texto.js';

/**
 * Guarda um 20 ou 1 natural no Diário de hoje; outra rolagem, ou uma secreta, não entra. Devolve o fato ou null.
 * Só salva: quem chama decide quando redesenhar.
 */
export function anotarRolagem({ nome, titulo = '', natural, total, secreta = false }) {
  if (!M.camp || secreta || (natural !== 20 && natural !== 1)) return null;
  const d = sessaoDeHoje(true);
  const fato = fatoNovo('rolagem', textoDaRolagem({ nome, titulo, natural, total }));
  mudarFatos(d, [...d.fatos, fato]);
  salvarCamp();
  return fato;
}
