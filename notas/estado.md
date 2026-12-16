# Estado do projeto

Atualizado em 16/12/2026 (versão do app: ficha-v74).

## O que funciona
- Ficha completa de D&D 5e para celular (PWA offline): atributos, perícias, resistências, PV/CA/iniciativa, ataques, magias, itens, características, história e foto. Lista detalhada no README.
- Rolagem de dados (vantagem, desvantagem, crítico, histórico, bandeja livre, dados animados).
- Multiclasse, subclasses, escolhas de classe e raça, assistente para subir de nível.
- Efeitos ativos de magias, itens mágicos com sintonização, bônus recebidos de outro jogador.
- Vários personagens, salvamento automático, backup JSON, compartilhar por link/QR, PDF no estilo da ficha oficial.
- Modo mesa, modo mestre, diário de campanha, companheiros, busca, guia rápido, temas.
- Verificação de 16/12/2026: o app abre e navega por todas as abas sem erros no console.

## O que está quebrado
- Nenhum erro conhecido. Não há testes automatizados, então regressões só aparecem usando o app.

## Pendências (uma por conversa)
- Dividir css/estilo.css em arquivos por área (ver notas/proposta-divisao.md, etapa 1).
- Mover dados do jogo de js/dados/*.js para data/*.json, uma entrada por linha (etapa 2).
- Criar testes automáticos das regras (node --test, sem dependências) para cálculos e regras.js (etapa 3).
- Dividir js/app.js: estado compartilhado, cálculos e registro de ações (etapa 4).
- Dividir js/app.js: abas Ficha, Perícias e Características (etapa 5).
- Dividir js/app.js: combate, descansos, efeitos ativos e bônus recebidos (etapa 6).
- Dividir js/app.js: magias (seletor, descrição, conjurar) e ataques prontos (etapa 7).
- Dividir js/app.js: rolagem de dados, bandeja e animação (etapa 8).
- Dividir js/app.js: PDF (etapa 9).
- Dividir js/app.js: organizar página, cartões recolhíveis e janelas (etapa 10).
- Dividir js/app.js: busca, modo mesa, subir de nível, diário, companheiros, personagens, compartilhar e início (etapa 11).
- Dividir js/mestre.js por área (etapa 12).
- Mover tabelas de js/regras.js (classes, raças, espaços, condições) para data/ (etapa 13).
