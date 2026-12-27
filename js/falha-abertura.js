// Se o app não conseguir abrir (um arquivo não baixou), mostra um aviso com "Tentar de novo" no lugar da tela
// vazia. Script comum, fora dos módulos: tem de rodar mesmo quando eles falham.
(function () {
  var rede = false; // a falha foi de um arquivo que não baixou
  function semArmazenamento() {
    try { localStorage.getItem('ficha-dnd'); return false; } catch (e) { return true; }
  }
  function motivo(en) {
    if (semArmazenamento()) {
      return en ? 'This browser is blocking storage for this site, and the app needs it to save your sheets. Allow cookies or leave the private window, then try again.'
        : 'O navegador bloqueia o armazenamento deste site, e o app precisa dele para guardar as fichas. Permita os cookies ou saia da janela anônima e tente de novo.';
    }
    if (rede || navigator.onLine === false) {
      return en ? 'The app could not open. Check your connection and try again.'
        : 'Não consegui abrir o app. Confira a internet e tente de novo.';
    }
    return en ? 'The app hit an error while opening. Your sheets are still saved on this device. Try again in a moment.'
      : 'O app teve um erro ao abrir. Suas fichas continuam guardadas neste aparelho. Tente de novo daqui a pouco.';
  }
  function mostrar() {
    var alvo = document.getElementById('conteudo');
    if (!alvo || alvo.childElementCount) return;
    var en = document.documentElement.lang === 'en';
    var caixa = document.createElement('section');
    caixa.className = 'cartao';
    caixa.setAttribute('role', 'alert');
    var texto = document.createElement('p');
    texto.textContent = motivo(en);
    var botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'botao largo destaque';
    botao.textContent = en ? 'Try again' : 'Tentar de novo';
    botao.onclick = function () { location.reload(); };
    caixa.append(texto, botao);
    alvo.append(caixa);
  }
  function anotar(e) {
    if (/failed to fetch|load failed|networkerror|module script|imported module|^data\/.*: \d+$/i.test(String(e && e.message))) rede = true;
    setTimeout(mostrar, 500);
  }
  // Um módulo que não baixa dispara erro no próprio <script>; um dado que falha, uma promessa rejeitada.
  window.addEventListener('error', function (ev) {
    if (ev.target && ev.target.tagName === 'SCRIPT') rede = true;
    else if (ev.target && ev.target.tagName) return; // imagem ou estilo: o app abre sem eles
    anotar(ev.error);
  }, true);
  window.addEventListener('unhandledrejection', function (ev) { anotar(ev.reason); });
})();
