// Armas do SRD 5.1 (5e-bits/5e-database, CC-BY-4.0), com nomes em português.
// [id, nome, categoria, dano, tipo, propriedades, dano versátil]
// categoria: sc (simples corpo a corpo), sd (simples à distância), mc (marcial corpo a corpo), md (marcial à distância)
// propriedades: a acuidade, l leve, r arremesso, v versátil, 2 duas mãos, p pesada, al alcance, m munição, c recarga

const LISTA = [
  ['clava', 'Clava', 'sc', '1d4', 'contundente', 'l'],
  ['adaga', 'Adaga', 'sc', '1d4', 'perfurante', 'a l r'],
  ['clava-grande', 'Clava Grande', 'sc', '1d8', 'contundente', '2'],
  ['machadinha', 'Machadinha', 'sc', '1d6', 'cortante', 'l r'],
  ['azagaia', 'Azagaia', 'sc', '1d6', 'perfurante', 'r'],
  ['martelo-leve', 'Martelo Leve', 'sc', '1d4', 'contundente', 'l r'],
  ['maca', 'Maça', 'sc', '1d6', 'contundente', ''],
  ['bordao', 'Bordão', 'sc', '1d6', 'contundente', 'v', '1d8'],
  ['foice-curta', 'Foice Curta', 'sc', '1d4', 'cortante', 'l'],
  ['lanca', 'Lança', 'sc', '1d6', 'perfurante', 'r v', '1d8'],
  ['besta-leve', 'Besta Leve', 'sd', '1d8', 'perfurante', 'm c 2'],
  ['dardo', 'Dardo', 'sd', '1d4', 'perfurante', 'a r'],
  ['arco-curto', 'Arco Curto', 'sd', '1d6', 'perfurante', 'm 2'],
  ['funda', 'Funda', 'sd', '1d4', 'contundente', 'm'],
  ['machado-batalha', 'Machado de Batalha', 'mc', '1d8', 'cortante', 'v', '1d10'],
  ['mangual', 'Mangual', 'mc', '1d8', 'contundente', ''],
  ['glaive', 'Glaive', 'mc', '1d10', 'cortante', 'p al 2'],
  ['machado-grande', 'Machado Grande', 'mc', '1d12', 'cortante', 'p 2'],
  ['espada-grande', 'Espada Grande', 'mc', '2d6', 'cortante', 'p 2'],
  ['alabarda', 'Alabarda', 'mc', '1d10', 'cortante', 'p al 2'],
  ['lanca-montaria', 'Lança de Montaria', 'mc', '1d12', 'perfurante', 'al'],
  ['espada-longa', 'Espada Longa', 'mc', '1d8', 'cortante', 'v', '1d10'],
  ['malho', 'Malho', 'mc', '2d6', 'contundente', 'p 2'],
  ['maca-estrela', 'Maça Estrela', 'mc', '1d8', 'perfurante', ''],
  ['pique', 'Pique', 'mc', '1d10', 'perfurante', 'p al 2'],
  ['rapieira', 'Rapieira', 'mc', '1d8', 'perfurante', 'a'],
  ['cimitarra', 'Cimitarra', 'mc', '1d6', 'cortante', 'a l'],
  ['espada-curta', 'Espada Curta', 'mc', '1d6', 'perfurante', 'a l'],
  ['tridente', 'Tridente', 'mc', '1d6', 'perfurante', 'r v', '1d8'],
  ['picareta-guerra', 'Picareta de Guerra', 'mc', '1d8', 'perfurante', ''],
  ['martelo-guerra', 'Martelo de Guerra', 'mc', '1d8', 'contundente', 'v', '1d10'],
  ['chicote', 'Chicote', 'mc', '1d4', 'cortante', 'a al'],
  ['zarabatana', 'Zarabatana', 'md', '1', 'perfurante', 'm c'],
  ['besta-mao', 'Besta de Mão', 'md', '1d6', 'perfurante', 'm l c'],
  ['besta-pesada', 'Besta Pesada', 'md', '1d10', 'perfurante', 'm p c 2'],
  ['arco-longo', 'Arco Longo', 'md', '1d8', 'perfurante', 'm p 2'],
];

const NOMES_PROP = { a: 'acuidade', l: 'leve', r: 'arremesso', v: 'versátil', 2: 'duas mãos', p: 'pesada', al: 'alcance', m: 'munição', c: 'recarga' };

export const ARMAS = LISTA.map(([id, nome, cat, dano, tipo, props, versatil]) => {
  const p = props ? props.split(' ') : [];
  return {
    id, nome, dano, tipo, versatil: versatil || '',
    simples: cat[0] === 's',
    distancia: cat[1] === 'd',
    acuidade: p.includes('a'),
    props: p,
    propriedades: p.map((x) => NOMES_PROP[x]).join(', '),
  };
});
