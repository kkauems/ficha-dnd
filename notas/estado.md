# Estado do projeto

Atualizado em 16/12/2026 (versão do app: ficha-v79).

## O que funciona
- Ficha completa de D&D 5e para celular (PWA offline): atributos, perícias, resistências, PV/CA/iniciativa, ataques, magias, itens, características, história e foto. Lista detalhada no README.
- Rolagem de dados (vantagem, desvantagem, crítico, histórico, bandeja livre, dados animados).
- Multiclasse, subclasses, escolhas de classe e raça, assistente para subir de nível.
- Efeitos ativos de magias, itens mágicos com sintonização, bônus recebidos de outro jogador.
- Vários personagens, salvamento automático, backup JSON, compartilhar por link/QR, PDF no estilo da ficha oficial.
- Modo mesa, modo mestre, diário de campanha, companheiros, busca, guia rápido, temas.
- Verificação de 16/12/2026: o app abre e navega por todas as abas sem erros no console.

## Etapas concluídas
- Etapa 1 (16/12/2026): css/estilo.css dividido em 11 arquivos em css/ (todos abaixo de 300 linhas). Estilos calculados idênticos antes e depois em 38 vistas (ficha e mestre, claro e escuro), sem erros no console.
- Etapa 2 (16/12/2026): dados do jogo de js/dados/*.js movidos para data/*.json (10 arquivos, um registro por linha); a descrição em inglês foi para ferramentas/referencia/. Carregamento em js/dados/carregar.js; opcoes.js e subclasses.js ficaram só com as funções. Geradores em ferramentas/ escrevem JSON (ferramentas/json_linhas.py). Dados idênticos aos antigos (comparação em node, funções avaliadas nos níveis 0 a 20), 38 vistas iguais, sem erros no console, e o app abre e carrega descrições e monstros offline pelo service worker.
- Etapa 3 (16/12/2026): testes automáticos em testes/*.test.js (node --test, sem dependências), 46 testes passando: modificador, proficiência, nível de conjurador (classe única e multiclasse), tabela de espaços, pacto, círculo máximo, recursos de classe, Fonte de Magia, consistência de ids, efeitos de magia (CA, deslocamento, duração), normalizar() (migração v1, limites, limpeza) e escolhas/subclasses de js/dados/. Nenhum arquivo do app mudou.
- Etapa 4 (16/12/2026): começou a divisão de js/app.js (5971 → 5699 linhas) em js/nucleo/: estado.js (ficha e aba atuais como ligação viva, trocadas só por definirFicha/definirAba; salvar, salvarAgora e desenhar), acoes.js (registro de ações: registrar('nome', fn); o aoClicar procura no registro antes do switch antigo), calculos.js (AUTO, get, valores personalizados, formatar, rótulos, bônus de itens mágicos, estilos de luta e características), catalogo.js (lista de magias e magias de subclasse) e utilidades.js ($, $$, esc, caminhos). Novos testes em testes/calculos.test.js e testes/acoes.test.js (59 testes passando). Mesmos valores calculados que o main numa ficha multiclasse com itens e estilos, 38 vistas iguais, sem erros no console.
- Etapa 5 (16/12/2026): abas Ficha, Perícias e Características saíram de js/app.js (5699 → 5298 linhas) para js/abas/ficha.js, pericias.js, caracteristicas.js e escolhas.js (escolhas de classe e raça); os campos de formulário e as listas ordenáveis foram para js/nucleo/campos.js. Primeiras ações no registro: bonus-raca, ciclar-pericia e tirar-opcao. 59 testes passando, 38 vistas iguais, sem erros no console; no navegador, raça (nome, deslocamento, bônus), classe (resistências), perícia, escolha de pacto e anotação de característica gravam como antes.
- Etapa 6 (16/12/2026): combate, descansos, efeitos ativos e bônus recebidos saíram de js/app.js (5299 → 4113 linhas). Aba Combate em js/abas/combate.js; em js/combate/: vida.js (dano, cura, PV temporários, cair a 0 PV, testes contra a morte), condicoes.js (concentração, condições e folha de regras, exaustão), efeitos-ativos.js (criar, encerrar e passar o tempo dos efeitos; CA base, alternativa e efetiva; deslocamento), efeitos-rolagem.js (extras, vantagem e bônus de uma vez nas rolagens), bonus-recebido.js, recursos.js (recursos de classe e raça, Fonte de Magia) e descansos.js. O sorteio (dado, rolarExpressao) e a vibração com as preferências da rolagem foram adiantados para js/dados-rolagem/sorteio.js e preferencias.js, porque efeitos e descansos precisam deles; companheiroPorUid foi para nucleo/calculos.js, magiaPorId para nucleo/catalogo.js e pipsEspacos para nucleo/campos.js. 27 botões passaram para o registro de ações (PV, morte, condições, exaustão, concentração, CA alternativa, efeitos, bônus, recursos, Fonte de Magia, descansos, inspiração, item no ataque). Testes novos em testes/combate.test.js (CA, deslocamento, Auxílio, duração, extras e vantagem, cair a 0 PV, sorteio), com testes/apoio/dom-minimo.js para importar módulos que mostram avisos: 68 testes passando. 38 vistas iguais, sem erros no console; no navegador, um roteiro de 53 ações na aba Combate, a Fonte de Magia e a conjuração de Bênção e Escudo da Fé com companheiro deram a mesma ficha, os mesmos avisos e as mesmas janelas que antes.

## O que está quebrado
- Nenhum erro conhecido.
- Cada etapa seguinte move os `case` da sua área do switch do aoClicar para registrar() no módulo novo. Ficaram no app.js, por dependerem de partes ainda não movidas: subir-nivel (etapa 11), rolar, rolar-morte e rl-extra (etapa 8), conjurar, conjurar-com e cj-alvo (etapa 7), adicionar/remover/organizar/mover (genéricos, etapa 10) e a janela de escolher opção (abrir-opcoes, es-opcao, escolherOpcao), que é a mesma janela de armas e criaturas (etapa 7).
- Fúria do bárbaro no nível 20 mostra 6 usos; no Livro do Jogador 2014 é ilimitada (comportamento mantido, só registrado).

## Pendências (uma por conversa)
- Dividir js/app.js: magias (seletor, descrição, conjurar) e ataques prontos (etapa 7).
- Dividir js/app.js: rolagem de dados, bandeja e animação (etapa 8).
- Dividir js/app.js: PDF (etapa 9).
- Dividir js/app.js: organizar página, cartões recolhíveis e janelas (etapa 10).
- Dividir js/app.js: busca, modo mesa, subir de nível, diário, companheiros, personagens, compartilhar e início (etapa 11).
- Dividir js/mestre.js por área (etapa 12).
- Mover tabelas de js/regras.js (classes, raças, espaços, condições) para data/ (etapa 13).
