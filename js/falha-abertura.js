// Se o app não conseguir abrir (um arquivo não baixou), mostra um aviso com "Tentar de novo" no lugar da tela
// vazia. Script comum, fora dos módulos: tem de rodar mesmo quando eles falham.
(function () {
  function mostrar() {
    var alvo = document.getElementById('conteudo');
    if (!alvo || alvo.childElementCount) return;
    var en = document.documentElement.lang === 'en';
    var caixa = document.createElement('section');
    caixa.className = 'cartao';
    caixa.setAttribute('role', 'alert');
    var texto = document.createElement('p');
    texto.textContent = en ? 'The app could not open. Check your connection and try again.'
      : 'Não consegui abrir o app. Confira a internet e tente de novo.';
    var botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'botao largo destaque';
    botao.textContent = en ? 'Try again' : 'Tentar de novo';
    botao.onclick = function () { location.reload(); };
    caixa.append(texto, botao);
    alvo.append(caixa);
  }
  // Um módulo que não baixa dispara erro no próprio <script>; um dado que falha, uma promessa rejeitada.
  window.addEventListener('error', function () { setTimeout(mostrar, 500); }, true);
  window.addEventListener('unhandledrejection', function () { setTimeout(mostrar, 500); });
})();
