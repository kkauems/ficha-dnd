// Contas puras da tradução: recebe um texto em português e devolve em inglês.
// O que não estiver no dicionário volta igual (aparece em português, sem quebrar).

// dicionario: { "português": "english" }. padroes: [[regex, "english com $1"]];
// cada grupo capturado também passa pela tradução.
export function criarTradutor(dicionario, padroes = []) {
  const mapa = new Map(Object.entries(dicionario));
  const regras = padroes.map(([re, para]) => [new RegExp(`^(?:${re})$`, 'u'), para]);
  const saidas = new Set(mapa.values());
  const SEPARADORES = [' · ', ' — ', ' / ', ', '];

  function nucleo(s, fundo) {
    const direto = mapa.get(s);
    if (direto !== undefined) return direto;
    if (saidas.has(s) || fundo > 3) return s; // já está em inglês
    // Mesma frase com outros números: a chave do dicionário usa # no lugar deles.
    const numeros = s.match(/\d+/g);
    const molde = numeros && mapa.get(s.replace(/\d+/g, '#'));
    if (molde !== undefined && numeros) { let i = 0; return molde.replace(/#/g, () => numeros[i++] ?? ''); }
    // Rótulo com pontuação no fim ("Vendaval:", "Região."): vale a chave sem ela.
    const fim = /^(.*\p{L})([:.])$/u.exec(s);
    if (fim && mapa.has(fim[1])) return mapa.get(fim[1]) + fim[2];
    for (const [re, para] of regras) {
      const m = re.exec(s);
      if (m) return para.replace(/\$(\d)/g, (_, n) => traduzir(m[Number(n)] ?? '', fundo + 1));
    }
    for (const sep of SEPARADORES) {
      if (s.includes(sep)) return s.split(sep).map((p) => traduzir(p, fundo + 1)).join(sep);
    }
    return s;
  }

  function traduzir(texto, fundo = 0) {
    const [, antes, meio, depois] = /^(\s*)([\s\S]*?)(\s*)$/.exec(String(texto));
    if (!meio || !/\p{L}/u.test(meio)) return String(texto);
    return antes + nucleo(meio.replace(/\s+/g, ' '), fundo) + depois;
  }

  return traduzir;
}
