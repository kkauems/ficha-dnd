// Carrega os dados do jogo de data/*.json (um registro por linha; procure com grep, não abra inteiro).
// Os dados usados desde o início ficam prontos antes do app rodar (await no nível do módulo);
// os grandes (descrições das magias, monstros) vêm sob demanda com carregarDados(nome).

const cache = {};

/** Busca data/<nome>.json uma vez só. Se falhar (sem internet e sem cache), tenta de novo na próxima chamada. */
export function carregarDados(nome) {
  cache[nome] ||= fetch(new URL(`../../data/${nome}.json`, import.meta.url))
    .then((r) => {
      if (!r.ok) throw new Error(`data/${nome}.json: ${r.status}`);
      return r.json();
    })
    .catch((e) => {
      delete cache[nome];
      throw e;
    });
  return cache[nome];
}

export const [MAGIAS_SRD, CARACTERISTICAS_SRD, MAGIAS_LIVRO, ARMAS, ATAQUES_MAGIA_SRD, CRIATURAS, HABILIDADES] = await Promise.all(
  ['magias', 'caracteristicas', 'livro', 'armas', 'ataques-magia', 'criaturas', 'habilidades'].map(carregarDados),
);
