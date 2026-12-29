// Ajuda de cada página da ficha: [nome da página, para que serve, [[o que tem, como usar]]].
// A versão em inglês (ficha-en.js) anda junto, com as mesmas páginas.

export const GERAL = [
  ['Menu', 'Personagem, Ações, Mesa e Mais. Quando a área tem várias páginas, elas aparecem no alto; dá também para deslizar o dedo de lado.'],
  ['Barra do alto', 'O retrato ou o nome troca, cria e arquiva personagens. O coração leva aos pontos de vida; o escudo, à classe de armadura.'],
  ['Botões flutuantes', 'O “?” explica a página, o dado rola qualquer combinação, a lupa procura na ficha e nas regras e o lápis guarda uma nota no Diário. Eles somem ao rolar para baixo e voltam ao rolar para cima.'],
  ['Cartões', 'Toque no título para recolher ou abrir. No fim da página, “Organizar esta página” muda a ordem.'],
  ['Listas', 'Toque numa linha para ver e editar; no computador o detalhe abre ao lado. “+ Adicionar”, no título do cartão, põe um item novo.'],
  ['Números', 'Toque num número calculado para colocar um valor seu; “Usar automático” desfaz. Tudo é salvo sozinho.'],
];

export const PAGINAS = {
  mesa: ['Jogar', 'A tela para usar durante a sessão.', [
    ['Atalhos do alto', 'Ataques, Testes e Descanso levam direto ao cartão.'],
    ['Pontos de vida', 'Digite o número e toque em Dano, Cura ou PV temporários.'],
    ['Favoritos e Ataques', 'Toque no dado para rolar; segure um ataque para rolar com vantagem ou desvantagem. Fixe em Favoritos o que usa sempre.'],
    ['Magias prontas', 'Toque no nome para ler e no brilho para conjurar.'],
    ['Testes e perícias', 'Toque em qualquer um para rolar com o bônus certo.'],
    ['Concentração, condições e efeitos', 'Marque o que está sobre você; as contas se ajustam.'],
    ['Descanso', 'Descanso curto (gasta dados de vida) ou longo (recupera PV, espaços e usos).'],
  ]],
  diario: ['Diário', 'O caderno da campanha.', [
    ['Campanha e anotações', 'Nome da campanha e notas soltas.'],
    ['Links importantes', 'Guarde os links da mesa: regras, mapas, grupo de mensagens.'],
    ['Missões, sessões e NPCs', 'Use “+ Adicionar” para registrar e toque numa linha para abrir.'],
    ['Nota rápida', 'O lápis anota na sessão de hoje sem sair da página em que você está.'],
    ['Tempo livre e treinamento', 'Aparecem com os livros opcionais: marque os dias gastos.'],
  ]],
  itens: ['Itens', 'O que o personagem carrega.', [
    ['Inventário', 'Adicione à mão, da lista de equipamentos ou de itens mágicos. O peso é somado sozinho.'],
    ['Moedas', 'Digite quanto você tem de cada moeda.'],
  ]],
  sessao: ['Sessão', 'Jogo ao vivo com o mestre. É opcional.', [
    ['Entrar com um código', 'Peça ao mestre o código de 4 letras e toque em Entrar.'],
    ['Durante a sessão', 'Acompanhe rodada, vez e mapa; responda aos pedidos do mestre, ataque com alvo e receba itens e pistas.'],
  ]],
  ficha: ['Ficha', 'Quem é o personagem.', [
    ['Identidade e classes', 'Nome, raça, antecedente, classes e nível. “Subir de nível” conduz o passo a passo.'],
    ['Atributos e resistências', 'Digite os valores; modificadores são calculados. O dado rola o teste.'],
  ]],
  pericias: ['Perícias', 'No que o personagem é bom.', [
    ['Perícias', 'Toque na marca para alternar entre nenhuma, proficiente e especialista. O dado rola.'],
    ['Percepção, ferramentas e idiomas', 'Percepção passiva, proficiências e línguas que você fala.'],
  ]],
  caracteristicas: ['Características', 'O que a raça, a classe e os talentos dão.', [
    ['Habilidades', 'Toque num nome para ler; as que têm usos mostram quantos restam.'],
    ['Talentos e opções', 'Escolha da lista ou adicione uma característica sua.'],
  ]],
  historia: ['História', 'A aparência e o passado do personagem.', [
    ['Foto', 'Escolha uma imagem e enquadre; ela aparece no alto da tela.'],
    ['Textos', 'Aparência, personalidade, história, aliados e tesouros.'],
    ['Origem', 'Sorteie acontecimentos da vida antes da aventura (livro opcional).'],
  ]],
  combate: ['Combate', 'Onde se configura o que se usa na Mesa.', [
    ['Ataques', 'Pegue uma arma da lista, uma magia ou sopro, ou crie um ataque seu.'],
    ['Vida, defesa e movimento', 'PV máximo, CA (toque numa alternativa para usá-la) e deslocamento.'],
    ['Recursos', 'Usos de classe e raça, como fúria e ki. Dá para criar recursos seus.'],
  ]],
  magias: ['Magias', 'As magias do personagem.', [
    ['Adicionar', '“+ Adicionar” abre a lista, com filtro por classe e nível, ou uma magia em branco.'],
    ['Preparar e conjurar', 'Ligue “Prep.” nas preparadas e toque em ✦ para conjurar gastando espaços, mostrados como bolinhas. Toque na magia para ler o texto.'],
    ['Etiquetas', 'Crie etiquetas para separar e filtrar.'],
  ]],
  companheiros: ['Companheiros', 'Familiar, montaria, companheiro animal ou invocação.', [
    ['Adicionar', 'Escolha da lista ou crie um personalizado, com CA, PV e ataques para rolar.'],
  ]],
  ajustes: ['Ajustes e backup', 'Guardar a ficha e deixar o app do seu jeito.', [
    ['Conta Google', 'Opcional: abre suas fichas em outros aparelhos.'],
    ['Backup', 'Exporte um arquivo para não perder nada; importe JSON ou PDF.'],
    ['Compartilhar e imprimir', 'Link ou QR code da ficha, e PDF em A4.'],
    ['Conteúdo próprio', 'Crie raças, magias, itens e monstros da sua mesa.'],
    ['Aparência e acessibilidade', 'Tema, cor, idioma, tamanho da letra e dados.'],
    ['Livros', 'Ligue só os livros que a sua mesa usa.'],
    ['Descrição das magias', 'Escolha o site aberto em “Buscar em português”.'],
    ['Instalar', 'Ponha o app na tela inicial para abrir sem internet.'],
  ]],
  guia: ['Guia rápido', 'As regras básicas de D&D, para consultar.', [
    ['No seu turno', 'Ataques, magias e habilidades do seu personagem, por ação, ação bônus e reação.'],
    ['Aprender e Consultar', 'Aprender explica o jogo para quem está começando. Consultar traz as regras para o meio da sessão.'],
    ['Buscar no guia', 'Digite uma palavra para ver só os tópicos que falam dela.'],
  ]],
  ajuda: ['Ajuda', 'Como usar o app.', [
    ['Tour', 'Uma volta curta pelo app.'],
    ['Histórico de versões', 'No fim da página: o que mudou no app desde o começo.'],
    ['Guia rápido e páginas', 'Abra as regras do jogo ou leia como usar cada página.'],
  ]],
};
