// Números impressos numa ficha: valor de atributo com o modificador junto, bônus com sinal.
const mod = (v) => Math.floor((v - 10) / 2);
/** O primeiro número do texto, com o sinal; NaN se não houver. */
export const inteiro = (t) => { const m = String(t).replace(/[−–]/g, '-').match(/[+-]?\s?\d+/); return m ? Number(m[0].replace(/\s/g, '')) : NaN; };

/** Números de um texto como "18 (+4)", "+4 (18)", "18" ou "+4": { valor, mod }. */
export function lerAtributo(textos) {
  const nums = textos.flatMap((t) => [...String(t).replace(/[−–]/g, '-').matchAll(/([+-]?)\s?(\d{1,2})(?!\d)/g)].map((m) => ({ sinal: Boolean(m[1]), n: Number(m[1] + m[2]) })));
  for (const a of nums) for (const b of nums) if (a !== b && !a.sinal && a.n >= 1 && a.n <= 30 && mod(a.n) === b.n && (b.sinal || a.n !== b.n)) return { valor: a.n, mod: b.n };
  if (nums.length === 1 && !nums[0].sinal && nums[0].n >= 3 && nums[0].n <= 30) return { valor: nums[0].n };
  return nums.length && nums[0].sinal ? { mod: nums[0].n } : {};
}
