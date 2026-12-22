// Características opcionais de classe (Caldeirão de Tasha): o jogador liga cada uma na aba Características.
// Ficam nas escolhas da classe, no grupo "opcionais-<classe>" de data/opcoes.json. Cada item pode ter
// `caracs` ([[nível, nome], ...], se dá mais de uma), `troca` (nomes das originais que saem) e `trocaGrupos`.
import { GRUPOS_OPCOES } from '../dados/opcoes.js';

function ligadas(c) {
  const g = GRUPOS_OPCOES.find((x) => x.opcional && x.classe === c.classe);
  const nivel = Number(c.nivel) || 0;
  const ids = (g && c.escolhas?.[g.id]) || [];
  return ids.map((id) => g.itens.find((x) => x.id === id))
    .filter((x) => x && nivel >= (x.nivel || 1) && (!x.sub || x.sub === c.subclasse));
}

/** [nível, nome] das opcionais ligadas, até o nível da classe. */
export const opcionaisDaClasse = (c) => ligadas(c)
  .flatMap((x) => x.caracs || [[x.nivel || 1, x.nome]])
  .filter(([n]) => n <= (Number(c.nivel) || 0));

/** Uma opcional ligada entrou no lugar desta característica? */
export const foiTrocada = (c, nome) => ligadas(c).some((x) => x.troca?.some((t) => nome.startsWith(t)));
/** Uma opcional ligada tirou este grupo de escolhas (ex.: terrenos do Explorador Natural)? */
export const grupoTrocado = (c, grupo) => ligadas(c).some((x) => x.trocaGrupos?.includes(grupo));
