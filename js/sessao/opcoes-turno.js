// O que o personagem pode fazer com a ação, a ação bônus e a reação: ataques, magias prontas pelo tempo de
// conjuração e habilidades pelo tipo. Só contas; o cartão fica em js/abas/sessao-turno.js.

const tempoDe = (tempo) => (/^1 ação bônus/i.test(tempo) ? 'bonus' : /^1 reação/i.test(tempo) ? 'reacao' : /^1 ação\b/i.test(tempo) ? 'acao' : '');
const TIPO = { A: 'acao', B: 'bonus', R: 'reacao' };

/** ataques: [{ uid, nome }]; magias: [{ i, nome, tempo }]; habs: [{ nome, tipo }]. */
export function opcoesDoTurno({ ataques = [], magias = [], habs = [] }) {
  const r = { acao: [], bonus: [], reacao: [] };
  const vistos = new Set();
  for (const a of ataques) if (a.nome?.trim()) r.acao.push({ tipo: 'ataque', nome: a.nome.trim(), uid: a.uid });
  for (const m of magias) {
    const t = tempoDe(m.tempo || '');
    if (t && m.nome?.trim()) r[t].push({ tipo: 'magia', nome: m.nome.trim(), i: m.i });
  }
  for (const h of habs) {
    const t = TIPO[h.tipo];
    if (!t || vistos.has(h.nome)) continue;
    vistos.add(h.nome);
    r[t].push({ tipo: 'hab', nome: h.nome });
  }
  return r;
}
