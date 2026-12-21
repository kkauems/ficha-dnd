// Service worker: guarda os arquivos do app para funcionar sem internet.
// Ao mudar qualquer arquivo do app, aumente a VERSAO: isso instala o service worker novo
// e mostra o aviso de nova versão para quem está com o app aberto.
const VERSAO = 'ficha-v105';
const ARQUIVOS = [
  './',
  './index.html',
  './css/base.css',
  './css/layout.css',
  './css/ficha.css',
  './css/componentes.css',
  './css/abas.css',
  './css/pdf.css',
  './css/rolagem-mesa.css',
  './css/recursos.css',
  './css/topo-janelas.css',
  './css/acrescimos.css',
  './css/mestre.css',
  './js/app.js',
  './js/regras.js',
  './js/armazenamento.js',
  './js/dados/carregar.js',
  './js/dados/descricoes-regras.js',
  './js/dados/subclasses.js',
  './js/dados/opcoes.js',
  './data/magias.json',
  './data/guia-criacao.json',
  './data/caracteristicas.json',
  './data/habilidades.json',
  './data/livro.json',
  './data/magias-xge.json',
  './data/talentos.json',
  './data/armas.json',
  './data/ataques-magia.json',
  './data/criaturas.json',
  './data/subclasses.json',
  './data/opcoes.json',
  './data/descricoes-pt.json',
  './data/monstros.json',
  './data/regras.json',
  './data/descricoes-regras.json',
  './js/interface.js',
  './js/guia.js',
  './js/compartilhar.js',
  './js/efeitos.js',
  './js/nucleo/estado.js',
  './js/nucleo/acoes.js',
  './js/nucleo/catalogo.js',
  './js/nucleo/fontes.js',
  './js/nucleo/talentos.js',
  './js/nucleo/utilidades.js',
  './js/nucleo/calculos.js',
  './js/nucleo/campos.js',
  './js/nucleo/janela-escolha.js',
  './js/abas/ficha.js',
  './js/abas/pericias.js',
  './js/abas/caracteristicas.js',
  './js/abas/habilidades-lista.js',
  './js/abas/habilidades-usos.js',
  './js/nucleo/habilidades.js',
  './js/abas/escolhas.js',
  './js/abas/talentos.js',
  './js/abas/combate.js',
  './js/abas/magias.js',
  './js/abas/diario.js',
  './js/abas/companheiros.js',
  './js/abas/mesa.js',
  './js/abas/itens.js',
  './js/abas/historia.js',
  './js/abas/ajustes.js',
  './js/abas/ajuda.js',
  './js/busca/indice.js',
  './js/busca/janela.js',
  './js/personagens/lista.js',
  './js/personagens/backup.js',
  './js/personagens/link.js',
  './js/personagens/subir-nivel.js',
  './js/personagens/guia-criacao.js',
  './js/magias/conjurar.js',
  './js/magias/lista.js',
  './js/magias/etiquetas.js',
  './js/magias/seletor.js',
  './js/magias/descricao.js',
  './js/magias/ataques-prontos.js',
  './js/combate/vida.js',
  './js/combate/condicoes.js',
  './js/combate/efeitos-ativos.js',
  './js/combate/efeitos-rolagem.js',
  './js/combate/bonus-recebido.js',
  './js/combate/recursos.js',
  './js/combate/descansos.js',
  './js/dados-rolagem/sorteio.js',
  './js/dados-rolagem/preferencias.js',
  './js/dados-rolagem/rolagem.js',
  './js/dados-rolagem/animacao.js',
  './js/dados-rolagem/bandeja.js',
  './js/pdf/html.js',
  './js/pdf/paginas.js',
  './js/pdf/gerar.js',
  './js/ui/ordem.js',
  './js/ui/cartoes.js',
  './js/ui/organizar.js',
  './js/ui/listas.js',
  './js/ui/folhas.js',
  './js/ui/atualizacao.js',
  './js/ui/eventos.js',
  './js/ui/nota-rapida.js',
  './js/ui/editor-valor.js',
  './js/ui/topo.js',
  './js/ui/tela.js',
  './js/ui/navegacao.js',
  './js/ui/edicao.js',
  './js/icones.js',
  './js/mestre.js',
  './js/mestre/estado.js',
  './js/mestre/dados.js',
  './js/mestre/desenho.js',
  './js/mestre/combate.js',
  './js/mestre/encontros.js',
  './js/mestre/folha.js',
  './js/mestre/grupo.js',
  './js/mestre/preparo.js',
  './js/mestre/mundo.js',
  './js/mestre/diario.js',
  './js/mestre/campanha.js',
  './js/mestre/eventos.js',
  './js/lib/qrcode.js',
  './js/tema.js',
  './js/recorte.js',
  './fontes/alegreya.woff2',
  './fontes/alegreya-sans-400.woff2',
  './fontes/alegreya-sans-500.woff2',
  './fontes/alegreya-sans-700.woff2',
  './fontes/alegreya-sans-800.woff2',
  './manifest.webmanifest',
  './icons/icone.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(chaves.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Rede primeiro (para pegar atualizações), cache se estiver offline.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' }) // revalida com o servidor, ignorando o cache do navegador
      .then((resp) => {
        if (resp.ok) {
          const copia = resp.clone();
          caches.open(VERSAO).then((c) => c.put(req, copia));
        }
        return resp;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))),
  );
});
