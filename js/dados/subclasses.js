// Subclasses do Livro do Jogador (2014) e o patrono Celestial (Guia de Xanathar).
// Só nomes e níveis das características e a lista de magias extras; o texto das regras fica no livro.
// magias: nomes em inglês (para achar na lista de magias). tipoMagias:
//   'sempre'    magias de domínio/juramento, sempre preparadas;
//   'expandida' entram na lista de magias da classe (patronos do bruxo).

export const TERMO_SUBCLASSE = {
  barbaro: 'Caminho Primitivo', bardo: 'Colégio de Bardo', bruxo: 'Patrono Transcendental',
  clerigo: 'Domínio Divino', druida: 'Círculo Druídico', feiticeiro: 'Origem de Feitiçaria',
  guerreiro: 'Arquétipo Marcial', ladino: 'Arquétipo de Ladino', mago: 'Tradição Arcana',
  monge: 'Tradição Monástica', paladino: 'Juramento Sagrado', patrulheiro: 'Arquétipo de Patrulheiro',
};

const escola = (id, nome, prodigio, l2, l6, l10, l14) => ({
  id, nome, caracteristicas: [[2, prodigio], [2, l2], [6, l6], [10, l10], [14, l14]],
});

export const SUBCLASSES = {
  barbaro: [
    { id: 'furioso', nome: 'Caminho do Furioso', caracteristicas: [[3, 'Frenesi'], [6, 'Fúria Inconsciente'], [10, 'Presença Intimidante'], [14, 'Retaliação']] },
    { id: 'totemico', nome: 'Caminho do Guerreiro Totêmico', caracteristicas: [[3, 'Buscador Espiritual'], [3, 'Espírito Totêmico (urso, águia ou lobo)'], [6, 'Aspecto da Besta'], [10, 'Andarilho Espiritual'], [14, 'Sintonia Totêmica']] },
  ],
  bardo: [
    { id: 'conhecimento', nome: 'Colégio do Conhecimento', caracteristicas: [[3, 'Proficiências Adicionais (3 perícias)'], [3, 'Palavras Cortantes'], [6, 'Segredos Mágicos Adicionais'], [14, 'Perícia Inigualável']] },
    { id: 'bravura', nome: 'Colégio da Bravura', caracteristicas: [[3, 'Proficiências Adicionais (armaduras médias, escudos, armas marciais)'], [3, 'Inspiração em Combate'], [6, 'Ataque Extra'], [14, 'Magia de Batalha']] },
  ],
  bruxo: [
    { id: 'arquifada', nome: 'A Arquifada', tipoMagias: 'expandida',
      caracteristicas: [[1, 'Lista de Magias Expandida'], [1, 'Presença Feérica'], [6, 'Névoa de Fuga'], [10, 'Defesas Sedutoras'], [14, 'Delírio Sombrio']],
      magias: ['Faerie Fire', 'Sleep', 'Calm Emotions', 'Phantasmal Force', 'Blink', 'Plant Growth', 'Dominate Beast', 'Greater Invisibility', 'Dominate Person', 'Seeming'] },
    { id: 'corruptor', nome: 'O Corruptor', tipoMagias: 'expandida',
      caracteristicas: [[1, 'Lista de Magias Expandida'], [1, 'Bênção do Obscuro'], [6, 'Sorte do Próprio Obscuro'], [10, 'Resistência Demoníaca'], [14, 'Lançar no Inferno']],
      magias: ['Burning Hands', 'Command', 'Blindness/Deafness', 'Scorching Ray', 'Fireball', 'Stinking Cloud', 'Fire Shield', 'Wall of Fire', 'Flame Strike', 'Hallow'] },
    { id: 'grande-antigo', nome: 'O Grande Antigo', tipoMagias: 'expandida',
      caracteristicas: [[1, 'Lista de Magias Expandida'], [1, 'Mente Desperta'], [6, 'Proteção Entrópica'], [10, 'Escudo de Pensamentos'], [14, 'Criar Lacaio']],
      magias: ['Dissonant Whispers', 'Hideous Laughter', 'Detect Thoughts', 'Phantasmal Force', 'Clairvoyance', 'Sending', 'Dominate Beast', 'Black Tentacles', 'Dominate Person', 'Telekinesis'] },
    { id: 'celestial', nome: 'O Celestial', fonte: 'Guia de Xanathar', tipoMagias: 'expandida',
      caracteristicas: [[1, 'Lista de Magias Expandida'], [1, 'Truques Adicionais (Luz e Chama Sagrada)'], [1, 'Luz Curativa'], [6, 'Alma Radiante'], [10, 'Resiliência Celestial'], [14, 'Vingança Abrasadora']],
      magias: ['Light', 'Sacred Flame', 'Cure Wounds', 'Guiding Bolt', 'Flaming Sphere', 'Lesser Restoration', 'Daylight', 'Revivify', 'Guardian of Faith', 'Wall of Fire', 'Flame Strike', 'Greater Restoration'] },
  ],
  clerigo: [
    { id: 'conhecimento', nome: 'Domínio do Conhecimento', tipoMagias: 'sempre',
      caracteristicas: [[1, 'Bênçãos do Conhecimento'], [2, 'Canalizar Divindade: Conhecimento das Eras'], [6, 'Canalizar Divindade: Ler Pensamentos'], [8, 'Conjuração Poderosa'], [17, 'Visões do Passado']],
      magias: ['Command', 'Identify', 'Augury', 'Suggestion', 'Nondetection', 'Speak with Dead', 'Arcane Eye', 'Confusion', 'Legend Lore', 'Scrying'] },
    { id: 'vida', nome: 'Domínio da Vida', tipoMagias: 'sempre',
      caracteristicas: [[1, 'Proficiência Adicional (armaduras pesadas)'], [1, 'Discípulo da Vida'], [2, 'Canalizar Divindade: Preservar a Vida'], [6, 'Curandeiro Abençoado'], [8, 'Golpe Divino'], [17, 'Cura Suprema']],
      magias: ['Bless', 'Cure Wounds', 'Lesser Restoration', 'Spiritual Weapon', 'Beacon of Hope', 'Revivify', 'Death Ward', 'Guardian of Faith', 'Mass Cure Wounds', 'Raise Dead'] },
    { id: 'luz', nome: 'Domínio da Luz', tipoMagias: 'sempre',
      caracteristicas: [[1, 'Truque Adicional (Luz)'], [1, 'Labareda Protetora'], [2, 'Canalizar Divindade: Radiância do Amanhecer'], [6, 'Labareda Aprimorada'], [8, 'Conjuração Poderosa'], [17, 'Coroa de Luz']],
      magias: ['Burning Hands', 'Faerie Fire', 'Flaming Sphere', 'Scorching Ray', 'Daylight', 'Fireball', 'Guardian of Faith', 'Wall of Fire', 'Flame Strike', 'Scrying'] },
    { id: 'natureza', nome: 'Domínio da Natureza', tipoMagias: 'sempre',
      caracteristicas: [[1, 'Acólito da Natureza'], [1, 'Proficiência Adicional (armaduras pesadas)'], [2, 'Canalizar Divindade: Enfeitiçar Animais e Plantas'], [6, 'Amortecer Elementos'], [8, 'Golpe Divino'], [17, 'Mestre da Natureza']],
      magias: ['Animal Friendship', 'Speak with Animals', 'Barkskin', 'Spike Growth', 'Plant Growth', 'Wind Wall', 'Dominate Beast', 'Grasping Vine', 'Insect Plague', 'Tree Stride'] },
    { id: 'tempestade', nome: 'Domínio da Tempestade', tipoMagias: 'sempre',
      caracteristicas: [[1, 'Proficiências Adicionais (armas marciais, armaduras pesadas)'], [1, 'Ira da Tormenta'], [2, 'Canalizar Divindade: Ira Destrutiva'], [6, 'Golpe Trovejante'], [8, 'Golpe Divino'], [17, 'Filho da Tormenta']],
      magias: ['Fog Cloud', 'Thunderwave', 'Gust of Wind', 'Shatter', 'Call Lightning', 'Sleet Storm', 'Control Water', 'Ice Storm', 'Destructive Wave', 'Insect Plague'] },
    { id: 'enganacao', nome: 'Domínio da Enganação', tipoMagias: 'sempre',
      caracteristicas: [[1, 'Bênção do Trapaceiro'], [2, 'Canalizar Divindade: Invocar Duplicata'], [6, 'Canalizar Divindade: Manto de Sombras'], [8, 'Golpe Divino'], [17, 'Duplicata Aprimorada']],
      magias: ['Charm Person', 'Disguise Self', 'Mirror Image', 'Pass without Trace', 'Blink', 'Dispel Magic', 'Dimension Door', 'Polymorph', 'Dominate Person', 'Modify Memory'] },
    { id: 'guerra', nome: 'Domínio da Guerra', tipoMagias: 'sempre',
      caracteristicas: [[1, 'Proficiências Adicionais (armas marciais, armaduras pesadas)'], [1, 'Sacerdote da Guerra'], [2, 'Canalizar Divindade: Golpe Dirigido'], [6, 'Canalizar Divindade: Bênção do Deus da Guerra'], [8, 'Golpe Divino'], [17, 'Avatar da Batalha']],
      magias: ['Divine Favor', 'Shield of Faith', 'Magic Weapon', 'Spiritual Weapon', "Crusader's Mantle", 'Spirit Guardians', 'Freedom of Movement', 'Stoneskin', 'Flame Strike', 'Hold Monster'] },
  ],
  druida: [
    { id: 'terra', nome: 'Círculo da Terra',
      caracteristicas: [[2, 'Truque Adicional'], [2, 'Recuperação Natural'], [3, 'Magias do Círculo (conforme o terreno)'], [6, 'Caminhada pela Terra'], [10, 'Proteção da Natureza'], [14, 'Santuário da Natureza']] },
    { id: 'lua', nome: 'Círculo da Lua',
      caracteristicas: [[2, 'Forma Selvagem de Combate'], [2, 'Formas do Círculo'], [6, 'Golpe Primal'], [10, 'Forma Selvagem Elemental'], [14, 'Mil Formas']] },
  ],
  feiticeiro: [
    { id: 'draconica', nome: 'Linhagem Dracônica',
      caracteristicas: [[1, 'Ancestral Dracônico'], [1, 'Resiliência Dracônica'], [6, 'Afinidade Elemental'], [14, 'Asas de Dragão'], [18, 'Presença Dracônica']] },
    { id: 'selvagem', nome: 'Magia Selvagem',
      caracteristicas: [[1, 'Surto de Magia Selvagem'], [1, 'Marés do Caos'], [6, 'Sorte Dobrada'], [14, 'Caos Controlado'], [18, 'Bombardeio Mágico']] },
  ],
  guerreiro: [
    { id: 'campeao', nome: 'Campeão',
      caracteristicas: [[3, 'Crítico Aprimorado (19–20)'], [7, 'Atleta Notável'], [10, 'Estilo de Luta Adicional'], [15, 'Crítico Superior (18–20)'], [18, 'Sobrevivente']] },
    { id: 'mestre-batalha', nome: 'Mestre de Batalha',
      caracteristicas: [[3, 'Superioridade em Combate (4 dados d8)'], [3, 'Estudante da Guerra'], [7, 'Conheça seu Inimigo'], [7, 'Superioridade em Combate (5 dados)'], [10, 'Superioridade em Combate Aprimorada (d10)'], [15, 'Implacável'], [15, 'Superioridade em Combate (6 dados)'], [18, 'Superioridade em Combate Aprimorada (d12)']] },
    { id: 'cavaleiro-arcano', nome: 'Cavaleiro Arcano',
      caracteristicas: [[3, 'Conjuração'], [3, 'Vínculo com Arma'], [7, 'Magia de Guerra'], [10, 'Golpe Místico'], [15, 'Investida Arcana'], [18, 'Magia de Guerra Aprimorada']] },
  ],
  ladino: [
    { id: 'ladrao', nome: 'Ladrão',
      caracteristicas: [[3, 'Mãos Rápidas'], [3, 'Trabalho no Segundo Andar'], [9, 'Furtividade Suprema'], [13, 'Usar Instrumento Mágico'], [17, 'Reflexos de Ladrão']] },
    { id: 'assassino', nome: 'Assassino',
      caracteristicas: [[3, 'Proficiências Adicionais (kit de disfarce e de venenos)'], [3, 'Assassinar'], [9, 'Especialista em Infiltração'], [13, 'Impostor'], [17, 'Golpe Mortal']] },
    { id: 'trapaceiro-arcano', nome: 'Trapaceiro Arcano',
      caracteristicas: [[3, 'Conjuração'], [3, 'Mãos Mágicas Malabaristas'], [9, 'Emboscada Mágica'], [13, 'Trapaceiro Versátil'], [17, 'Ladrão de Magia']] },
  ],
  mago: [
    escola('abjuracao', 'Escola de Abjuração', 'Abjurador Prodígio', 'Proteção Arcana', 'Proteção Projetada', 'Abjuração Aprimorada', 'Resistência a Magia'),
    escola('adivinhacao', 'Escola de Adivinhação', 'Adivinho Prodígio', 'Prodígio (2 dados de presságio)', 'Adivinho Especialista', 'O Terceiro Olho', 'Prodígio Maior (3 dados)'),
    escola('conjuracao', 'Escola de Conjuração', 'Conjurador Prodígio', 'Conjuração Menor', 'Transposição Benigna', 'Conjuração Focada', 'Invocações Duráveis'),
    escola('encantamento', 'Escola de Encantamento', 'Encantador Prodígio', 'Olhar Hipnótico', 'Encanto Instintivo', 'Dividir Encantamento', 'Alterar Memórias'),
    escola('evocacao', 'Escola de Evocação', 'Evocador Prodígio', 'Esculpir Magias', 'Truque Potente', 'Evocação Fortalecida', 'Sobrecarga'),
    escola('ilusao', 'Escola de Ilusão', 'Ilusionista Prodígio', 'Ilusão Menor Aprimorada', 'Ilusões Maleáveis', 'Eu Ilusório', 'Realidade Ilusória'),
    escola('necromancia', 'Escola de Necromancia', 'Necromante Prodígio', 'Colheita Sinistra', 'Servos Mortos-Vivos', 'Acostumado à Morte-Vida', 'Comandar Mortos-Vivos'),
    escola('transmutacao', 'Escola de Transmutação', 'Transmutador Prodígio', 'Alquimia Menor', 'Pedra de Transmutação', 'Metamorfo', 'Mestre Transmutador'),
  ],
  monge: [
    { id: 'mao-aberta', nome: 'Caminho da Mão Aberta',
      caracteristicas: [[3, 'Técnica da Mão Aberta'], [6, 'Integridade Corporal'], [11, 'Tranquilidade'], [17, 'Palma Vibrante']] },
    { id: 'sombra', nome: 'Caminho da Sombra',
      caracteristicas: [[3, 'Artes das Sombras'], [6, 'Passo das Sombras'], [11, 'Manto das Sombras'], [17, 'Oportunista']] },
    { id: 'quatro-elementos', nome: 'Caminho dos Quatro Elementos',
      caracteristicas: [[3, 'Discípulo dos Elementos'], [6, 'Disciplina Elemental adicional'], [11, 'Disciplina Elemental adicional'], [17, 'Disciplina Elemental adicional']] },
  ],
  paladino: [
    { id: 'devocao', nome: 'Juramento de Devoção', tipoMagias: 'sempre',
      caracteristicas: [[3, 'Canalizar Divindade: Arma Sagrada'], [3, 'Canalizar Divindade: Repelir o Profano'], [7, 'Aura de Devoção'], [15, 'Pureza de Espírito'], [20, 'Halo Sagrado']],
      magias: ['Protection from Evil and Good', 'Sanctuary', 'Lesser Restoration', 'Zone of Truth', 'Beacon of Hope', 'Dispel Magic', 'Freedom of Movement', 'Guardian of Faith', 'Commune', 'Flame Strike'] },
    { id: 'anciaos', nome: 'Juramento dos Anciões', tipoMagias: 'sempre',
      caracteristicas: [[3, 'Canalizar Divindade: Fúria da Natureza'], [3, 'Canalizar Divindade: Expulsar os Infiéis'], [7, 'Aura de Proteção'], [15, 'Sentinela Imortal'], [20, 'Campeão Ancião']],
      magias: ['Ensnaring Strike', 'Speak with Animals', 'Moonbeam', 'Misty Step', 'Plant Growth', 'Protection from Energy', 'Ice Storm', 'Stoneskin', 'Commune with Nature', 'Tree Stride'] },
    { id: 'vinganca', nome: 'Juramento de Vingança', tipoMagias: 'sempre',
      caracteristicas: [[3, 'Canalizar Divindade: Abjurar Inimigo'], [3, 'Canalizar Divindade: Voto de Inimizade'], [7, 'Vingador Implacável'], [15, 'Alma da Vingança'], [20, 'Anjo Vingador']],
      magias: ['Bane', "Hunter's Mark", 'Hold Person', 'Misty Step', 'Haste', 'Protection from Energy', 'Banishment', 'Dimension Door', 'Hold Monster', 'Scrying'] },
  ],
  patrulheiro: [
    { id: 'cacador', nome: 'Caçador',
      caracteristicas: [[3, 'Presa do Caçador'], [7, 'Táticas Defensivas'], [11, 'Ataque Múltiplo'], [15, 'Defesa Superior do Caçador']] },
    { id: 'mestre-feras', nome: 'Mestre das Feras',
      caracteristicas: [[3, 'Companheiro do Patrulheiro'], [7, 'Treinamento Excepcional'], [11, 'Fúria Bestial'], [15, 'Compartilhar Magias']] },
  ],
};

export const subclassePorId = (classe, id) => (SUBCLASSES[classe] || []).find((s) => s.id === id);
