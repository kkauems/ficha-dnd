## Economia de contexto (obrigatório)

- Uma funcionalidade por conversa (ex.: atributos e modificadores, perícias, inventário, magias, rolagem de dados, salvar/carregar). Ao terminar, atualize notas/estado.md e sugira conversa nova.
- Código dividido em arquivos pequenos por responsabilidade (componentes, lógica de regras, estilos, dados). Nenhum arquivo de código acima de ~300 linhas.
- Edições pontuais no trecho necessário; nunca reescreva um arquivo inteiro sem pedido explícito.
- Dados do jogo (classes, raças, magias, itens, tabelas) ficam em arquivos JSON em data/. Nunca leia esses arquivos inteiros: use grep ou leia só a entrada necessária.
- Verificação por testes e console (erros, valores calculados), não por capturas de tela. Captura só quando o problema for visual, reduzida e uma por vez.
- Não releia arquivos que já estão no contexto. Saídas de build/test: só as últimas linhas ou os erros (tail/grep).
- Modelo: Sonnet para interface, estilos, dados e correções simples. Opus só para decisões de arquitetura ou lógica de regras complicada.

## Mapa do projeto
- App web estático (PWA), HTML + CSS + JS puro com ES modules. Sem build, sem npm, sem dependências.
- `index.html`: casca da página; carrega `js/tema.js` e `js/app.js` (módulo de entrada).
- `js/app.js` (~740 linhas, dividir o resto): entrada; render, navegação entre abas, topo, editor de valores, abas Itens, História, Ajustes e Ajuda, aoEditar e os cliques que ainda não estão no registro (tema, foto, sintonizar, instalar). Seções marcadas com `// ---------- nome ----------` (use `grep -n '^// ----------' js/app.js`).
- `js/nucleo/`: estado.js (`ficha`, `abaAtual`, `definirFicha`, `salvar`, `desenhar`, `irPara`, `quandoTrocarFicha`), acoes.js (`registrar('acao', fn)` para botões `data-acao`), calculos.js (`get(tipo, arg)`, AUTO, bônus), catalogo.js (MAGIAS), utilidades.js, campos.js (`campo`, `selecao`, `texto`, `marcador`, `ordenavel`), janela-escolha.js (janela de escolher da lista: `registrarLista(tipo, fn)`). Módulos novos importam daqui, nunca do app.js.
- `js/abas/`: uma aba por arquivo (ficha, pericias, caracteristicas, escolhas, combate, magias, mesa, diario, companheiros); cada uma exporta `abaX()` e registra suas ações.
- `js/combate/`: vida (PV, morte), condicoes (concentração, condições, exaustão), efeitos-ativos (efeitos, CA, deslocamento), efeitos-rolagem, bonus-recebido, recursos (e Fonte de Magia), descansos. `js/pdf/`: html (páginas), paginas (caber no A4, continuação), gerar (jsPDF, ação imprimir). `js/magias/`: lista, etiquetas, seletor, descricao, conjurar, ataques-prontos. `js/ui/`: ordem (grupos, sub-abas, ordem salva), cartoes (recolhíveis), organizar (janela Organizar esta página), listas (adicionar, remover, organizar, mover; `registrarNovoItem`), folhas (janelas animadas), atualizacao (service worker), eventos (teclado, colar, topo, botões flutuantes), nota-rapida. `js/busca/`: indice (o que procurar, pontuação), janela. `js/personagens/`: lista (vários personagens, trocar, importar), backup (exportar, lembrete), link (compartilhar por link/QR, receber), subir-nivel. `js/dados-rolagem/`: sorteio (`dado`, `rolarExpressao`), preferencias (`vibrar`), rolagem (janela: `abrirRolagem`, `rolarTeste`, morte), animacao, bandeja (`abrirDados`).
- `js/regras.js`: regras e tabelas (atributos, perícias, classes, raças, espaços de magia, condições).
- `js/mestre.js`: modo mestre. `js/armazenamento.js`: salvar/carregar (localStorage), backup JSON, vários personagens.
- Outros módulos em `js/`: efeitos (magias ativas), compartilhar (link/QR), guia, interface (toasts/confirmação), recorte (foto), icones, tema.
- `data/*.json`: dados do jogo, um registro por linha (magias, caracteristicas, livro, armas, ataques-magia, criaturas, monstros, descricoes-pt, subclasses, opcoes). Ex.: `grep '"id":"fireball"' data/magias.json`. `js/dados/carregar.js` carrega os do início (await no módulo) e `carregarDados(nome)` os grandes sob demanda; `js/dados/opcoes.js` e `subclasses.js` montam as funções sobre o JSON. Ao criar um JSON novo, inclua-o no `sw.js`.
- `js/lib`, `js/vendor`: bibliotecas de terceiros (qrcode, jsPDF, html2canvas). Nunca abrir.
- `css/*.css`: estilos em 11 arquivos carregados pelo index.html nesta ordem (a ordem importa): base (variáveis, temas, fontes), layout, ficha, componentes, abas, pdf, rolagem-mesa, recursos, topo-janelas, acrescimos, mestre.
- `ferramentas/*.py`: geradores dos dados a partir do SRD (ver README).
- `sw.js`: service worker offline. Ao mudar qualquer arquivo do app, aumente `VERSAO` em `sw.js`.
- Rodar: `python3 -m http.server 8000` e abrir http://localhost:8000.
- Testar: `node --test 'testes/*.test.js'` (Node 22, sem dependências) testa regras.js, efeitos.js, js/nucleo/ (cálculos, ações), js/combate/, js/magias/, js/dados-rolagem/, js/ui/ordem.js e js/busca/indice.js (CA, efeitos, queda, dano em círculo; importe `testes/apoio/dom-minimo.js` antes), normalizar() de armazenamento.js e as funções de js/dados/. Ao mudar uma regra, rode e acrescente o caso. `node ferramentas/verificar.js saida.json` (com o servidor rodando) passa por todas as abas e lista erros do console e uma assinatura de estilos por aba; rode antes e depois e compare com diff.
- Estado e pendências: `notas/estado.md`.
