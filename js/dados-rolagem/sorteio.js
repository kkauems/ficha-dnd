// Sorteio dos dados: um dado justo e a rolagem de expressões como "2d6+3".

/** Um dado justo de N faces. */
export function dado(faces) {
  const b = new Uint32Array(1);
  crypto.getRandomValues(b);
  return 1 + (b[0] % faces);
}

/**
 * Rola uma expressão como "2d6+3" ou "1d8 + 1d6 − 1". No crítico, os dados dobram.
 * `digitado(qtd, faces)`: soma de um grupo de dados rolados na mesa, no lugar do sorteio.
 */
export function rolarExpressao(expr, critico = false, rerrolar12 = false, digitado = null) {
  const partes = [];
  let total = 0;
  const limpa = String(expr).replace(/−/g, '-').replace(/\s+/g, '');
  const re = /([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/gi;
  let m;
  while ((m = re.exec(limpa))) {
    if (m[3]) {
      const sinal = m[1] === '-' ? -1 : 1;
      const qtd = Math.min(100, (Number(m[2]) || 1) * (critico ? 2 : 1));
      const faces = Number(m[3]);
      if (digitado) {
        const soma = digitado(qtd, faces);
        total += sinal * soma;
        partes.push(`${sinal < 0 ? '− ' : partes.length ? '+ ' : ''}${qtd}d${faces} [${soma}]`);
        continue;
      }
      const rolados = Array.from({ length: qtd }, () => dado(faces));
      const trocas = [];
      if (rerrolar12) rolados.forEach((v, k) => { if (v <= 2) { rolados[k] = dado(faces); trocas.push(`${v}→${rolados[k]}`); } });
      total += sinal * rolados.reduce((s, x) => s + x, 0);
      partes.push(`${sinal < 0 ? '− ' : partes.length ? '+ ' : ''}${qtd}d${faces} [${rolados.join(', ')}]${trocas.length ? ` (rolou de novo ${trocas.join(', ')})` : ''}`);
    } else if (m[5]) {
      const v = (m[4] === '-' ? -1 : 1) * Number(m[5]);
      total += v;
      partes.push(v < 0 ? `− ${-v}` : `${partes.length ? '+ ' : ''}${v}`);
    }
  }
  return { total: Math.max(0, total), detalhe: partes.join(' ') };
}
