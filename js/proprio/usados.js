// O conteúdo próprio que uma ficha usa vai dentro dela (ficha.proprio). Assim a ficha abre inteira em
// qualquer aparelho: no backup, no link, na conta Google e no celular de outra pessoa.
import { ehProprio } from './formato.js';
import { proprioPorId } from './acervo.js';

/** Ids do conteúdo próprio citado na ficha: raça, magias, itens, ataques e companheiros. */
export function idsUsados(f) {
  const ids = [
    f.racaId,
    ...(f.magia?.lista || []).map((m) => m?.srd),
    ...(f.inventario || []).map((i) => i?.proprio),
    ...(f.companheiros || []).map((c) => c?.criatura),
    ...(f.ataques || []).map((a) => String(a?.origem || '').replace(/^(magia|arma):/, '')),
    ...(f.efeitos || []).map((e) => e?.srd),
  ];
  return [...new Set(ids.filter(ehProprio))];
}

/** Conteúdos que a ficha precisa levar: a versão do acervo, ou a que já veio com a ficha. */
export function conteudoDaFicha(f) {
  const trazidos = new Map((Array.isArray(f.proprio) ? f.proprio : []).map((x) => [x.id, x]));
  return idsUsados(f).map((id) => proprioPorId(id) || trazidos.get(id)).filter(Boolean);
}
