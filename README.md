# Ficha de D&D 5e

Ficha de personagem de D&D 5ª edição feita para celular, com uma tela própria para computador. É um app web instalável (PWA): funciona offline e guarda a ficha no próprio aparelho.

## O que tem

- Atributos com modificador automático e bônus de proficiência pelo nível
- Testes de resistência e as 18 perícias, com proficiência e especialidade
- PV com botões de dano e cura (o dano gasta primeiro os PV temporários), CA, iniciativa, deslocamento, dados de vida e inspiração
- Ataques com acerto e dano calculados
- Rolar dados com um toque: perícias, testes de atributo, resistências, iniciativa, ataque e dano (com vantagem, desvantagem e crítico) e teste contra a morte, com histórico; exaustão e condições já sugerem desvantagem
- Ataques prontos: armas do SRD, magias de dano (truques sobem de dano nos níveis 5, 11 e 17, Rajada Mística em raios com Rajada Agonizante) e Arma de Sopro do draconato
- Familiares e companheiros (Ações → Companheiros): 47 criaturas do SRD (Encontrar Familiar, Pacto da Corrente, Encontrar Montaria e bestas) com CA, PV, atributos e ataques para rolar, ou um companheiro personalizado; traços traduzidos em `ferramentas/criaturas_pt.txt`, gerados por `python3 ferramentas/gerar_criaturas.py /tmp/srd/5e-SRD-Monsters.json ferramentas/criaturas_pt.txt data/criaturas.json`
- Conjurar e efeitos ativos (Ações → Magias, botão ✦): escolhe o espaço e o alvo (você, companheiro ou outra criatura); magias como Velocidade, Escudo, Bênção e Bruxaria aplicam CA, deslocamento, dados extras e vantagem enquanto duram (catálogo em `js/efeitos.js`), e acabam por tempo, rodada ou fim da concentração
- Itens mágicos (Aventura → Itens): marque o item como mágico, com ou sem sintonização (até 3), e os bônus de CA, deslocamento, ataque, dano e resistências somam sozinhos; CA alternativa (Combate) troca entre "base" e "com escudo"; receber bônus de outro jogador (Mesa → Efeitos ativos)
- PDF: texto que não cabe numa caixa vai inteiro para uma página de continuação (a caixa mostra "Texto completo na pág. X"), texto justificado, páginas numeradas e páginas opcionais com a descrição de cada magia
- Livros opcionais (Xanathar e Tasha), conteúdo próprio e interface também em inglês
- "Exportar tudo" (Ajustes): fichas, campanhas (sem as imagens dos mapas) e conteúdo próprio num arquivo só
- Estilos de luta automáticos: Duelismo (+2 de dano), Arquearia (+2 no acerto), Defesa (+1 na CA com armadura) e Combate com Armas Grandes (rola de novo 1 e 2 no dano)
- Cartões recolhíveis: toque no título de um cartão para esconder ou mostrar o conteúdo (o app lembra)
- Organizar (↑ ↓) a ordem de ataques, itens, recursos, características, companheiros, CAs alternativas, links e magias
- Itens mágicos: o bônus de ataque e dano vale em todos os ataques, em nenhum ou só nos marcados (dá para marcar no item ou no próprio ataque)
- Busca (lupa acima do botão de dados, ou tecla /): procura no personagem aberto, inclusive nos seus textos (diário, NPCs, história, notas), e leva direto ao lugar; magias que você ainda não tem aparecem num grupo à parte
- Compartilhar ficha (Ajustes): um link só (com conta Google, sempre atualizado e só leitura, com opção de salvar cópia; sem conta, a ficha comprimida no próprio link, sem servidor), QR code gerado com [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), o arquivo JSON e o link do app
- Sessão ao vivo: o mestre abre a sessão e passa um código de 4 letras; os jogadores acompanham rodada, vez, condições e PV do grupo no celular, e o mestre vê PV, CA e condições de todos. O mapa do mestre também aparece para eles, sem o que está na névoa. As rolagens de cada um aparecem para a mesa, ou só para o mestre quando a pessoa escolhe. O mestre pede um teste ou manda dano e cura, e cada jogador confirma na própria ficha. Também entrega dinheiro e itens, e mostra cartas, imagens e pistas. Quando chega a vez de um jogador, o celular dele avisa.
- Campanhas na conta Google: quem entra com a conta abre a mesma campanha no computador e no celular, com a imagem do mapa. Sem conta, ela continua só no aparelho.
- Fichas ligadas à campanha: o jogador aceita um convite uma vez, e a ficha dele chega ao mestre sempre que é salva. O mestre lê a ficha inteira e não muda nada nela. Usa o plano gratuito do Firebase e só funciona com internet; o resto do app continua funcionando sem
- Diário de campanha por personagem (Aventura → Diário, com as anotações gerais): sessões, missões abertas e concluídas, NPCs com atitude e busca
- Descrição das magias do SRD em português com um toque, sem sair do app (tradução livre do SRD 5.1, com tabelas e listas)
- Escolhas de classe e raça com pré-requisitos: invocações, Dádiva do Pacto, metamagia, estilos de luta, manobras, inimigo favorito, totens, disciplinas, infusões, ancestralidade dracônica...
- Multiclasse: nível total, dados de vida por classe e espaços de magia pela regra de multiclasse (com magia de pacto do Bruxo separada)
- Magias separadas por classe e por nível (truques, 1º nível...), cada classe com seu atributo, CD e ataque mágico
- Organizar magias: reordenar dentro do nível, ocultar e mostrar, etiquetas coloridas com filtro
- Descrição livre em armas e ataques (armas mágicas, propriedades)
- Moedas, inventário e peso carregado
- Todo número calculado pode ser personalizado: toque nele, digite seu valor e ele vale até você escolher "Usar automático"
- Lista de magias do SRD por classe, até o círculo que o personagem conjura, com link para a descrição (a busca também acha magias de outras listas, com aviso), mais as 42 magias do Livro do Jogador que não estão no SRD (só nome, nível, classes e dados básicos)
- Raças do SRD (deslocamento, bônus e traços) e características de classe por nível
- Aba Características: traços da raça, características da classe e da subclasse até o nível (com anotações suas) e características próprias
- Subclasses do Livro do Jogador (e o patrono Celestial): características por nível e magias de patrono, domínio e juramento
- Aba Ajuda com o tour, o atalho do Guia rápido e a explicação de cada página; links seus no Diário e modelo de link das magias em Ajustes
- Aviso de nova versão quando o app é atualizado
- Confirmação antes de excluir (com Desfazer), avisos de sucesso, alerta e erro, e animações
- Pontos de inspiração
- História do personagem (aparência, personalidade, ideais, vínculos, defeitos, aliados, tesouros) e foto com recorte (arrastar e pinça)
- Vários personagens no mesmo aparelho: trocar, criar, duplicar e excluir (toque no nome no topo)
- Descanso curto (gastar dados de vida) e longo, recuperando PV, espaços de magia e recursos
- Recursos de classe com usos por descanso (pontos de feitiçaria, ki, fúria, canalizar divindade...) e Fonte de Magia
- Testes contra a morte, condições, exaustão, concentração (com lembrete do teste) e PV temporários
- Gerar a ficha em PDF (A4, 3 páginas no estilo da ficha oficial: frente, detalhes e magias) para imprimir ou compartilhar, com jsPDF (MIT, em js/vendor), texto selecionável e campos para preencher no leitor de PDF
- Mesa (em Aventura): PV com barra, CA, iniciativa, CD, ataques com dados, espaços de magia, recursos e magias prontas numa tela só
- Assistente para subir de nível: PV pela média, rolando ou digitado (com CON, Tenacidade Anã e Resiliência Dracônica) e o que a classe ganha no nível (características, espaços, proficiência, escolhas novas)
- Guia rápido de regras para novatos (aba Mais)
- Tema escuro, claro ou igual ao aparelho, com cor de destaque própria para cada ficha e outra para o modo mestre
- Conteúdo próprio (Mais → Ajustes): crie raças, magias, itens e monstros, use nas fichas e no modo mestre e mande para a mesa por arquivo ou link
- Salvamento automático e backup por arquivo JSON

## Rodar no computador

```sh
python3 -m http.server 8000
```

Depois abra http://localhost:8000.

## Publicar de graça no GitHub Pages

1. Deixe o repositório público (Settings → General → Danger Zone → Change visibility).
2. Settings → Pages → Source: "Deploy from a branch", branch `main`, pasta `/ (root)`.
3. Em alguns minutos a ficha fica em `https://<seu-usuario>.github.io/<nome-do-repo>/`.
4. No celular, abra o link e instale: Android (Chrome) menu ⋮ → "Instalar app"; iPhone (Safari) Compartilhar → "Adicionar à Tela de Início".

## Atualizar

Depois de mudar, criar ou apagar qualquer arquivo do app, rode `node ferramentas/versao.js` antes do commit.
Ele atualiza em `sw.js` a marca de cada arquivo, e é por ela que os celulares sabem o que baixar.

O app abre pelo que está guardado no aparelho, sem esperar a internet. A versão nova é baixada em segundo plano,
só com os arquivos que mudaram, e vale depois que a pessoa toca no aviso ou fecha o app. Em `localhost` é o
contrário (rede primeiro), para não atrapalhar quem está desenvolvendo.

## Dados do SRD

As magias (com tempo, alcance, componentes e duração), as características de classe e as raças vêm do SRD 5.1. Os nomes seguem a tradução oficial em português (o nome antigo usado pela ficha continua funcionando na busca). As descrições em `data/descricoes-pt.json` são uma tradução livre feita para esta ficha a partir do texto em inglês do SRD; não são o texto do livro em português. O gerador abaixo recria só o texto em inglês (`ferramentas/referencia/descricoes-en.json`), que fica como referência. Os dados do jogo ficam em `data/*.json`, um registro por linha. Para gerar `data/magias.json` e `data/caracteristicas.json` de novo:

```sh
mkdir -p /tmp/srd && cd /tmp/srd
for f in Spells Levels; do curl -sO https://raw.githubusercontent.com/5e-bits/5e-database/main/src/2014/en/5e-SRD-$f.json; done
python3 ferramentas/gerar_srd.py /tmp/srd data
python3 ferramentas/gerar_magias_extra.py /tmp/srd/5e-SRD-Spells.json data  # dano e descrições das magias
python3 ferramentas/gerar_monstros.py /tmp/srd/5e-SRD-Monsters.json data/monstros.json  # lista curta das criaturas
python3 ferramentas/gerar_fichas.py /tmp/srd/5e-SRD-Monsters.json data/monstros-fichas.json  # fichas completas em português
```

## Créditos

This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode. Dados obtidos via [5e-bits/5e-database](https://github.com/5e-bits/5e-database) (MIT).
