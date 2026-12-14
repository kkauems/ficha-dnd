// Tema claro/escuro e cor de destaque. Carregado no <head> (script comum, não módulo),
// para a página já abrir com as cores certas, sem piscar.
(function () {
  const CHAVE = 'ficha-dnd:tema';
  // Cada cor tem um tom para o fundo escuro e outro, mais forte, para o fundo claro.
  const PALETA = [
    { id: 'ouro', nome: 'Ouro', escuro: '#e0b84f', claro: '#a87912' },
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
      return { modo: ['auto', 'escuro', 'claro'].includes(t.modo) ? t.modo : 'escuro', cor: t.cor || 'ouro' };
    } catch {
      return { modo: 'escuro', cor: 'ouro' };
    }
  }

  const sistemaClaro = () => window.matchMedia?.('(prefers-color-scheme: light)').matches;

  /** Texto escuro ou claro em cima da cor, pelo contraste. */
  function sobre(hex) {
    const n = parseInt(hex.slice(1), 16);
    const canal = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const l = 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
    return l > 0.22 ? '#16120a' : '#ffffff';
  }

  function aplicar(t = ler()) {
    const claro = t.modo === 'claro' || (t.modo === 'auto' && sistemaClaro());
    const raiz = document.documentElement;
    raiz.dataset.tema = claro ? 'claro' : 'escuro';
    const p = PALETA.find((x) => x.id === t.cor);
    const cor = p ? (claro ? p.claro : p.escuro) : (/^#[0-9a-f]{6}$/i.test(t.cor) ? t.cor : PALETA[0].escuro);
    raiz.style.setProperty('--destaque', cor);
    raiz.style.setProperty('--sobre-destaque', sobre(cor));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = claro ? '#f3f0f6' : '#17141c';
  }

  function salvar(t) {
    localStorage.setItem(CHAVE, JSON.stringify(t));
    aplicar(t);
  }

  window.matchMedia?.('(prefers-color-scheme: light)').addEventListener?.('change', () => aplicar());
  window.FichaTema = { PALETA, ler, salvar, aplicar };
  aplicar();
})();
