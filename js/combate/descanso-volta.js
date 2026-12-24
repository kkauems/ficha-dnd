// O que um descanso mudou na ficha, campo a campo, para desfazer só isso: o que a pessoa mexeu depois
// (um espaço gasto, um item novo) fica como está. Só contas, sem tela.

const LISTAS = [['classes', 'dvUsados'], ['recursos', 'usados'], ['companheiros', 'pv'], ['companheiros', 'pvMax']];
const SIMPLES = ['pv.atual', 'pv.max', 'pv.temp', 'morte', 'concentracao', 'forma', 'exaustao', 'condicoes', 'efeitos', 'magia.extras', 'magia.pactoUsados'];

function alvo(ficha, caminho) {
  const [a, b, c] = caminho.split('.');
  if (a === 'magia' && b === 'espacos') return [ficha.magia.espacos[c], 'usados'];
  if (c) return [ficha[a].find((x) => x.uid === b), c];
  return b ? [ficha[a], b] : [ficha, a];
}
const ler = (ficha, caminho) => {
  const [obj, campo] = alvo(ficha, caminho);
  return obj ? JSON.stringify(obj[campo] ?? null) : undefined;
};

/** A ficha antes do descanso, nos campos em que ele pode mexer. */
export function foto(ficha) {
  const caminhos = [
    ...SIMPLES,
    ...ficha.magia.espacos.map((_, i) => `magia.espacos.${i}`),
    ...LISTAS.flatMap(([lista, campo]) => (ficha[lista] || []).map((x) => `${lista}.${x.uid}.${campo}`)),
  ];
  return Object.fromEntries(caminhos.map((c) => [c, ler(ficha, c)]));
}

/** [[caminho, antes, depois]] do que mudou desde a foto. */
export const mudancas = (ficha, antes) => Object.entries(antes)
  .map(([c, v]) => [c, v, ler(ficha, c)])
  .filter(([, v, depois]) => depois !== undefined && depois !== v);

/** Volta ao de antes o que ainda está como o descanso deixou. */
export function voltar(ficha, lista) {
  for (const [caminho, antes, depois] of lista) {
    if (ler(ficha, caminho) !== depois) continue;
    const [obj, campo] = alvo(ficha, caminho);
    obj[campo] = JSON.parse(antes);
  }
}
