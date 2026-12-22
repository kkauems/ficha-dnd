// Ações com alvo no aparelho do jogador: manda ao mestre e guarda o que ele respondeu.
// A tela fica em js/abas/sessao-atacar.js. Nada muda na ficha daqui.
import { lerAcao, novaAcao } from './acoes.js';
import { minhas } from './rolagens-jogador.js';

let resultados = new Map(); // id da ação → frase do mestre
let primeira = true;

export function mandarAcao(dados) {
  const a = novaAcao(dados);
  if (a) minhas.agir(a);
  return a;
}
/** As ações mandadas, da mais nova para a mais antiga, com `res` quando o mestre já respondeu. */
export const acoesEnviadas = () => minhas.acoes().map(lerAcao).filter(Boolean).map((a) => ({ ...a, res: resultados.get(a.id) || '' }));

export const chegouAoServidor = (id) => minhas.chegou(id);

/** Devolve as frases dos resultados novos. */
export function receberResultados(lista) {
  const novos = lista.filter((r) => !resultados.has(r.id));
  for (const r of lista) resultados.set(r.id, r.t);
  const enviadas = minhas.acoes();
  const frases = primeira ? [] : novos.flatMap((r) => {
    const a = enviadas.find((x) => x.id === r.id);
    if (!a) return [];
    return [a.tipo ? r.t : `${a.nome} em ${a.alvoNome}: ${r.t}`];
  });
  primeira = false;
  return frases;
}
export function esquecerAcoesEnviadas() {
  resultados = new Map();
  primeira = true;
}
