# Proposta de divisão (aprovada em 16/12/2026)

Limite: ~300 linhas por arquivo de código. Hoje passam disso: js/app.js (5971), css/estilo.css (1883), js/mestre.js (1243), js/regras.js (384) e js/armazenamento.js (335, aceitável). js/lib e js/vendor são de terceiros e ficam como estão.

## Ideia central para o app.js
Hoje tudo compartilha variáveis do mesmo arquivo e um único `aoClicar` (633 linhas) trata todos os cliques.
1. `js/estado.js`: a ficha atual, `salvar()` e `desenhar()`, importados por todos.
2. `js/acoes.js`: registro de ações. Cada módulo faz `registrar('recuperar-espacos', fn)`; o `aoClicar` vira uma busca no registro (~20 linhas).
3. Cada seção atual vira um módulo que exporta o desenho da sua parte e registra suas ações.

## Destino proposto
- `js/nucleo/`: estado, acoes, utilidades, calculos (cálculos e AUTO, puro e testável), editor-valor, campos.
- `js/abas/`: ficha, pericias, combate, caracteristicas (2 arquivos), historia, aventura, mais.
- `js/combate/`: morte-condicoes, descansos, efeitos-ativos, bonus-recebido (2 arquivos), mesa.
- `js/magias/`: seletor, descricao, conjurar, ataques-prontos.
- `js/dados-rolagem/`: rolagem, animacao, bandeja.
- `js/pdf/`: html (montagem das páginas, 2 arquivos), gerar.
- `js/ui/`: cartoes, organizar (3 arquivos), folhas, atualizacao.
- `js/recursos/`: busca, subir-nivel, diario, companheiros, personagens, nota-rapida, compartilhar-ui, escolhas, estilos-luta, inicio.
- `js/mestre/`: dados, desenho, combate, grupo, preparo, mundo-diario, campanha, folha, eventos (dividido por área).
- `css/`: base (variáveis e temas), layout (topo, navegação), componentes (campos, botões, avisos, folhas, animações) e um arquivo por área (magias, combate, dados, pdf, mestre...). O index.html carrega os arquivos; o sw.js passa a listar todos.

## Dados em data/
- `data/magias.json`, `caracteristicas.json`, `livro.json`, `armas.json`, `ataques-magia.json`, `criaturas.json`, `monstros.json`, `descricoes-pt.json`, e depois classes, raças, tabela de espaços e condições de regras.js.
- Formato: array com um objeto por linha (ou objeto com uma chave por linha). Assim `grep '"en":"Fireball"' data/magias.json` devolve só uma entrada. Hoje esses arquivos são uma única linha de até 300 KB.
- Carregamento: `fetch` no início do app (os pequenos) e sob demanda (descrições), por um `js/dados.js`. Os geradores em ferramentas/ passam a escrever JSON.
- `opcoes.js` e `subclasses.js` têm funções (ex.: quantas escolhas por nível): os textos vão para JSON e as funções ficam em JS.
- `descricoes.js` (inglês) não é usado pelo app: vai para ferramentas/referencia/.

## Ordem sugerida
Cada etapa é uma conversa, termina com o app abrindo sem erros e o `VERSAO` do sw.js aumentado. As etapas estão em notas/estado.md. Primeiro CSS e dados (baixo risco), depois testes das regras, e só então o app.js, começando pelo estado compartilhado e registro de ações.
