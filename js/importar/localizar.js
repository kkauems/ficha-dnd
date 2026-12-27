// Acha os rótulos de uma ficha qualquer e o valor de cada um. O valor pode estar no mesmo pedaço de texto
// ("Raça: Anão", "FOR 18 (+4)") ou solto embaixo, em cima, à direita ou à esquerda do rótulo. O lado é
// decidido por votação: num mesmo grupo de rótulos, vale o lado em que mais valores fazem sentido.

const letra = (c) => { const b = c.normalize('NFD')[0].toLowerCase(); return /[a-z0-9]/.test(b) ? b : c; };
/** Sem acento e em minúsculas, com o mesmo tamanho do original (as posições continuam valendo). */
export const dobrar = (t) => t.split('').map(letra).join('');

const miolo = (s) => s.replace(/ /g, '[^a-z0-9:,;|]+');
/** Um localizador por grupo de rótulos: `dicionario` é { chave: [sinônimos] }. */
export function localizador(dicionario) {
  const porNome = new Map();
  for (const [chave, nomes] of Object.entries(dicionario)) for (const n of nomes) if (!porNome.has(n)) porNome.set(n, chave);
  const todos = [...porNome.keys()].sort((a, b) => b.length - a.length);
  return { porNome, re: new RegExp(`(?<![a-z0-9])(?:${todos.map(miolo).join('|')})(?![a-z0-9])`, 'g') };
}

const limpo = (s) => s.replace(/[^a-z0-9]+/g, ' ').trim();
const SUFIXO = /^\s*\(?\s*(?:for|des|con|int|sab|car|str|dex|wis|cha)?\s*\)?\s*[.:*]*\s*$/;

/** O texto inteiro é um rótulo? Devolve a chave ("Acrobacia (Des)" conta como Acrobacia). */
export function rotuloInteiro(loc, t) {
  const d = dobrar(t);
  const direto = loc.porNome.get(limpo(d));
  if (direto) return direto;
  loc.re.lastIndex = 0;
  const m = loc.re.exec(d);
  return m && !limpo(d.slice(0, m.index)) && SUFIXO.test(d.slice(m.index + m[0].length)) ? loc.porNome.get(limpo(m[0])) : null;
}

/**
 * Rótulos com o valor no mesmo pedaço de texto: [{ chave, ini, fim, valor }]. Vale com dois-pontos ou, para as
 * chaves de `numericas`, seguido de número; no meio de uma frase o rótulo sem dois-pontos precisa estar em maiúsculas.
 */
export function rotulosNoTexto(loc, t, numericas = () => false) {
  const d = dobrar(t);
  const achados = [];
  loc.re.lastIndex = 0;
  for (let m = loc.re.exec(d); m; m = loc.re.exec(d)) {
    const chave = loc.porNome.get(limpo(m[0]));
    const fim = m.index + m[0].length;
    const resto = d.slice(fim);
    const dois = resto.match(/^\s*(?:\([^)]*\))?\s*:\s*/);
    const original = t.slice(m.index, fim);
    const separado = /(?:^|[,;:|•·)]|\d|\s\s)\s*$/.test(d.slice(0, m.index)) || (original === original.toUpperCase() && original.length > 1);
    if (dois) achados.push({ chave, ini: m.index, fim: fim + dois[0].length, dois: true });
    else if (numericas(chave) && separado && /^\s*(?:=|\(\w+\))?\s*[+\-−–]?\s?\d/.test(resto)) achados.push({ chave, ini: m.index, fim });
  }
  return achados.map((a, i) => ({ ...a, valor: t.slice(a.fim, achados[i + 1]?.ini).trim() }));
}

const sobrepoe = (a, b, folga) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > -folga;
export const LADOS = ['abaixo', 'acima', 'direita', 'esquerda'];

/** Pedaços ao redor de um rótulo, do mais perto ao mais longe, com a distância. */
export function vizinhos(r, itens, lado, alcance) {
  const saida = [];
  for (const i of itens) {
    if (i === r || i.p !== r.p) continue;
    const dy = i.y - r.y;
    let dist = -Infinity;
    if (lado === 'abaixo' || lado === 'acima') {
      const d = lado === 'abaixo' ? dy : -dy;
      if (d > 2 && sobrepoe(r, i, r.w < 25 ? 12 : 4)) dist = d;
    } else if (Math.abs(dy) <= 5) dist = lado === 'direita' ? i.x - (r.x + r.w) : r.x - (i.x + i.w);
    if (dist >= (lado === 'abaixo' || lado === 'acima' ? 0 : -3) && dist <= alcance) saida.push({ i, dist: Math.max(0, dist) });
  }
  return saida.sort((a, b) => a.dist - b.dist);
}

/**
 * Escolhe o lado em que mais rótulos têm valor e devolve [{ r, v, usados }]. `ler(r, lado)` devolve
 * { v, usados, dist, peso? } ou null.
 */
export function votar(rotulos, ler, lados = LADOS) {
  let melhor = { pontos: 0, lista: [], lado: '' };
  for (const lado of lados) {
    const lista = rotulos.map((r) => ({ r, ...ler(r, lado) })).filter((x) => x.v !== undefined);
    const pontos = lista.reduce((s, x) => s + (x.peso || 1) + 0.5 * (1 - Math.min(1, x.dist / 100)), 0);
    if (pontos > melhor.pontos + 0.001) melhor = { pontos, lista, lado };
  }
  return melhor;
}
