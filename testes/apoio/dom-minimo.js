// O Node não tem DOM. js/interface.js (avisos) observa a página ao ser carregado;
// este arquivo dá o mínimo para importar módulos que usam toast() sem desenhar nada.
// Importe-o ANTES desses módulos (ex.: js/combate/).
globalThis.MutationObserver ??= class { observe() {} disconnect() {} };
globalThis.document ??= {
  documentElement: {},
  addEventListener() {},
  getElementById: () => null,
  querySelector: () => null,
  querySelectorAll: () => [],
};
globalThis.sessionStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
