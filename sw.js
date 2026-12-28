// Service worker: guarda os arquivos do app no aparelho. O app abre sempre pelo que está guardado,
// sem esperar a internet, e a versão nova é baixada em segundo plano (js/ui/atualizacao.js avisa).
// Uma página aberta continua recebendo os arquivos da versão com que abriu, mesmo depois de a nova
// assumir (aceita em outra aba): o que ela só carrega mais tarde, com import(), precisa combinar com o resto.
// As duas listas são geradas: depois de mudar qualquer arquivo do app, rode node ferramentas/versao.js.
// Cada arquivo leva a marca do seu conteúdo: numa versão nova, só o que mudou é baixado.
const ARQUIVOS = {
  './css/abas.css': '231a516711',
  './css/acessibilidade.css': '188cde8495',
  './css/acrescimos.css': '69d1a4554d',
  './css/base.css': '3391089cb0',
  './css/componentes.css': 'd7e15b68a2',
  './css/computador.css': '11865ef007',
  './css/criatura.css': '626af99502',
  './css/ficha-computador.css': 'daefa0485f',
  './css/ficha.css': '9684b6d1fc',
  './css/layout.css': '07770077b2',
  './css/leitura.css': 'df91fb76fa',
  './css/mapa.css': 'af7326b07d',
  './css/mestre-computador.css': '94616d1282',
  './css/mestre-mesa.css': 'c68db3d0ac',
  './css/mestre.css': 'd8a480b960',
  './css/moderno.css': 'ed494343f3',
  './css/pdf.css': 'd4aa44a3a1',
  './css/pecas.css': '314966e11f',
  './css/proprio.css': 'cf0d60978e',
  './css/recursos.css': 'fd8d3824c5',
  './css/rolagem-mesa.css': '40c4b1c3c5',
  './css/sessao.css': '14a8683bdf',
  './css/topo-janelas.css': 'de82f39f87',
  './data/ajudantes.json': '0e91a20d13',
  './data/armadilhas.json': '8b99665c83',
  './data/armas.json': 'ac6716d769',
  './data/ataques-magia.json': '3ff3befef2',
  './data/caracteristicas.json': 'c7fe286f52',
  './data/criaturas-tce.json': 'c836fc5457',
  './data/criaturas.json': '062fd02c03',
  './data/descricoes-pt.json': '5e3438ec03',
  './data/descricoes-regras.json': '5f867fbfd2',
  './data/encontros-aleatorios.json': '70dc6bcfd0',
  './data/equipamento.json': 'ce5446bb2f',
  './data/ferramentas.json': 'f242f01c9c',
  './data/guia-criacao.json': 'f0e26b8525',
  './data/habilidades.json': '9ceef82ba0',
  './data/idioma/en-interface.json': 'f150dc8bc4',
  './data/idioma/en-jogo.json': 'd9a6d131ea',
  './data/idioma/en-padroes.json': 'e85036a6af',
  './data/itens-aag.json': '976ba9aea6',
  './data/itens-comuns.json': 'c9cceb8266',
  './data/itens-tasha.json': '67e3940756',
  './data/listas-tasha.json': 'ccc3e8bd88',
  './data/livro.json': '2e7d4a4161',
  './data/magias-aag.json': 'c150bf4b57',
  './data/magias-tce.json': '450f195f0a',
  './data/magias-xge.json': '8e0abefecf',
  './data/magias.json': '73446bc9bd',
  './data/mestre-aag.json': '831611e3c1',
  './data/mestre-richten.json': 'e318e6c48e',
  './data/mestre-tasha.json': '778f7796ea',
  './data/monstros-fichas-livros.json': '1691ea02df',
  './data/monstros-fichas.json': '4cdfe23da5',
  './data/monstros-livros.json': '359995c181',
  './data/monstros.json': '22845a5dd4',
  './data/novidades.json': 'ca7d8d3e5c',
  './data/opcoes.json': 'b2aeef000f',
  './data/origens.json': 'b34cc0a37f',
  './data/personalidade.json': '3bb9f9b510',
  './data/racas-livros.json': '351481ed2d',
  './data/regras-resumo.json': '61b3b44bd7',
  './data/regras.json': 'aa1405d1a2',
  './data/subclasses.json': 'f569fb8b4b',
  './data/subir-nivel.json': 'f4db948ba1',
  './data/talentos.json': 'db857fd4b2',
  './data/tempo-livre.json': '157b0f9753',
  './data/versoes.json': 'd0aa5d2623',
  './fontes/alegreya-sans-400.woff2': 'dd6f01d1c8',
  './fontes/alegreya-sans-500.woff2': '8cba2f4fd2',
  './fontes/alegreya-sans-700.woff2': 'de2e9e8849',
  './fontes/alegreya-sans-800.woff2': '19460b416f',
  './fontes/alegreya.woff2': '47606c606e',
  './icons/apple-touch-icon.png': '32f0167df6',
  './icons/icon-192.png': '1738d55c76',
  './icons/icon-512.png': 'd918cd47f8',
  './icons/icone.svg': 'cad3870c37',
  './index.html': '64d6da4ef5',
  './js/abas/acessibilidade.js': '831df71ed8',
  './js/abas/ajuda.js': '60353cedcc',
  './js/abas/ajudante.js': '55cde1e326',
  './js/abas/ajustes.js': '20d7637c3f',
  './js/abas/caracteristicas.js': 'd287b9540f',
  './js/abas/combate.js': 'ceb149da70',
  './js/abas/companheiro-linha.js': '7c9cb528a0',
  './js/abas/companheiros.js': 'f57bdcd69e',
  './js/abas/descricao-item.js': 'f90e47324c',
  './js/abas/diario-links.js': 'f35c8ac62c',
  './js/abas/diario.js': '12b5b5eeff',
  './js/abas/equipamento-livro.js': '4d20a2570e',
  './js/abas/escolhas.js': '30bcc8864a',
  './js/abas/ferramentas.js': '1ec6139fde',
  './js/abas/ficha.js': 'e48df4fe82',
  './js/abas/habilidades-lista.js': 'efb8b2c41b',
  './js/abas/habilidades-usos.js': '41672eebf4',
  './js/abas/historia.js': '772ee79cc5',
  './js/abas/itens-magicos.js': '1f264bbd12',
  './js/abas/itens.js': '0f3ccab7a3',
  './js/abas/lados.js': '8f315cad19',
  './js/abas/magias.js': 'd5e6ba8b36',
  './js/abas/mesa-favoritos.js': 'dff1239824',
  './js/abas/mesa-mais.js': '63ff1b9b3a',
  './js/abas/mesa-sessao.js': '1b719cc8ce',
  './js/abas/mesa.js': 'afc8784f10',
  './js/abas/origens.js': 'f66414de4b',
  './js/abas/pericias.js': 'ca21c0d83b',
  './js/abas/personalidade.js': '0a481942f0',
  './js/abas/raca.js': '69b80bbf96',
  './js/abas/sessao-atacar.js': 'b8cb7f1307',
  './js/abas/sessao-campanhas.js': 'bcdbaee3ed',
  './js/abas/sessao-magia.js': '7d3455f53e',
  './js/abas/sessao-mapa.js': '1bccc222cc',
  './js/abas/sessao-opcoes.js': '890845ce6b',
  './js/abas/sessao-pedidos.js': '5e54fe66a0',
  './js/abas/sessao-pistas.js': '6749056530',
  './js/abas/sessao-recado.js': '7552d3141f',
  './js/abas/sessao-turno.js': '8717bcafdb',
  './js/abas/sessao.js': '8d14d91eb1',
  './js/abas/talentos.js': '07fb3970fd',
  './js/abas/tempo-livre.js': 'e72604b8ac',
  './js/ajuda/ficha-en.js': '918190eab6',
  './js/ajuda/ficha-pt.js': '43493cfc75',
  './js/ajuda/mestre-en.js': 'd6904b8118',
  './js/ajuda/mestre-pt.js': '6d57cf0c9f',
  './js/ajuda/secoes.js': '523275910f',
  './js/ajuda/versoes.js': '2b2e981e30',
  './js/antecipar.js': '84fca2596b',
  './js/app.js': '1ef64958d9',
  './js/armazenamento.js': '353c040612',
  './js/busca/indice.js': '0dcf7178a2',
  './js/busca/janela.js': 'e0ccd6c608',
  './js/combate/bonus-recebido.js': '9624f76b47',
  './js/combate/busca-bonus.js': '9117cee196',
  './js/combate/condicoes.js': '3cc1c91eec',
  './js/combate/descanso-volta.js': 'df765513fb',
  './js/combate/descansos.js': 'b957c21b7a',
  './js/combate/efeitos-ativos.js': 'b1f0b1ea16',
  './js/combate/efeitos-rolagem.js': 'f0734db884',
  './js/combate/forma-selvagem.js': '4ceb4c3c21',
  './js/combate/recursos.js': '038a3bd9b0',
  './js/combate/vida.js': '37cb73b0eb',
  './js/compartilhar.js': '021ca89845',
  './js/dados-rolagem/animacao.js': '34ea0b0771',
  './js/dados-rolagem/bandeja.js': '51b2fa22da',
  './js/dados-rolagem/estilo.js': 'b7a627700a',
  './js/dados-rolagem/manual.js': '681df75d69',
  './js/dados-rolagem/mesa.js': '1f18a3b2ae',
  './js/dados-rolagem/preferencias.js': 'ffe6700232',
  './js/dados-rolagem/rolagem.js': '744d714a0a',
  './js/dados-rolagem/sorteio.js': '53276be272',
  './js/dados/carregar.js': 'cf6ddb8c0a',
  './js/dados/descricoes-regras.js': 'fc6d9c8fbe',
  './js/dados/equipamento.js': 'da0fbacce8',
  './js/dados/mestre-tasha.js': '0c7fcc881c',
  './js/dados/opcoes.js': '5edf5ab87c',
  './js/dados/referencia-mestre.js': '19bd25b214',
  './js/dados/subclasses.js': '137dff77f4',
  './js/dados/xp-nd.js': 'a153537b32',
  './js/efeitos.js': 'd666662227',
  './js/falha-abertura.js': 'dd2ffd21fd',
  './js/guia-busca.js': 'acd380a3b2',
  './js/guia-regras.js': '615cd2361b',
  './js/guia.js': 'c507d2ed25',
  './js/icones.js': '3fb97a1452',
  './js/idioma/cartao.js': '2a92879129',
  './js/idioma/iniciar.js': '2bd42bd9c1',
  './js/idioma/original.js': 'f8e74929aa',
  './js/idioma/preferencia.js': 'b1f5a56363',
  './js/idioma/tradutor.js': '1587ae8a34',
  './js/idioma/traduzir.js': '6210fe3822',
  './js/importar/ataques.js': '47f3eec777',
  './js/importar/campos-beyond.js': 'e87bbbefcc',
  './js/importar/conferir-tela.js': '5fe30d2098',
  './js/importar/conferir.js': '26c0e93ba7',
  './js/importar/extrair-campos.js': '2c5ee8157d',
  './js/importar/extrair-texto.js': 'a96b58eff5',
  './js/importar/geometria.js': 'fc721a8c77',
  './js/importar/geral.js': 'a4f34a0ece',
  './js/importar/identidade.js': '026acb51c6',
  './js/importar/indice.js': '809fa4a1b9',
  './js/importar/interpretar.js': 'de31a4d0d1',
  './js/importar/localizar.js': '8cdbf2e8f6',
  './js/importar/magias-gerais.js': '65cea38e36',
  './js/importar/moedas.js': '6dcdb0d84e',
  './js/importar/monstro-linhas.js': '8fb01c2753',
  './js/importar/monstro.js': 'e291fd07de',
  './js/importar/montar-numeros.js': '3dc7fe3953',
  './js/importar/montar.js': 'd94601f5fd',
  './js/importar/numeros.js': 'c188b13936',
  './js/importar/pdf.js': '5cad4c94a8',
  './js/importar/rascunho.js': 'adca0426f0',
  './js/importar/rotulos-gerais.js': 'e559f5ef25',
  './js/importar/rotulos.js': '5cf7da4dde',
  './js/importar/secoes.js': 'a345bf5fd4',
  './js/interface.js': '7532fbca4b',
  './js/leitura/preparar.js': 'c751a6279c',
  './js/leitura/so-leitura.js': '513b1aaf6d',
  './js/leitura/vista-partes.js': 'e1c3148b06',
  './js/leitura/vista-textos.js': '6778e5c878',
  './js/leitura/vista.js': 'd3fe5db939',
  './js/lib/qrcode.js': 'fbfdcc429d',
  './js/magias/ataques-prontos.js': '3bd80ca146',
  './js/magias/conjurar.js': 'f57de06846',
  './js/magias/cura.js': 'b809ea52c1',
  './js/magias/descricao.js': '09cc6ea4dc',
  './js/magias/etiquetas.js': '0561a8eae6',
  './js/magias/linha-magia.js': '0509fed787',
  './js/magias/lista.js': 'ddf950d0d3',
  './js/magias/seletor.js': 'b919afc5e3',
  './js/mapa/desenho.js': '0fa0da27cb',
  './js/mapa/desenhos.js': 'dc37bf2307',
  './js/mapa/imagem.js': 'ab3a2fb0e1',
  './js/mapa/rascunho.js': 'd6b28b7825',
  './js/mapa/regras.js': '626e0a2c97',
  './js/mestre.js': '7b5b9c221a',
  './js/mestre/agora.js': '4075bf3348',
  './js/mestre/anotar-rolagem.js': 'cc1d815b14',
  './js/mestre/ao-vivo-acoes.js': '64e5b7bee9',
  './js/mestre/ao-vivo-mapa.js': 'dfc85174da',
  './js/mestre/ao-vivo-pedidos.js': '64885e0e30',
  './js/mestre/ao-vivo-recados.js': '64f20a2f67',
  './js/mestre/ao-vivo-rolagens.js': 'b1eda9ee9c',
  './js/mestre/ao-vivo.js': '3d85bc7ea3',
  './js/mestre/area.js': '0ac2277c6b',
  './js/mestre/atacar.js': 'a4c0e81c37',
  './js/mestre/atalhos.js': '00393eb7ba',
  './js/mestre/busca.js': '9815aca6ac',
  './js/mestre/campanha.js': 'ea1376fea6',
  './js/mestre/cartao-convite.js': '13fd24d973',
  './js/mestre/cartao-personagem.js': '7efd8d2892',
  './js/mestre/cartao-sessao.js': '591c620500',
  './js/mestre/cenas-regras.js': 'fa0ba09588',
  './js/mestre/cenas.js': 'd5ca4f308d',
  './js/mestre/combate.js': 'b230ad988c',
  './js/mestre/conta.js': '4e13779dbc',
  './js/mestre/convite.js': '655f5f41b4',
  './js/mestre/dados.js': '1a226d18eb',
  './js/mestre/desenho.js': '7c1a44365b',
  './js/mestre/desfazer.js': '88748ab5a3',
  './js/mestre/diario.js': '7d69086302',
  './js/mestre/editar-combatente.js': '0cd294ed73',
  './js/mestre/encontros.js': '3773a3c416',
  './js/mestre/entradas.js': 'eadc0c9c84',
  './js/mestre/entregas-folha.js': '0beb4d3dd7',
  './js/mestre/estado.js': 'a06306d4a5',
  './js/mestre/eventos.js': '8e5c1b2500',
  './js/mestre/feito.js': '73519dfcc8',
  './js/mestre/ficha-criatura.js': '4c4c536341',
  './js/mestre/ficha-enviada.js': 'e7ff3e8085',
  './js/mestre/ficha-jogador.js': 'b0f4fcb1de',
  './js/mestre/fichas-grupo.js': 'b654433569',
  './js/mestre/folha.js': 'dc3b124884',
  './js/mestre/grupo.js': '9e31760d39',
  './js/mestre/imagens.js': '9a1776cc1a',
  './js/mestre/ligacoes.js': 'f15e552833',
  './js/mestre/lista-monstros.js': 'b31d834a91',
  './js/mestre/mapa-desenho.js': 'e030734ab7',
  './js/mestre/mapa-envio.js': 'd105e78ff6',
  './js/mestre/mapa-gestos.js': '620dc44974',
  './js/mestre/mapa-janela.js': '277334e32b',
  './js/mestre/mapa.js': '62eb7d48db',
  './js/mestre/mesa.js': '8de565c5d9',
  './js/mestre/monstro-enviado.js': '34aeca398b',
  './js/mestre/movimentos.js': '446ab281d3',
  './js/mestre/mundo.js': '9c8aba591b',
  './js/mestre/ordem.js': '0ce947ab1b',
  './js/mestre/painel.js': '9d790fb588',
  './js/mestre/pedidos-folha.js': 'f48cc4b530',
  './js/mestre/preparo.js': '3f662f947e',
  './js/mestre/previa-ficha.js': '22317670fe',
  './js/mestre/referencia-astral.js': '745ec290af',
  './js/mestre/referencia-richten.js': 'ca3faaba01',
  './js/mestre/referencia-tasha.js': '8261d83f23',
  './js/mestre/referencia.js': '55b4698d7c',
  './js/mestre/registro-texto.js': '8f2b32b461',
  './js/mestre/registro.js': '83e0470de9',
  './js/mestre/retrato.js': '520763e088',
  './js/mestre/roteiro.js': 'c48777358a',
  './js/mestre/usos.js': '3b67b8dd39',
  './js/nucleo/acoes.js': '5942e43c53',
  './js/nucleo/adicionar.js': 'af42241d8d',
  './js/nucleo/ajudantes.js': '8427106ec1',
  './js/nucleo/botoes.js': 'e1a9660822',
  './js/nucleo/calculos.js': '55f91da45f',
  './js/nucleo/campos.js': '744a610cee',
  './js/nucleo/catalogo.js': 'd0de8a9fb4',
  './js/nucleo/cor.js': '091e94b888',
  './js/nucleo/criaturas.js': '35a988b85e',
  './js/nucleo/erros.js': 'c1947f51b6',
  './js/nucleo/estado.js': '63e2372158',
  './js/nucleo/favoritos.js': '0d8da5109a',
  './js/nucleo/ferramentas.js': 'ecaf8aee34',
  './js/nucleo/fontes.js': 'b42bfc1026',
  './js/nucleo/forma.js': 'ca1001bbe4',
  './js/nucleo/habilidades.js': 'cf11f65b4c',
  './js/nucleo/ids.js': '485b0adae8',
  './js/nucleo/janela-escolha.js': '2310105253',
  './js/nucleo/linha.js': '33675c8cd5',
  './js/nucleo/nivel-regras.js': 'bf199bbe08',
  './js/nucleo/opcionais.js': '2aad4f043e',
  './js/nucleo/origem.js': '9b6d4a1c9c',
  './js/nucleo/origens.js': '62fb0729fd',
  './js/nucleo/personalidade.js': '8e45c54aa9',
  './js/nucleo/sinais.js': '6f66b06b79',
  './js/nucleo/talentos.js': '493f56cf78',
  './js/nucleo/termo.js': '695ce558bc',
  './js/nucleo/usos.js': '59d0c0d6b0',
  './js/nucleo/utilidades.js': 'a265a6a265',
  './js/nuvem/campanha.js': 'df80045c33',
  './js/nuvem/config.js': '4a8dd65c9c',
  './js/nuvem/conta.js': '993719aa47',
  './js/nuvem/firebase.js': '77d1313133',
  './js/nuvem/identidade.js': '00135503b3',
  './js/nuvem/organizacao-regras.js': '2a735e127b',
  './js/nuvem/organizacao.js': '10c29cde8d',
  './js/nuvem/preferencias-regras.js': '222f8f1c0c',
  './js/nuvem/preferencias.js': 'd88d829dfe',
  './js/nuvem/salas.js': '0df142e2a4',
  './js/nuvem/sincronia.js': '7890221ea3',
  './js/nuvem/tempo-real.js': 'c72f51c758',
  './js/nuvem/ui.js': '4fafc35cf4',
  './js/pdf/campos.js': '001cc9d35d',
  './js/pdf/dados-embutidos.js': 'a6e1531b7c',
  './js/pdf/extras.js': '245a34d250',
  './js/pdf/fontes-pdf.js': 'f2eb0f8888',
  './js/pdf/gerar.js': '591147448d',
  './js/pdf/html.js': '9ea42510d5',
  './js/pdf/paginas.js': 'eea6308b03',
  './js/pdf/preferencia.js': '4e0244b179',
  './js/pdf/preparar.js': '70cf0e35a4',
  './js/pdf/vetor.js': 'c6a2fd920d',
  './js/personagens/backup-tudo.js': '239a7e13fa',
  './js/personagens/backup.js': '01194d8235',
  './js/personagens/ficha-monstro.js': 'd2e9133869',
  './js/personagens/guia-criacao.js': '2acf04cf52',
  './js/personagens/guia-extras.js': '5a4d34889a',
  './js/personagens/link-auto.js': '8eaec99f70',
  './js/personagens/link-nuvem.js': '80118d4215',
  './js/personagens/link.js': 'b3f57c5d67',
  './js/personagens/lista.js': '6dd4644ecd',
  './js/personagens/subir-nivel-passos.js': 'e79921b03c',
  './js/personagens/subir-nivel.js': '1c3d699075',
  './js/personagens/visor-app.js': '76b9c99f5f',
  './js/proprio/acervo.js': 'dfece77da2',
  './js/proprio/campos.js': '27d4715fe4',
  './js/proprio/catalogo.js': '0876db6813',
  './js/proprio/detalhes.js': 'cb06212746',
  './js/proprio/editor.js': '10bb183cf1',
  './js/proprio/formato.js': 'da6524ca1a',
  './js/proprio/formularios.js': '2272ad1dc4',
  './js/proprio/janela.js': 'caf84cf198',
  './js/proprio/marcas.js': '65c6462af8',
  './js/proprio/pacote.js': 'dc665c84d7',
  './js/proprio/trocas.js': 'c1ad0ee5cc',
  './js/proprio/usados.js': '47a211b787',
  './js/proprio/uso.js': 'a1c155d39f',
  './js/recorte.js': 'c987dad07d',
  './js/regras.js': '5e0226eae0',
  './js/sessao/acoes-jogador.js': '7fd80c848a',
  './js/sessao/acoes.js': '70673e7f91',
  './js/sessao/aviso-turno.js': 'cf4f4d2461',
  './js/sessao/campanhas.js': '1c5c002684',
  './js/sessao/conexao.js': 'c92a5619e4',
  './js/sessao/do-mestre.js': 'ae8e4205e8',
  './js/sessao/entregas.js': '0fd0f828ac',
  './js/sessao/feito.js': 'bac35299b3',
  './js/sessao/jogador.js': '50ab349693',
  './js/sessao/mapa-jogador.js': '8e6d759530',
  './js/sessao/mapa.js': '0e1783e211',
  './js/sessao/minhas-rolagens.js': 'f93b8b5a14',
  './js/sessao/opcoes-turno.js': 'a8600379b6',
  './js/sessao/pedidos-jogador.js': 'bb14023319',
  './js/sessao/pedidos.js': '26f940d89c',
  './js/sessao/publico.js': '2a5cf4d659',
  './js/sessao/recados-jogador.js': '52ed9a1fdf',
  './js/sessao/recados.js': 'a37ebf8c0d',
  './js/sessao/rolagens-jogador.js': '915d3de773',
  './js/sessao/rolagens.js': 'd9ad34d1ac',
  './js/sessao/turno-jogador.js': '28fbe21a1f',
  './js/sessao/turno.js': '50e8449c4b',
  './js/tema.js': 'c032893c2b',
  './js/toques-cedo.js': '5580b331d3',
  './js/ui/adicionar.js': 'f7fcda79ad',
  './js/ui/ajuda-pagina.js': '88fdb4975e',
  './js/ui/anunciar.js': '5fdde9cf67',
  './js/ui/ao-lado.js': '612298d48c',
  './js/ui/atualizacao.js': '19d215c9cc',
  './js/ui/cartoes.js': 'ceffe5a6cf',
  './js/ui/colunas.js': '62c32e54b8',
  './js/ui/computador.js': '7cf25d005f',
  './js/ui/desfazer.js': '6219ed16f1',
  './js/ui/edicao.js': '9b6fa6a0c4',
  './js/ui/editor-valor.js': '2c6b8f3d33',
  './js/ui/erros.js': 'fa02fcd6bb',
  './js/ui/eventos.js': '1be65f1df7',
  './js/ui/foco.js': '8089b88e83',
  './js/ui/folhas.js': '51a7ec2874',
  './js/ui/gestos-abas-contas.js': '83918fd24c',
  './js/ui/gestos-abas.js': 'c8010520ee',
  './js/ui/gestos.js': '000d9defc8',
  './js/ui/lateral.js': '7c725144dc',
  './js/ui/listas.js': '9cdfc84a98',
  './js/ui/navegacao.js': 'a0b34009a5',
  './js/ui/nota-rapida.js': 'be9e0c9d3c',
  './js/ui/novidades.js': 'b721138296',
  './js/ui/ordem.js': 'df722cd97b',
  './js/ui/organizacao.js': '10890e1545',
  './js/ui/organizar.js': 'd078244c19',
  './js/ui/outras-abas.js': 'f20eb5820b',
  './js/ui/segmentado.js': 'e592fc0623',
  './js/ui/tela.js': '581d307479',
  './js/ui/termos.js': 'd54433d73e',
  './js/ui/topo.js': '6131e5ebd4',
  './js/ui/tour.js': 'e5ef77da37',
  './js/vendor/firebase-comum.js': '956f406c90',
  './js/vendor/firebase.js': 'ca800758a4',
  './manifest.webmanifest': 'a046fe19d1',
}; // fim de ARQUIVOS
// Bibliotecas grandes que poucos usam: ficam guardadas a partir do primeiro uso.
const SOB_DEMANDA = {
  './js/vendor/firebase-vivo.js': '863f6f91aa',
  './js/vendor/jspdf.umd.min.js': '0537038a63',
  './fontes/pdf/sans.ttf': '830ae124df',
  './fontes/pdf/sans-bold.ttf': 'a1eea594c2',
  './fontes/pdf/serif-bold.ttf': 'cd6d3e3f92',
  './js/vendor/pdf.min.js': '978fd1b2d1',
  './js/vendor/pdf.worker.min.js': '38cde53119',
  './icons/icon-maskable-512.png': '1a18d91a48',
  './data/idioma/en-conteudo.json': 'e0baf62053',
  './data/idioma/en-magias-srd.json': 'fbbfe2865d',
  './data/monstros-fichas-en.json': '1ce990172e',
  './data/monstros-fichas-livros-en.json': '0c0fabb067',
  './data/idioma/en-monstros.json': 'b0fe6ae9c3',
  './data/idioma/en-mestre.json': '9d426a0244',
  './js/guia-en.js': 'd8b7d88dbb',
}; // fim de SOB_DEMANDA

const TODOS = { ...ARQUIVOS, ...SOB_DEMANDA };
const LISTA = './lista-de-arquivos'; // as marcas do que está em cada cache, para a versão seguinte comparar
/** Nome do cache desta versão: muda sozinho quando qualquer marca muda. */
const VERSAO = `ficha-${[...JSON.stringify(TODOS)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7).toString(36)}`;
const PAGINAS = 'paginas-abertas'; // de que versão é cada página aberta
const NO_COMPUTADOR = ['localhost', '127.0.0.1'].includes(location.hostname); // desenvolvendo: rede primeiro

async function marcaDe(resposta) {
  const soma = await crypto.subtle.digest('SHA-256', await resposta.clone().arrayBuffer());
  return [...new Uint8Array(soma)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 10);
}

/**
 * Baixa o arquivo e confere a marca. O servidor pode ainda entregar a cópia antiga logo depois de publicar:
 * aí a versão nova é recusada inteira e tentada de novo na próxima procura, sem misturar arquivos.
 */
async function baixar(arquivo, marca) {
  const r = await fetch(arquivo);
  if (r.ok && await marcaDe(r) === marca) return r;
  const outra = await fetch(`${arquivo}?v=${marca}`, { cache: 'reload' });
  if (!outra.ok || await marcaDe(outra) !== marca) throw new Error(`${arquivo}: o servidor ainda não tem a versão nova`);
  return outra;
}

/** As versões guardadas no aparelho (a que está em uso e, às vezes, uma que esperava): cache e marcas. */
async function versoesGuardadas() {
  const versoes = [];
  for (const nome of await caches.keys()) {
    const cache = await caches.open(nome);
    const lista = await cache.match(LISTA);
    if (lista) versoes.push({ cache, marcas: await lista.json() });
  }
  return versoes;
}

/** Acha o arquivo com a mesma marca entre as versões guardadas. */
async function reaproveitar(versoes, arquivo, marca) {
  for (const v of versoes) {
    const igual = v.marcas[arquivo] === marca && await v.cache.match(arquivo);
    if (igual) return igual;
  }
  return null;
}

async function instalar() {
  const antes = await versoesGuardadas();
  const novo = await caches.open(VERSAO);
  await Promise.all(Object.entries(TODOS).map(async ([arquivo, marca]) => {
    const igual = await reaproveitar(antes, arquivo, marca);
    if (igual) await novo.put(arquivo, igual);
    else if (arquivo in ARQUIVOS) await novo.put(arquivo, await baixar(arquivo, marca));
  }));
  await novo.put(LISTA, new Response(JSON.stringify(TODOS)));
  // Com uma versão em uso, espera a pessoa aceitar: a página aberta nunca mistura arquivos de duas versões.
  if (!antes.length) await self.skipWaiting();
}

self.addEventListener('install', (e) => e.waitUntil(instalar()));
self.addEventListener('message', (e) => { if (e.data === 'ativar') self.skipWaiting(); });

const chaveDaPagina = (id) => `./pagina-aberta/${id}`;
const anotar = async (id, versao) => (await caches.open(PAGINAS)).put(chaveDaPagina(id), new Response(versao));
async function versaoDa(id) {
  const r = id && await (await caches.open(PAGINAS)).match(chaveDaPagina(id));
  return r ? r.text() : null;
}

/** Guarda as versões que ainda têm página aberta e apaga o resto. */
async function arrumar() {
  const nomes = await caches.keys();
  const anterior = nomes.filter((k) => k.startsWith('ficha-') && k !== VERSAO).pop();
  const abertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const emUso = new Map();
  // Página sem anotação abriu antes desta versão assumir: é da que estava em uso.
  for (const { id } of abertas) emUso.set(id, await versaoDa(id) ?? anterior ?? VERSAO);
  await caches.delete(PAGINAS);
  for (const [id, versao] of emUso) await anotar(id, versao);
  const ficam = new Set([VERSAO, PAGINAS, ...emUso.values()]);
  await Promise.all(nomes.filter((k) => !ficam.has(k)).map((k) => caches.delete(k)));
}

self.addEventListener('activate', (e) => e.waitUntil(arrumar().then(() => self.clients.claim())));

/** O arquivo guardado que responde ao pedido, ou null se ele não é do app. */
function arquivoDoPedido(url) {
  const raiz = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(raiz)) return null;
  const caminho = `./${url.pathname.slice(raiz.length)}`;
  if (caminho === './') return './index.html';
  return caminho in TODOS ? caminho : null;
}

async function responder(req, arquivo, pagina) {
  const dela = await versaoDa(pagina);
  const nome = dela && (await caches.keys()).includes(dela) ? dela : VERSAO;
  const cache = await caches.open(nome);
  if (NO_COMPUTADOR) return fetch(req, { cache: 'no-cache' }).catch(() => cache.match(arquivo));
  const guardado = await cache.match(arquivo);
  if (guardado) return guardado;
  const resp = await fetch(req);
  if (resp.ok && nome === VERSAO) cache.put(arquivo, resp.clone());
  return resp;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const arquivo = arquivoDoPedido(url);
  // Abrir ou recarregar: a página nova é desta versão.
  if (req.mode === 'navigate' && e.resultingClientId) e.waitUntil(anotar(e.resultingClientId, VERSAO));
  if (arquivo) e.respondWith(responder(req, arquivo, req.mode === 'navigate' ? null : e.clientId));
  else if (req.mode === 'navigate') e.respondWith(fetch(req).catch(() => caches.match('./index.html')));
});
