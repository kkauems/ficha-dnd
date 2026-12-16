// Preferências da rolagem (animar, vibrar), guardadas no aparelho, e a vibração.

const CHAVE_PREF_DADOS = 'ficha-dnd:dados';
export function prefDados() {
  try { return { anim: true, vibrar: true, ...JSON.parse(localStorage.getItem(CHAVE_PREF_DADOS) || '{}') }; } catch { return { anim: true, vibrar: true }; }
}
export function salvarPrefDados(p) {
  try { localStorage.setItem(CHAVE_PREF_DADOS, JSON.stringify(p)); } catch { /* sem espaço: segue com o padrão */ }
}

export function vibrar(padrao) {
  if (prefDados().vibrar && navigator.vibrate) {
    try { navigator.vibrate(padrao); } catch { /* aparelho sem vibração */ }
  }
}
