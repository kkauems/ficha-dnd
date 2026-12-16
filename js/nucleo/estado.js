// Estado compartilhado: a ficha aberta, a aba atual, salvar e redesenhar.
// Os módulos importam `ficha` e `abaAtual` (ligação viva: sempre o valor atual)
// e só os trocam por definirFicha() e definirAba().
import { salvar as salvarDepois, salvarAgora as salvarJa } from '../armazenamento.js';

export let ficha = null;
export let abaAtual = 'ficha';

/** Troca a ficha aberta (outro personagem, desfazer, importar). Não salva nem redesenha. */
export function definirFicha(f) {
  ficha = f;
}

export function definirAba(aba) {
  abaAtual = aba;
}

/** Salva com um pequeno atraso (várias edições seguidas viram uma gravação). */
export const salvar = (f = ficha) => salvarDepois(f);
/** Salva na hora. */
export const salvarAgora = (f = ficha) => salvarJa(f);

let desenho = () => {};

/** O app registra aqui a função que redesenha a tela inteira. */
export function definirDesenho(fn) {
  desenho = fn;
}

/** Redesenha a tela inteira (a aba atual, ou o modo mestre). */
export const desenhar = () => desenho();
