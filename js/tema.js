// Tema claro/escuro, cor de destaque e acessibilidade (letra maior, cores e sinais). Carregado no <head> (script comum, não módulo),
// para a página já abrir com as cores certas, sem piscar.
(function () {
  const CHAVE = 'ficha-dnd:tema';
  // A cor da tela em uso (da ficha aberta ou do modo mestre), para a página já abrir nela.
  const CHAVE_ATUAL = 'ficha-dnd:cor-atual';
  // Cada cor tem um tom para o fundo escuro e outro, mais forte, para o fundo claro.
  const PALETA = [
    { id: 'ouro', nome: 'Ouro', escuro: '#e3b54a', claro: '#9a6d0b' },
    { id: 'rubi', nome: 'Rubi', escuro: '#ef7186', claro: '#bf2f4a' },
    { id: 'esmeralda', nome: 'Esmeralda', escuro: '#5cc28a', claro: '#1f8752' },
    { id: 'safira', nome: 'Safira', escuro: '#74a9ff', claro: '#2a5fc0' },
    { id: 'ametista', nome: 'Ametista', escuro: '#b893ff', claro: '#7447d1' },
    { id: 'cobre', nome: 'Cobre', escuro: '#ec955a', claro: '#b4561a' },
    { id: 'gelo', nome: 'Gelo', escuro: '#7fd6e0', claro: '#1d7f8c' },
  ];

  function ler() {
    try {
      const t = JSON.parse(localStorage.getItem(CHAVE) || '{}');
      return {
        modo: ['auto', 'escuro', 'claro'].includes(t.modo) ? t.modo : 'escuro',
        cor: t.cor || 'ouro', // padrão das fichas que não escolheram a sua
        corMestre: t.corMestre || t.cor || 'ouro',
        ultima: t.ultima || '', // última cor escolhida numa ficha: as fichas novas nascem com ela
        letra: ['grande', 'maior'].includes(t.letra) ? t.letra : 'normal',
        sinais: t.sinais === true, // cores para daltônicos e estados com palavra ou forma
        avisos: t.avisos === true, // avisos esperam a pessoa fechar
        semConfirmacoes: t.semConfirmacoes === true, // some com os avisos de "feito"
        detalhes: t.detalhes === 'embaixo' ? 'embaixo' : 'lado', // no computador, onde os detalhes abrem
        cartoes: t.cartoes === 'lado' ? 'lado' : 'lugar', // no computador, onde abrem os cartões da ficha
        cartoesMestre: t.cartoesMestre === 'lugar' ? 'lugar' : 'lado', // e os do modo mestre
      };
    } catch {
      return { modo: 'escuro', cor: 'ouro', corMestre: 'ouro', ultima: '', letra: 'normal', sinais: false, avisos: false, semConfirmacoes: false, detalhes: 'lado', cartoes: 'lugar', cartoesMestre: 'lado' };
    }
  }

  const sistemaClaro = () => window.matchMedia?.('(prefers-color-scheme: light)').matches;

  /** Luminância relativa (WCAG), de 0 a 1. */
  function luz(hex) {
    const n = parseInt(hex.slice(1), 16);
    const canal = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
  }

  /** Texto escuro ou claro em cima da cor, pelo contraste. */
  const sobre = (hex) => (luz(hex) > 0.22 ? '#16120a' : '#ffffff');

  /** Com os sinais ligados, escurece (ou clareia) o destaque até ler bem sobre qualquer fundo do app. */
  function reforcar(hex, claro, papel = claro ? '#dfe3e8' : '#26313f') {
    const fundo = luz(papel);
    const alvo = claro ? 0 : 255;
    let cor = hex;
    for (let k = 1; k <= 10; k++) {
      const [a, b] = [luz(cor), fundo].sort((x, y) => y - x);
      if ((a + 0.05) / (b + 0.05) >= 4.6) break;
      cor = `#${[1, 3, 5].map((i) => {
        const v = parseInt(hex.slice(i, i + 2), 16);
        return Math.round(v + (alvo - v) * k * 0.08).toString(16).padStart(2, '0');
      }).join('')}`;
    }
    return cor;
  }

  /** A cor no papel branco (PDF): o tom claro, em qualquer tema, escurecido se não der para ler. */
  const noPapel = (cor) => reforcar(resolver(cor, true) || resolver(ler().cor, true) || PALETA[0].claro, true, '#ffffff');

  const temaClaro = (t) => t.modo === 'claro' || (t.modo === 'auto' && sistemaClaro());

  /** O tom de uma cor (id da paleta ou #rrggbb) no tema claro ou escuro; '' se não é cor. */
  function resolver(cor, claro) {
    const p = PALETA.find((x) => x.id === cor);
    if (p) return claro ? p.claro : p.escuro;
    return /^#[0-9a-f]{6}$/i.test(cor) ? cor : '';
  }

  let atual = localStorage.getItem(CHAVE_ATUAL) || '';

  /** Troca a cor de destaque da tela: a da ficha aberta ou a do mestre. '' volta ao padrão. */
  function usar(cor) {
    if ((cor || '') === atual) return;
    atual = cor || '';
    localStorage.setItem(CHAVE_ATUAL, atual);
    aplicar();
  }

  function aplicar(t = ler()) {
    const claro = temaClaro(t);
    const raiz = document.documentElement;
    raiz.dataset.tema = claro ? 'claro' : 'escuro';
    const escolhida = resolver(atual, claro) || resolver(t.cor, claro) || PALETA[0].escuro;
    const cor = t.sinais ? reforcar(escolhida, claro) : escolhida;
    raiz.toggleAttribute('data-sinais', Boolean(t.sinais));
    if (t.letra === 'grande' || t.letra === 'maior') raiz.dataset.letra = t.letra; else raiz.removeAttribute('data-letra');
    raiz.style.setProperty('--destaque', cor);
    raiz.style.setProperty('--sobre-destaque', sobre(cor));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = claro ? '#e8ecf1' : '#0f151e';
  }

  function salvar(t) {
    localStorage.setItem(CHAVE, JSON.stringify(t));
    aplicar(t);
    window.dispatchEvent?.(new Event('preferencia-mudou'));
  }

  window.matchMedia?.('(prefers-color-scheme: light)').addEventListener?.('change', () => aplicar());
  window.FichaTema = { PALETA, ler, salvar, aplicar, usar, noPapel, corDe: (cor) => resolver(cor, temaClaro(ler())) };
  aplicar();
})();
