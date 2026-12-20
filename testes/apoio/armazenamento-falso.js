// localStorage de mentira para testes que passam por salvarAgora(). Importe antes dos módulos do app.
const dados = new Map();
globalThis.localStorage ??= {
  getItem: (k) => (dados.has(k) ? dados.get(k) : null),
  setItem: (k, v) => { dados.set(k, String(v)); },
  removeItem: (k) => { dados.delete(k); },
};
globalThis.window ??= { dispatchEvent() {}, addEventListener() {} };
globalThis.CustomEvent ??= class { constructor(t, o) { this.type = t; Object.assign(this, o); } };
// Elemento de mentira: aceita qualquer chamada (toast() monta e insere um).
const falso = () => new Proxy(function () {}, {
  get: (_, k) => (k === 'children' ? [] : k === 'classList' ? { add() {}, remove() {}, toggle() {} } : falso()),
  set: () => true,
  apply: () => falso(),
});
globalThis.document.createElement = () => falso();
globalThis.document.body = falso();
globalThis.window.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
