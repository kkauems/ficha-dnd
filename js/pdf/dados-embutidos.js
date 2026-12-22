// A ficha vai escondida nas propriedades do PDF que o app gera, para importar de volta sem ler o texto.
// Sem o diário nem a foto: o PDF é feito para entregar a outras pessoas.
export const MARCA = 'ficha-dnd:';

export function embutirFicha(ficha) {
  const limpa = { ...ficha, diario: undefined, historia: { ...ficha.historia, foto: '' } };
  return MARCA + btoa(Array.from(new TextEncoder().encode(JSON.stringify(limpa)), (b) => String.fromCharCode(b)).join(''));
}

/** O texto JSON da ficha, ou '' se o PDF não foi gerado pelo app. */
export function fichaEmbutida(texto) {
  const t = String(texto || '');
  if (!t.startsWith(MARCA)) return '';
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(t.slice(MARCA.length)), (c) => c.charCodeAt(0)));
  } catch { return ''; }
}
