// Ficha aberta dentro do modo mestre, só para ler: o app inteiro roda num quadro (iframe) com a ficha recebida.
// Quem abre o quadro (js/personagens/visor-app.js) deixa a ficha em `iframe.fichaParaLer`.
// Script comum, o primeiro da página: antes de qualquer módulo, troca o armazenamento do aparelho por um que
// só existe na memória. Assim nada feito aqui dentro chega às fichas e campanhas de quem está lendo.
(function () {
  let quadro = null;
  try { quadro = window.frameElement; } catch { /* quadro de outro endereço */ }
  const texto = quadro?.fichaParaLer;
  if (!texto) return;

  class Memoria {
    #dados = new Map();
    get length() { return this.#dados.size; }
    key(i) { return [...this.#dados.keys()][i] ?? null; }
    getItem(k) { return this.#dados.get(String(k)) ?? null; }
    setItem(k, v) { this.#dados.set(String(k), String(v)); }
    removeItem(k) { this.#dados.delete(String(k)); }
    clear() { this.#dados.clear(); }
  }
  const local = new Memoria();
  // Só a aparência, os livros e o idioma vêm do aparelho. Conta, sessão, campanhas e as outras fichas ficam de fora.
  for (const k of ['ficha-dnd:tema', 'ficha-dnd:idioma', 'ficha-dnd:fontes']) {
    const v = window.localStorage.getItem(k);
    if (v !== null) local.setItem(k, v);
  }
  local.setItem('ficha-dnd:personagens', '["leitura"]');
  local.setItem('ficha-dnd:atual', 'leitura');
  local.setItem('ficha-dnd:p:leitura', texto);
  const sessao = new Memoria();
  Object.defineProperty(window, 'localStorage', { value: local });
  Object.defineProperty(window, 'sessionStorage', { value: sessao });
  if (window.localStorage !== local || window.sessionStorage !== sessao) { // sem a troca, abrir aqui gravaria no aparelho
    window.stop();
    window.location.replace('about:blank');
    return;
  }
  // O "voltar" do aparelho é de quem abriu o quadro. As janelas daqui usam um histórico próprio, também na memória:
  // no de verdade, fechar uma descrição voltaria uma página inteira e fecharia a ficha.
  const passos = [];
  Object.defineProperty(window.history, 'state', { get: () => passos.at(-1) ?? null });
  window.history.pushState = (estado) => { passos.push(estado); };
  window.history.back = () => setTimeout(() => {
    passos.pop();
    window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }));
  }, 0);
  window.FichaLeitura = true;
  document.documentElement.dataset.leitura = '';
})();
