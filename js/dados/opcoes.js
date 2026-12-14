// Escolhas de classe, subclasse e raça (Livro do Jogador 2014, artífice do Caldeirão de Tasha).
// Só nomes, pré-requisitos e um resumo curto do efeito, em palavras nossas; o texto completo fica no livro.
//
// Cada grupo: { id, nome, classe?, sub?, raca?, qtd(nivelDaClasse, classe) -> quantas escolhas, itens }
// Cada item:  { id, nome, efeito, nivel?, pacto?, rajada?, custo? }
//   nivel: nível mínimo da classe; pacto: Dádiva do Pacto exigida; rajada: exige o truque Rajada Mística.

const porNivel = (tabela) => (n) => tabela.reduce((q, [min, v]) => (n >= min ? v : q), 0);

const ESTILOS = {
  arquearia: { id: 'arquearia', nome: 'Arquearia', efeito: '+2 nas jogadas de ataque com armas à distância.' },
  defesa: { id: 'defesa', nome: 'Defesa', efeito: '+1 na CA usando armadura.' },
  duelismo: { id: 'duelismo', nome: 'Duelismo', efeito: '+2 no dano com arma corpo a corpo em uma mão e nenhuma outra arma.' },
  armasGrandes: { id: 'armas-grandes', nome: 'Combate com Armas Grandes', efeito: 'Rerrola 1 e 2 nos dados de dano de armas de duas mãos ou versáteis.' },
  protecao: { id: 'protecao', nome: 'Proteção', efeito: 'Com escudo, usa a reação para dar desvantagem num ataque contra um aliado próximo.' },
  duasArmas: { id: 'duas-armas', nome: 'Combate com Duas Armas', efeito: 'Soma o modificador no dano do ataque com a segunda arma.' },
};

export const GRUPOS_OPCOES = [
  // ----- guerreiro -----
  {
    id: 'estilo-guerreiro', nome: 'Estilo de Luta', classe: 'guerreiro',
    qtd: (n, c) => (n >= 1 ? 1 : 0) + (c.subclasse === 'campeao' && n >= 10 ? 1 : 0),
    itens: Object.values(ESTILOS),
  },
  {
    id: 'manobras', nome: 'Manobras', classe: 'guerreiro', sub: 'mestre-batalha',
    qtd: porNivel([[3, 3], [7, 5], [10, 7], [15, 9]]),
    itens: [
      { id: 'comandante', nome: 'Golpe do Comandante', efeito: 'Abre mão de um ataque para um aliado atacar com sua reação, somando o dado de superioridade.' },
      { id: 'desarmante', nome: 'Ataque Desarmante', efeito: 'Soma o dado ao dano; o alvo faz teste de FOR ou larga um item.' },
      { id: 'distrativo', nome: 'Golpe Distrativo', efeito: 'Soma o dado ao dano; o próximo ataque de um aliado contra o alvo tem vantagem.' },
      { id: 'gingado', nome: 'Gingado Evasivo', efeito: 'Ao se mover, soma o dado à CA até parar.' },
      { id: 'fintado', nome: 'Ataque Fintado', efeito: 'Ação bônus: vantagem no próximo ataque contra a criatura e soma o dado ao dano.' },
      { id: 'provocante', nome: 'Ataque Provocante', efeito: 'Soma o dado ao dano; o alvo faz teste de SAB ou tem desvantagem contra outros que não você.' },
      { id: 'estendido', nome: 'Ataque Estendido', efeito: 'Aumenta o alcance em 1,5 m e soma o dado ao dano.' },
      { id: 'manobra', nome: 'Ataque de Manobra', efeito: 'Soma o dado ao dano; um aliado se move sem provocar ataques de oportunidade.' },
      { id: 'ameacador', nome: 'Ataque Ameaçador', efeito: 'Soma o dado ao dano; o alvo faz teste de SAB ou fica amedrontado.' },
      { id: 'aparar', nome: 'Aparar', efeito: 'Reação: reduz o dano corpo a corpo recebido em dado + DES.' },
      { id: 'preciso', nome: 'Ataque Preciso', efeito: 'Soma o dado à jogada de ataque.' },
      { id: 'empurrao', nome: 'Ataque Empurrão', efeito: 'Soma o dado ao dano; o alvo faz teste de FOR ou é empurrado 4,5 m.' },
      { id: 'reunir', nome: 'Reunir', efeito: 'Ação bônus: um aliado ganha PV temporários iguais ao dado + CAR.' },
      { id: 'contra-ataque', nome: 'Contra-ataque', efeito: 'Reação quando erram você: ataca de volta somando o dado ao dano.' },
      { id: 'abrangente', nome: 'Ataque Abrangente', efeito: 'Ao acertar, causa o dado de dano a outra criatura próxima.' },
      { id: 'derrubador', nome: 'Ataque Derrubador', efeito: 'Soma o dado ao dano; o alvo faz teste de FOR ou cai.' },
    ],
  },
  // ----- paladino e patrulheiro -----
  {
    id: 'estilo-paladino', nome: 'Estilo de Luta', classe: 'paladino', qtd: porNivel([[2, 1]]),
    itens: [ESTILOS.defesa, ESTILOS.duelismo, ESTILOS.armasGrandes, ESTILOS.protecao],
  },
  {
    id: 'estilo-patrulheiro', nome: 'Estilo de Luta', classe: 'patrulheiro', qtd: porNivel([[2, 1]]),
    itens: [ESTILOS.arquearia, ESTILOS.defesa, ESTILOS.duelismo, ESTILOS.duasArmas],
  },
  {
    id: 'inimigo-favorito', nome: 'Inimigo Favorito', classe: 'patrulheiro', qtd: porNivel([[1, 1], [6, 2], [14, 3]]),
    itens: ['Aberrações', 'Bestas', 'Celestiais', 'Constructos', 'Dragões', 'Elementais', 'Fadas', 'Corruptores', 'Gigantes',
      'Monstruosidades', 'Limos', 'Plantas', 'Mortos-vivos', 'Humanoides (duas raças)']
      .map((nome) => ({ id: nome.toLowerCase().replace(/[^a-z]+/g, '-'), nome, efeito: 'Vantagem para rastrear e lembrar informações sobre eles.' })),
  },
  {
    id: 'explorador-natural', nome: 'Explorador Natural (terreno)', classe: 'patrulheiro', qtd: porNivel([[1, 1], [6, 2], [10, 3]]),
    itens: ['Ártico', 'Costa', 'Deserto', 'Floresta', 'Pradaria', 'Montanha', 'Pântano', 'Subterrâneo']
      .map((nome) => ({ id: nome.toLowerCase(), nome, efeito: 'Viaja e explora melhor nesse terreno.' })),
  },
  {
    id: 'presa-cacador', nome: 'Presa do Caçador', classe: 'patrulheiro', sub: 'cacador', qtd: porNivel([[3, 1]]),
    itens: [
      { id: 'colossos', nome: 'Matador de Colossos', efeito: '+1d8 de dano uma vez por turno contra alvo já ferido.' },
      { id: 'gigantes', nome: 'Matador de Gigantes', efeito: 'Reação: ataca uma criatura Grande ou maior que atacou você.' },
      { id: 'hordas', nome: 'Destruidor de Hordas', efeito: 'Uma vez por turno, ataca outra criatura próxima do alvo.' },
    ],
  },
  {
    id: 'taticas-defensivas', nome: 'Táticas Defensivas', classe: 'patrulheiro', sub: 'cacador', qtd: porNivel([[7, 1]]),
    itens: [
      { id: 'escapar-horda', nome: 'Escapar da Horda', efeito: 'Ataques de oportunidade contra você têm desvantagem.' },
      { id: 'multiplos', nome: 'Defesa Contra Ataques Múltiplos', efeito: '+4 na CA contra os ataques seguintes da mesma criatura no turno.' },
      { id: 'vontade-aco', nome: 'Vontade de Aço', efeito: 'Vantagem contra ficar amedrontado.' },
    ],
  },
  {
    id: 'ataque-multiplo', nome: 'Ataque Múltiplo', classe: 'patrulheiro', sub: 'cacador', qtd: porNivel([[11, 1]]),
    itens: [
      { id: 'saraivada', nome: 'Saraivada', efeito: 'Ataque à distância contra todos num raio de 3 m.' },
      { id: 'giratorio', nome: 'Ataque Giratório', efeito: 'Ataque corpo a corpo contra todos ao seu alcance.' },
    ],
  },
  {
    id: 'defesa-superior', nome: 'Defesa Superior do Caçador', classe: 'patrulheiro', sub: 'cacador', qtd: porNivel([[15, 1]]),
    itens: [
      { id: 'evasao', nome: 'Evasão', efeito: 'Nenhum dano em teste de DES bem-sucedido, metade se falhar.' },
      { id: 'firme', nome: 'Manter-se Firme', efeito: 'Quando erram você, a criatura repete o ataque contra outro alvo.' },
      { id: 'esquiva', nome: 'Esquiva Sobrenatural', efeito: 'Reação: reduz à metade o dano de um ataque que você vê.' },
    ],
  },
  // ----- bruxo -----
  {
    id: 'pacto', nome: 'Dádiva do Pacto', classe: 'bruxo', qtd: porNivel([[3, 1]]),
    itens: [
      { id: 'corrente', nome: 'Pacto da Corrente', efeito: 'Familiar especial (diabrete, pseudodragão, quasit ou duende). Adicione em Combate → Companheiros.' },
      { id: 'lamina', nome: 'Pacto da Lâmina', efeito: 'Cria uma arma de pacto na mão.' },
      { id: 'tomo', nome: 'Pacto do Tomo', efeito: 'Livro das Sombras com três truques de qualquer classe.' },
    ],
  },
  {
    id: 'invocacoes', nome: 'Invocações Místicas', classe: 'bruxo',
    qtd: porNivel([[2, 2], [5, 3], [7, 4], [9, 5], [12, 6], [15, 7], [18, 8]]),
    itens: [
      { id: 'agonizante', nome: 'Rajada Agonizante', rajada: true, efeito: 'Soma CAR ao dano de cada raio da Rajada Mística.' },
      { id: 'armadura-sombras', nome: 'Armadura de Sombras', efeito: 'Armadura Arcana em si mesmo à vontade.' },
      { id: 'passo-ascendente', nome: 'Passo Ascendente', nivel: 9, efeito: 'Levitação em si mesmo à vontade.' },
      { id: 'fala-bestial', nome: 'Fala Bestial', efeito: 'Falar com Animais à vontade.' },
      { id: 'influencia', nome: 'Influência Enganadora', efeito: 'Proficiência em Enganação e Persuasão.' },
      { id: 'sussurros-sedutores', nome: 'Sussurros Sedutores', nivel: 7, efeito: 'Compulsão uma vez por descanso longo, com espaço de pacto.' },
      { id: 'livro-segredos', nome: 'Livro de Segredos Antigos', pacto: 'tomo', efeito: 'Rituais no Livro das Sombras.' },
      { id: 'correntes-carceri', nome: 'Correntes de Carceri', nivel: 15, pacto: 'corrente', efeito: 'Imobilizar Monstro à vontade em celestial, corruptor ou elemental.' },
      { id: 'visao-diabolica', nome: 'Visão Diabólica', efeito: 'Enxerga normalmente na escuridão, até mágica, a 36 m.' },
      { id: 'palavra-terrivel', nome: 'Palavra Terrível', nivel: 7, efeito: 'Confusão uma vez por descanso longo, com espaço de pacto.' },
      { id: 'visao-mistica', nome: 'Visão Mística', efeito: 'Detectar Magia à vontade.' },
      { id: 'lanca-mistica', nome: 'Lança Mística', rajada: true, efeito: 'Rajada Mística alcança 90 m.' },
      { id: 'olhos-runas', nome: 'Olhos do Guardião das Runas', efeito: 'Lê qualquer escrita.' },
      { id: 'vigor-abissal', nome: 'Vigor Abissal', efeito: 'Vitalidade Falsa em si mesmo à vontade (1º nível).' },
      { id: 'olhar-duas-mentes', nome: 'Olhar de Duas Mentes', efeito: 'Usa os sentidos de um humanoide voluntário.' },
      { id: 'bebedor-vida', nome: 'Bebedor de Vida', nivel: 12, pacto: 'lamina', efeito: 'Arma de pacto causa dano necrótico extra igual a CAR.' },
      { id: 'mascara-faces', nome: 'Máscara de Muitas Faces', efeito: 'Disfarçar-se à vontade.' },
      { id: 'mestre-formas', nome: 'Mestre de Incontáveis Formas', nivel: 15, efeito: 'Alterar-se à vontade.' },
      { id: 'lacaios-caos', nome: 'Lacaios do Caos', nivel: 9, efeito: 'Conjurar Elemental uma vez por descanso longo.' },
      { id: 'atolar-mente', nome: 'Atolar a Mente', nivel: 5, efeito: 'Lentidão uma vez por descanso longo.' },
      { id: 'visoes-nebulosas', nome: 'Visões Nebulosas', efeito: 'Imagem Silenciosa à vontade.' },
      { id: 'um-sombras', nome: 'Um com as Sombras', nivel: 5, efeito: 'Fica invisível parado na penumbra ou escuridão.' },
      { id: 'salto', nome: 'Salto Transcendental', nivel: 9, efeito: 'Salto em si mesmo à vontade.' },
      { id: 'repulsora', nome: 'Rajada Repulsora', rajada: true, efeito: 'Cada raio da Rajada Mística empurra 3 m.' },
      { id: 'escultor-carne', nome: 'Escultor de Carne', nivel: 7, efeito: 'Metamorfose uma vez por descanso longo.' },
      { id: 'mau-agouro', nome: 'Sinal de Mau Agouro', nivel: 5, efeito: 'Rogar Maldição uma vez por descanso longo.' },
      { id: 'cinco-destinos', nome: 'Ladrão dos Cinco Destinos', efeito: 'Perdição uma vez por descanso longo.' },
      { id: 'lamina-sedenta', nome: 'Lâmina Sedenta', nivel: 5, pacto: 'lamina', efeito: 'Ataca duas vezes com a arma de pacto.' },
      { id: 'reinos-distantes', nome: 'Visões de Reinos Distantes', nivel: 15, efeito: 'Olho Arcano à vontade.' },
      { id: 'voz-correntes', nome: 'Voz do Mestre das Correntes', pacto: 'corrente', efeito: 'Fala e percebe pelo familiar a qualquer distância.' },
      { id: 'sussurros-sepultura', nome: 'Sussurros da Sepultura', nivel: 9, efeito: 'Falar com os Mortos à vontade.' },
      { id: 'visao-bruxa', nome: 'Visão da Bruxa', nivel: 15, efeito: 'Vê a forma verdadeira de metamorfos e ilusões a 9 m.' },
    ],
  },
  // ----- feiticeiro -----
  {
    id: 'metamagia', nome: 'Metamagia', classe: 'feiticeiro', qtd: porNivel([[3, 2], [10, 3], [17, 4]]),
    itens: [
      { id: 'cuidadosa', nome: 'Magia Cuidadosa', custo: '1 ponto', efeito: 'Aliados escolhidos passam automaticamente no teste da magia.' },
      { id: 'distante', nome: 'Magia Distante', custo: '1 ponto', efeito: 'Dobra o alcance (toque vira 9 m).' },
      { id: 'potencializada', nome: 'Magia Potencializada', custo: '1 ponto', efeito: 'Rerrola até CAR dados de dano.' },
      { id: 'estendida', nome: 'Magia Estendida', custo: '1 ponto', efeito: 'Dobra a duração (até 24 horas).' },
      { id: 'elevada', nome: 'Magia Elevada', custo: '3 pontos', efeito: 'Um alvo tem desvantagem no primeiro teste contra a magia.' },
      { id: 'acelerada', nome: 'Magia Acelerada', custo: '2 pontos', efeito: 'Magia de 1 ação vira ação bônus.' },
      { id: 'sutil', nome: 'Magia Sutil', custo: '1 ponto', efeito: 'Sem componentes verbais e somáticos.' },
      { id: 'gemea', nome: 'Magia Gêmea', custo: 'nível da magia (1 para truque)', efeito: 'Magia de um alvo afeta um segundo alvo.' },
    ],
  },
  {
    id: 'ancestral-feiticeiro', nome: 'Ancestral Dracônico', classe: 'feiticeiro', sub: 'draconica', qtd: porNivel([[1, 1]]),
    itens: null, // usa ANCESTRAIS
  },
  // ----- bárbaro -----
  ...[[3, 'Espírito Totêmico'], [6, 'Aspecto da Besta'], [14, 'Sintonia Totêmica']].map(([nivel, nome]) => ({
    id: `totem-${nivel}`, nome, classe: 'barbaro', sub: 'totemico', qtd: porNivel([[nivel, 1]]),
    itens: [
      { id: 'urso', nome: 'Urso', efeito: nivel === 3 ? 'Em fúria, resistência a todo dano exceto psíquico.' : nivel === 6 ? 'Carga dobrada e vantagem para empurrar, puxar e erguer.' : 'Em fúria, inimigos próximos têm desvantagem para atacar outros.' },
      { id: 'aguia', nome: 'Águia', efeito: nivel === 3 ? 'Em fúria, Disparada como ação bônus e ataques de oportunidade com desvantagem.' : nivel === 6 ? 'Enxerga longe com nitidez e não tem desvantagem na penumbra.' : 'Em fúria, voa na velocidade de deslocamento.' },
      { id: 'lobo', nome: 'Lobo', efeito: nivel === 3 ? 'Em fúria, aliados têm vantagem contra inimigos próximos de você.' : nivel === 6 ? 'Rastreia em ritmo rápido e se move furtivo em ritmo normal.' : 'Em fúria, derruba criaturas Grandes ou menores com ação bônus ao acertar.' },
    ],
  })),
  // ----- druida -----
  {
    id: 'terreno-druida', nome: 'Terreno do Círculo', classe: 'druida', sub: 'terra', qtd: porNivel([[3, 1]]),
    itens: ['Ártico', 'Costa', 'Deserto', 'Floresta', 'Pradaria', 'Montanha', 'Pântano', 'Subterrâneo']
      .map((nome) => ({ id: nome.toLowerCase(), nome, efeito: 'Define as magias do círculo.' })),
  },
  // ----- monge -----
  {
    id: 'disciplinas', nome: 'Disciplinas Elementais', classe: 'monge', sub: 'quatro-elementos',
    qtd: porNivel([[3, 2], [6, 3], [11, 4], [17, 5]]),
    itens: [
      { id: 'sintonia', nome: 'Sintonia Elemental', efeito: 'Efeitos elementais pequenos (gratuita).' },
      { id: 'presas-serpente', nome: 'Presas da Serpente de Fogo', efeito: 'Ataques desarmados alcançam 3 m; 1 ki para +1d10 de fogo.' },
      { id: 'quatro-trovoes', nome: 'Punho dos Quatro Trovões', efeito: 'Onda Trovejante por 2 ki.' },
      { id: 'ar-inquebravel', nome: 'Punho do Ar Inquebrável', efeito: 'Rajada de ar: 3d10 contundente, empurra e derruba (2 ki).' },
      { id: 'espiritos-vendaval', nome: 'Investida dos Espíritos do Vendaval', efeito: 'Lufada de Vento por 2 ki.' },
      { id: 'rio-fluente', nome: 'Moldar o Rio Fluente', efeito: 'Molda água e gelo (1 ki).' },
      { id: 'brasas', nome: 'Golpe Abrasador de Brasas', efeito: 'Mãos Flamejantes por 2 ki.' },
      { id: 'chicote-agua', nome: 'Chicote d’Água', efeito: 'Chicote de água: 3d10 contundente, puxa ou derruba (2 ki).' },
      { id: 'vento-norte', nome: 'Aperto do Vento Norte', nivel: 6, efeito: 'Imobilizar Pessoa por 3 ki.' },
      { id: 'gongo-cume', nome: 'Gongo do Cume', nivel: 6, efeito: 'Despedaçar por 3 ki.' },
      { id: 'montanha-eterna', nome: 'Defesa da Montanha Eterna', nivel: 11, efeito: 'Pele de Pedra em si mesmo por 5 ki.' },
      { id: 'chamas-fenix', nome: 'Chamas da Fênix', nivel: 11, efeito: 'Bola de Fogo por 4 ki.' },
      { id: 'postura-nevoa', nome: 'Postura da Névoa', nivel: 11, efeito: 'Forma Gasosa em si mesmo por 4 ki.' },
      { id: 'cavalgar-vento', nome: 'Cavalgar o Vento', nivel: 11, efeito: 'Voo em si mesmo por 4 ki.' },
      { id: 'sopro-inverno', nome: 'Sopro do Inverno', nivel: 17, efeito: 'Cone de Frio por 6 ki.' },
      { id: 'rio-chamas', nome: 'Rio de Chamas Famintas', nivel: 17, efeito: 'Muralha de Fogo por 5 ki.' },
      { id: 'onda-terra', nome: 'Onda de Terra Ondulante', nivel: 17, efeito: 'Muralha de Pedra por 6 ki.' },
    ],
  },
  // ----- artífice (Caldeirão de Tasha) -----
  {
    id: 'infusoes', nome: 'Infusões', classe: 'artifice', qtd: porNivel([[2, 4], [6, 6], [10, 8], [14, 10], [18, 12]]),
    itens: [
      { id: 'foco-aprimorado', nome: 'Foco Arcano Aprimorado', efeito: '+1 em ataques mágicos (+2 no nível 10) e ignora meia cobertura.' },
      { id: 'defesa-aprimorada', nome: 'Defesa Aprimorada', efeito: '+1 na CA da armadura ou escudo (+2 no nível 10).' },
      { id: 'arma-aprimorada', nome: 'Arma Aprimorada', efeito: '+1 no ataque e dano da arma (+2 no nível 10).' },
      { id: 'servo-homunculo', nome: 'Servo Homúnculo', efeito: 'Cria um homúnculo que obedece a você.' },
      { id: 'afiador-mente', nome: 'Afiador de Mente', efeito: 'Reação para passar num teste de concentração (4 cargas).' },
      { id: 'disparo-repetido', nome: 'Disparo Repetido', efeito: '+1 em ataque e dano e munição infinita.' },
      { id: 'replicar-item', nome: 'Replicar Item Mágico', efeito: 'Cria um item mágico comum da lista.' },
      { id: 'arma-retornavel', nome: 'Arma Retornável', efeito: '+1 em ataque e dano e volta à mão ao ser arremessada.' },
      { id: 'armadura-forca', nome: 'Armadura de Força Mágica', efeito: 'Usa INT em testes de FOR e evita cair.' },
      { id: 'botas-caminho', nome: 'Botas do Caminho Sinuoso', nivel: 6, efeito: 'Teleporta para um lugar onde esteve no turno.' },
      { id: 'arma-radiante', nome: 'Arma Radiante', nivel: 6, efeito: '+1 em ataque e dano, emite luz e cega atacantes.' },
      { id: 'escudo-repulsao', nome: 'Escudo de Repulsão', nivel: 6, efeito: '+1 na CA e empurra quem acerta você.' },
      { id: 'armadura-resistente', nome: 'Armadura Resistente', nivel: 6, efeito: 'Resistência a um tipo de dano.' },
      { id: 'anel-magia', nome: 'Anel Recarregador de Magia', nivel: 6, efeito: 'Recupera um espaço de magia de até 3º nível.' },
      { id: 'elmo-alerta', nome: 'Elmo da Percepção', nivel: 10, efeito: 'Vantagem em iniciativa e não é surpreendido.' },
    ],
  },
  // ----- raça -----
  { id: 'ancestral-draconato', nome: 'Ancestralidade Dracônica', raca: 'draconato', qtd: () => 1, itens: null },
];

/** Dragões da ancestralidade dracônica: tipo de dano e forma do sopro. */
export const ANCESTRAIS = [
  ['azul', 'Azul', 'elétrico', 'linha', 'des'], ['branco', 'Branco', 'frio', 'cone', 'con'],
  ['bronze', 'Bronze', 'elétrico', 'linha', 'des'], ['cobre', 'Cobre', 'ácido', 'linha', 'des'],
  ['latao', 'Latão', 'fogo', 'linha', 'des'], ['negro', 'Negro', 'ácido', 'linha', 'des'],
  ['ouro', 'Ouro', 'fogo', 'cone', 'des'], ['prata', 'Prata', 'frio', 'cone', 'con'],
  ['verde', 'Verde', 'veneno', 'cone', 'con'], ['vermelho', 'Vermelho', 'fogo', 'cone', 'des'],
].map(([id, nome, dano, forma, resist]) => ({
  id, nome, dano, forma, resist,
  efeito: `Dano ${dano}; sopro em ${forma === 'linha' ? 'linha de 1,5 × 9 m' : 'cone de 4,5 m'} (resistência de ${resist.toUpperCase()}).`,
}));

for (const g of GRUPOS_OPCOES) if (!g.itens) g.itens = ANCESTRAIS;

/** Recursos de raça com usos por descanso. */
export const RECURSOS_RACA = [
  { id: 'arma-sopro', raca: 'draconato', nome: 'Arma de Sopro', min: 1, max: () => 1, recarga: () => 'curto' },
  { id: 'resistencia-implacavel', raca: 'meio-orc', nome: 'Resistência Implacável', min: 1, max: () => 1, recarga: () => 'longo' },
  { id: 'repreensao-infernal', raca: 'tiefling', nome: 'Legado Infernal: Repreensão Infernal', min: 3, max: () => 1, recarga: () => 'longo' },
  { id: 'escuridao-infernal', raca: 'tiefling', nome: 'Legado Infernal: Escuridão', min: 5, max: () => 1, recarga: () => 'longo' },
];
