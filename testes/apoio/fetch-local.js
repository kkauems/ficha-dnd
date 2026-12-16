// O Node não faz fetch de file://. Os módulos de js/dados/ buscam data/*.json com
// new URL(..., import.meta.url), então nos testes o fetch lê o arquivo do disco.
// Importe este arquivo ANTES de qualquer módulo que use js/dados/carregar.js.
import { readFile } from 'node:fs/promises';

const fetchOriginal = globalThis.fetch;

globalThis.fetch = async (url, ...resto) => {
  const u = new URL(String(url));
  if (u.protocol !== 'file:') return fetchOriginal(url, ...resto);
  try {
    const texto = await readFile(u, 'utf8');
    return new Response(texto, { status: 200, headers: { 'content-type': 'application/json' } });
  } catch {
    return new Response('', { status: 404 });
  }
};
