// Idioma da interface, guardado no aparelho. O padrão é português.
// O inglês é só uma camada de tela: fichas, campanhas e sessões continuam gravadas como antes.
export const CHAVE_IDIOMA = 'ficha-dnd:idioma';

export function idiomaAtual() {
  try { return localStorage.getItem(CHAVE_IDIOMA) === 'en' ? 'en' : 'pt'; } catch { return 'pt'; }
}

export function guardarIdioma(id) {
  try { localStorage.setItem(CHAVE_IDIOMA, id === 'en' ? 'en' : 'pt'); } catch { /* sem armazenamento */ }
  globalThis.window?.dispatchEvent?.(new Event('preferencia-mudou'));
}
