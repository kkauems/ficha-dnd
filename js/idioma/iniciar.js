// Liga o idioma antes do primeiro desenho. Em português não baixa nada além deste arquivo;
// em inglês carrega o tradutor e os dicionários. `?lang=en` (ou pt) no endereço também escolhe.
import { idiomaAtual, guardarIdioma } from './preferencia.js';

const pedido = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lang');
if (pedido === 'en' || pedido === 'pt') guardarIdioma(pedido);

if (idiomaAtual() === 'en') {
  try {
    const { ligarTraducao } = await import('./tradutor.js');
    await ligarTraducao();
  } catch (e) {
    console.warn('Tradução indisponível, a tela fica em português.', e);
  }
}
