// Carrega os dados do jogo de data/*.json (um registro por linha; procure com grep, não abra inteiro).
// Os dados usados desde o início ficam prontos antes do app rodar (await no nível do módulo);
// os grandes (descrições das magias, monstros) vêm sob demanda com carregarDados(nome).

const cache = {};
const aoCarregar = {};
/** Registra fn(dados) para completar data/<nome>.json assim que ele carregar (js/proprio/catalogo.js usa nos monstros). */
export const completarDados = (nome, fn) => { aoCarregar[nome] = fn; };

/** Busca data/<nome>.json uma vez só. Se falhar (sem internet e sem cache), tenta de novo na próxima chamada. */
export function carregarDados(nome) {
  cache[nome] ||= fetch(new URL(`../../data/${nome}.json`, import.meta.url))
    .then((r) => {
      if (!r.ok) throw new Error(`data/${nome}.json: ${r.status}`);
      return r.json();
    })
    .then((dados) => { aoCarregar[nome]?.(dados); return dados; })
    .catch((e) => {
      delete cache[nome];
      throw e;
    });
  return cache[nome];
}

const [magiasSrd, caracteristicas, livro, armas, ataquesMagia, criaturas, habilidades, magiasXge] = await Promise.all(
  ['magias', 'caracteristicas', 'livro', 'armas', 'ataques-magia', 'criaturas', 'habilidades', 'magias-xge'].map(carregarDados),
);
// Magias do Livro do Jogador (fora do SRD) e do Guia de Xanathar (campo `fonte`, resumo próprio).
export const MAGIAS_SRD = magiasSrd, CARACTERISTICAS_SRD = caracteristicas, ARMAS = armas, ATAQUES_MAGIA_SRD = ataquesMagia;
export const CRIATURAS = criaturas, HABILIDADES = habilidades, MAGIAS_LIVRO = [...livro, ...magiasXge];
