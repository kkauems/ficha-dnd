// Service worker: guarda os arquivos do app no aparelho. O app abre sempre pelo que está guardado,
// sem esperar a internet, e a versão nova é baixada em segundo plano (js/ui/atualizacao.js avisa).
// Uma página aberta continua recebendo os arquivos da versão com que abriu, mesmo depois de a nova
// assumir (aceita em outra aba): o que ela só carrega mais tarde, com import(), precisa combinar com o resto.
// As duas listas são geradas: depois de mudar qualquer arquivo do app, rode node ferramentas/versao.js.
// Cada arquivo leva a marca do seu conteúdo: numa versão nova, só o que mudou é baixado.
const ARQUIVOS = {
  './css/abas.css': '8c9480ed9e',
  './css/acessibilidade.css': '9224e69577',
  './css/acrescimos.css': 'f5a456a30f',
  './css/base.css': '7345a5d3a9',
  './css/componentes.css': 'dd08eb3876',
  './css/computador.css': '448f31cef5',
  './css/criatura.css': '67c0dca9da',
  './css/ficha-computador.css': '42883a1a16',
  './css/ficha.css': 'cc27c4d119',
  './css/layout.css': 'd5d3cdfd61',
  './css/mapa.css': '38b401ded2',
  './css/mestre-computador.css': 'd6c2807497',
  './css/mestre.css': 'b91c465f81',
  './css/moderno.css': 'f2c8048953',
  './css/pdf.css': '9e1faa93e1',
  './css/pecas.css': '042a79b378',
  './css/proprio.css': 'dbaff568ca',
  './css/recursos.css': 'fe62fd9549',
  './css/rolagem-mesa.css': '51a42f5d0d',
  './css/sessao.css': '3111bf2f46',
  './css/topo-janelas.css': 'e7d5159463',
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
  './data/idioma/en-interface.json': '504e46253b',
  './data/idioma/en-jogo.json': 'd9a6d131ea',
  './data/idioma/en-padroes.json': 'ace11011fb',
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
  './data/novidades.json': 'c7f5cf768f',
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
  './fontes/alegreya-sans-400.woff2': 'dd6f01d1c8',
  './fontes/alegreya-sans-500.woff2': '8cba2f4fd2',
  './fontes/alegreya-sans-700.woff2': 'de2e9e8849',
  './fontes/alegreya-sans-800.woff2': '19460b416f',
  './fontes/alegreya.woff2': '47606c606e',
  './icons/apple-touch-icon.png': '32f0167df6',
  './icons/icon-192.png': '1738d55c76',
  './icons/icon-512.png': 'd918cd47f8',
  './icons/icone.svg': 'cad3870c37',
  './index.html': '5227f8ed73',
  './js/abas/acessibilidade.js': 'a6b490402b',
  './js/abas/ajuda.js': 'f676952a3d',
  './js/abas/ajudante.js': '7fbb502cec',
  './js/abas/ajustes.js': '8fe3be5b69',
  './js/abas/caracteristicas.js': 'ce98d9e675',
  './js/abas/combate.js': '33e9835695',
  './js/abas/companheiros.js': '27d4d5fd8e',
  './js/abas/descricao-item.js': 'f57efd8e99',
  './js/abas/diario-links.js': '41f6eacc36',
  './js/abas/diario.js': '369dcb9b31',
  './js/abas/equipamento-livro.js': '4d20a2570e',
  './js/abas/escolhas.js': '1fd8df1533',
  './js/abas/ferramentas.js': '9e4a15bfd0',
  './js/abas/ficha.js': '8925ef6e7e',
  './js/abas/habilidades-lista.js': '602e183b0b',
  './js/abas/habilidades-usos.js': 'c21a4ce76b',
  './js/abas/historia.js': '884362d686',
  './js/abas/itens-magicos.js': '1f264bbd12',
  './js/abas/itens.js': '745179a198',
  './js/abas/lados.js': '7950751f7d',
  './js/abas/magias.js': '6923499061',
  './js/abas/mesa-favoritos.js': '82459e3f2b',
  './js/abas/mesa-mais.js': '88866a3b05',
  './js/abas/mesa-sessao.js': '4ec389691e',
  './js/abas/mesa.js': 'a59db2fea2',
  './js/abas/origens.js': '5e0a0720a5',
  './js/abas/pericias.js': 'ca21c0d83b',
  './js/abas/personalidade.js': 'ee502c5f1e',
  './js/abas/raca.js': '327e6558b1',
  './js/abas/sessao-atacar.js': 'bd44d52b73',
  './js/abas/sessao-campanhas.js': 'a8b8e78fe5',
  './js/abas/sessao-magia.js': 'c977b5279e',
  './js/abas/sessao-mapa.js': '1941f801c9',
  './js/abas/sessao-opcoes.js': 'c1bb3b8633',
  './js/abas/sessao-pedidos.js': '5e54fe66a0',
  './js/abas/sessao-pistas.js': '45f16ec0c5',
  './js/abas/sessao-recado.js': '7552d3141f',
  './js/abas/sessao-turno.js': '8717bcafdb',
  './js/abas/sessao.js': 'd6324036de',
  './js/abas/talentos.js': '466ee25954',
  './js/abas/tempo-livre.js': '7cde1cacda',
  './js/ajuda/ficha-en.js': '666024f098',
  './js/ajuda/ficha-pt.js': '17a32222eb',
  './js/ajuda/mestre-en.js': 'f75be18546',
  './js/ajuda/mestre-pt.js': '7d3cee02ce',
  './js/ajuda/secoes.js': '523275910f',
  './js/antecipar.js': 'c0055c0b87',
  './js/app.js': 'b67500aded',
  './js/armazenamento.js': '353c040612',
  './js/busca/indice.js': 'dce3c362de',
  './js/busca/janela.js': '3c0c8cdd2e',
  './js/combate/bonus-recebido.js': 'aad3d49c8a',
  './js/combate/condicoes.js': '52f001d1d6',
  './js/combate/descanso-volta.js': 'df765513fb',
  './js/combate/descansos.js': 'd211c663b8',
  './js/combate/efeitos-ativos.js': '79697239c7',
  './js/combate/efeitos-rolagem.js': 'f0734db884',
  './js/combate/forma-selvagem.js': '57d34e137d',
  './js/combate/recursos.js': 'e6a433b714',
  './js/combate/vida.js': '7d35db69f1',
  './js/compartilhar.js': '021ca89845',
  './js/dados-rolagem/animacao.js': '34ea0b0771',
  './js/dados-rolagem/bandeja.js': '51b2fa22da',
  './js/dados-rolagem/estilo.js': 'b7a627700a',
  './js/dados-rolagem/manual.js': '681df75d69',
  './js/dados-rolagem/mesa.js': '15d9608972',
  './js/dados-rolagem/preferencias.js': 'ffe6700232',
  './js/dados-rolagem/rolagem.js': 'f9801fce15',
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
  './js/icones.js': '491555f7ba',
  './js/idioma/cartao.js': 'd151a76b1b',
  './js/idioma/iniciar.js': '2bd42bd9c1',
  './js/idioma/original.js': 'f8e74929aa',
  './js/idioma/preferencia.js': 'b1f5a56363',
  './js/idioma/tradutor.js': '1587ae8a34',
  './js/idioma/traduzir.js': '6210fe3822',
  './js/importar/extrair-campos.js': 'b4d29444a3',
  './js/importar/extrair-texto.js': 'a96b58eff5',
  './js/importar/geometria.js': 'a79a619214',
  './js/importar/monstro-linhas.js': '8fb01c2753',
  './js/importar/monstro.js': 'a30a205378',
  './js/importar/montar.js': '90a87f520b',
  './js/importar/pdf.js': 'f73125fa4a',
  './js/importar/rotulos.js': '5cf7da4dde',
  './js/interface.js': '8a2a2cd727',
  './js/lib/qrcode.js': 'fbfdcc429d',
  './js/magias/ataques-prontos.js': '3bd80ca146',
  './js/magias/conjurar.js': '06f2f94818',
  './js/magias/cura.js': 'b809ea52c1',
  './js/magias/descricao.js': '09cc6ea4dc',
  './js/magias/etiquetas.js': '7f3ba2b219',
  './js/magias/lista.js': 'dab9539662',
  './js/magias/seletor.js': '3b494381a8',
  './js/mapa/desenho.js': '0fa0da27cb',
  './js/mapa/desenhos.js': 'dc37bf2307',
  './js/mapa/imagem.js': 'ab3a2fb0e1',
  './js/mapa/rascunho.js': 'd6b28b7825',
  './js/mapa/regras.js': '626e0a2c97',
  './js/mestre.js': '7b5b9c221a',
  './js/mestre/agora.js': '4cd340a8d1',
  './js/mestre/anotar-rolagem.js': 'cc1d815b14',
  './js/mestre/ao-vivo-acoes.js': '64e5b7bee9',
  './js/mestre/ao-vivo-mapa.js': 'dfc85174da',
  './js/mestre/ao-vivo-pedidos.js': '1c97b4e1c4',
  './js/mestre/ao-vivo-recados.js': '64f20a2f67',
  './js/mestre/ao-vivo-rolagens.js': '2aa7dd186a',
  './js/mestre/ao-vivo.js': '3d85bc7ea3',
  './js/mestre/area.js': '4b65531df2',
  './js/mestre/atacar.js': 'a4c0e81c37',
  './js/mestre/atalhos.js': 'b5148969b4',
  './js/mestre/busca.js': '9815aca6ac',
  './js/mestre/campanha.js': '66e634c9cd',
  './js/mestre/cartao-convite.js': '15320e237f',
  './js/mestre/cartao-sessao.js': 'b4fbb89046',
  './js/mestre/cenas-regras.js': 'fa0ba09588',
  './js/mestre/cenas.js': 'aa6801b380',
  './js/mestre/combate.js': '4efd887a7f',
  './js/mestre/conta.js': '877d99d60e',
  './js/mestre/convite.js': '97600cb99c',
  './js/mestre/dados.js': 'f80240a17f',
  './js/mestre/desenho.js': '2e559687f4',
  './js/mestre/desfazer.js': '88748ab5a3',
  './js/mestre/diario.js': 'f5a44d4af7',
  './js/mestre/dividido.js': '041a97a687',
  './js/mestre/editar-combatente.js': '0cd294ed73',
  './js/mestre/encontros.js': '3773a3c416',
  './js/mestre/entradas.js': 'eadc0c9c84',
  './js/mestre/entregas-folha.js': '76acf17797',
  './js/mestre/estado.js': 'ebd8c3711e',
  './js/mestre/eventos.js': '8e5c1b2500',
  './js/mestre/feito.js': '73519dfcc8',
  './js/mestre/ficha-criatura.js': '4c4c536341',
  './js/mestre/ficha-enviada.js': 'b031d1ba67',
  './js/mestre/ficha-jogador.js': '65c5e8e8f1',
  './js/mestre/folha.js': 'c34f29ead1',
  './js/mestre/grupo.js': '2e8f5450d2',
  './js/mestre/imagens.js': '9a1776cc1a',
  './js/mestre/ligacoes.js': 'f15e552833',
  './js/mestre/lista-monstros.js': 'b31d834a91',
  './js/mestre/mapa-desenho.js': 'c8395ae569',
  './js/mestre/mapa-envio.js': 'd105e78ff6',
  './js/mestre/mapa-gestos.js': '2d0b18a074',
  './js/mestre/mapa-janela.js': '277334e32b',
  './js/mestre/mapa.js': '951646c197',
  './js/mestre/mesa.js': '4ce04a6622',
  './js/mestre/monstro-enviado.js': 'e29c8edb8c',
  './js/mestre/movimentos.js': '446ab281d3',
  './js/mestre/mundo.js': 'dba96438d7',
  './js/mestre/ordem.js': '0ce947ab1b',
  './js/mestre/painel.js': 'cc53ae9ab9',
  './js/mestre/pedidos-folha.js': 'a99adcc19e',
  './js/mestre/preparo.js': '7433c81765',
  './js/mestre/referencia-astral.js': '321408aec9',
  './js/mestre/referencia-richten.js': 'be6cf22dce',
  './js/mestre/referencia-tasha.js': '05a065bd6d',
  './js/mestre/referencia.js': 'a65f703c0c',
  './js/mestre/registro-texto.js': 'e65a97fe98',
  './js/mestre/registro.js': '83e0470de9',
  './js/mestre/retrato.js': '520763e088',
  './js/mestre/roteiro.js': '6b7ae01d4a',
  './js/mestre/usos.js': '64f05a3633',
  './js/nucleo/acoes.js': '5942e43c53',
  './js/nucleo/ajudantes.js': '8427106ec1',
  './js/nucleo/calculos.js': '55f91da45f',
  './js/nucleo/campos.js': 'e8d5d74657',
  './js/nucleo/catalogo.js': 'd0de8a9fb4',
  './js/nucleo/cor.js': '091e94b888',
  './js/nucleo/criaturas.js': '35a988b85e',
  './js/nucleo/erros.js': '937298e0df',
  './js/nucleo/estado.js': '63e2372158',
  './js/nucleo/favoritos.js': '0d8da5109a',
  './js/nucleo/ferramentas.js': 'ecaf8aee34',
  './js/nucleo/fontes.js': 'b42bfc1026',
  './js/nucleo/forma.js': 'ca1001bbe4',
  './js/nucleo/habilidades.js': 'cf11f65b4c',
  './js/nucleo/ids.js': '86d9326d4d',
  './js/nucleo/janela-escolha.js': '2310105253',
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
  './js/nuvem/conta.js': '4ba5dbc427',
  './js/nuvem/firebase.js': '77d1313133',
  './js/nuvem/identidade.js': '00135503b3',
  './js/nuvem/organizacao-regras.js': '2a735e127b',
  './js/nuvem/organizacao.js': '10c29cde8d',
  './js/nuvem/preferencias-regras.js': '222f8f1c0c',
  './js/nuvem/preferencias.js': '5b227f448c',
  './js/nuvem/salas.js': '0df142e2a4',
  './js/nuvem/sincronia.js': '7890221ea3',
  './js/nuvem/tempo-real.js': 'c72f51c758',
  './js/nuvem/ui.js': '95211369ad',
  './js/pdf/campos.js': '001cc9d35d',
  './js/pdf/dados-embutidos.js': 'a6e1531b7c',
  './js/pdf/extras.js': '245a34d250',
  './js/pdf/fontes-pdf.js': 'f2eb0f8888',
  './js/pdf/gerar.js': '591147448d',
  './js/pdf/html.js': '0da5c1c5e6',
  './js/pdf/paginas.js': 'eea6308b03',
  './js/pdf/preferencia.js': '4e0244b179',
  './js/pdf/preparar.js': 'efd10b4de4',
  './js/pdf/vetor.js': 'c6a2fd920d',
  './js/personagens/backup-tudo.js': '239a7e13fa',
  './js/personagens/backup.js': '01194d8235',
  './js/personagens/ficha-monstro.js': 'd2e9133869',
  './js/personagens/guia-criacao.js': 'd140b57850',
  './js/personagens/guia-extras.js': 'b0471e32d9',
  './js/personagens/link-auto.js': '8eaec99f70',
  './js/personagens/link-nuvem.js': '710b14bee7',
  './js/personagens/link.js': 'b3f57c5d67',
  './js/personagens/lista.js': '14258a6f0a',
  './js/personagens/subir-nivel-passos.js': '646d316bd9',
  './js/personagens/subir-nivel.js': '1c3d699075',
  './js/proprio/acervo.js': 'dfece77da2',
  './js/proprio/campos.js': '27d4715fe4',
  './js/proprio/catalogo.js': '0876db6813',
  './js/proprio/detalhes.js': 'cb06212746',
  './js/proprio/editor.js': '10bb183cf1',
  './js/proprio/formato.js': 'da6524ca1a',
  './js/proprio/formularios.js': '2272ad1dc4',
  './js/proprio/janela.js': '288f811906',
  './js/proprio/marcas.js': 'db8407be79',
  './js/proprio/pacote.js': 'dc665c84d7',
  './js/proprio/trocas.js': '7c9da5fe94',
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
  './js/tema.js': 'e052644eff',
  './js/toques-cedo.js': '5580b331d3',
  './js/ui/ajuda-pagina.js': '88fdb4975e',
  './js/ui/anunciar.js': '5fdde9cf67',
  './js/ui/atualizacao.js': '19d215c9cc',
  './js/ui/cartoes.js': 'd4149639e3',
  './js/ui/colunas.js': '62c32e54b8',
  './js/ui/computador.js': 'ccb2ba79b7',
  './js/ui/edicao.js': '61a9e306ea',
  './js/ui/editor-valor.js': '2c6b8f3d33',
  './js/ui/erros.js': 'fa02fcd6bb',
  './js/ui/eventos.js': '1be65f1df7',
  './js/ui/foco.js': 'c2693a454c',
  './js/ui/folhas.js': '6811ddfb6d',
  './js/ui/gestos-abas-contas.js': '83918fd24c',
  './js/ui/gestos-abas.js': 'c8b828c5e7',
  './js/ui/gestos.js': '000d9defc8',
  './js/ui/lateral.js': '926c23c2ac',
  './js/ui/listas.js': '902c1a6f28',
  './js/ui/navegacao.js': 'a0b34009a5',
  './js/ui/nota-rapida.js': 'be9e0c9d3c',
  './js/ui/novidades.js': 'ad9c55b717',
  './js/ui/ordem.js': 'df722cd97b',
  './js/ui/organizacao.js': '10890e1545',
  './js/ui/organizar.js': '329858f107',
  './js/ui/outras-abas.js': 'f20eb5820b',
  './js/ui/tela.js': '7393d2cc12',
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
  './data/idioma/en-mestre.json': '8547d4181f',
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
