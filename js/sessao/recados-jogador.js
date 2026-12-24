// Recados secretos no aparelho do jogador: manda ao mestre e sabe quais ele já leu. A janela fica em js/abas/sessao-recado.js.
import { novoRecado } from './recados.js';
import { minhas } from './rolagens-jogador.js';

let lidos = new Set();

export function mandarRecado(texto) {
  const r = novoRecado(texto);
  if (r) minhas.recado(r);
  return r;
}
/** Os enviados, do mais novo para o mais antigo, com a situação: 'lido', 'enviado' ou 'enviando'. */
export const recadosEnviados = () => minhas.recados().map((r) => ({ ...r, situacao: lidos.has(r.id) ? 'lido' : minhas.chegou(r.id) ? 'enviado' : 'enviando' }));

/** Devolve true se algum recado desta pessoa acabou de ser lido. */
export function receberLidos(ids = []) {
  const novos = ids.filter((id) => !lidos.has(id));
  novos.forEach((id) => lidos.add(id));
  return novos.some((id) => minhas.recados().some((r) => r.id === id));
}
export function esquecerRecados() { lidos = new Set(); }
