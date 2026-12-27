// O menu e o topo já aparecem no HTML, antes de o app terminar de carregar. Um toque nessa hora fica guardado
// e vale assim que o app abre (`fichaPronta()`, em js/app.js), em vez de se perder ou dar erro.
// Script comum, fora dos módulos: tem de ouvir antes deles.
(function () {
  var guardado = null;
  function segurar(ev) {
    var alvo = ev.target.closest && ev.target.closest('.abas button, .topo button, .fab-dados');
    if (!alvo) return; // o "Tentar de novo" de js/falha-abertura.js continua valendo
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (guardado) guardado.removeAttribute('aria-busy');
    guardado = alvo;
    alvo.setAttribute('aria-busy', 'true');
  }
  window.addEventListener('click', segurar, true);
  window.fichaPronta = function () {
    window.removeEventListener('click', segurar, true);
    if (!guardado) return;
    guardado.removeAttribute('aria-busy');
    guardado.click();
    guardado = null;
  };
})();
