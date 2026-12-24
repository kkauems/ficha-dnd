# Pessoas, povos monstruosos e dinossauros.
UM = ('um qualquer (em geral Comum)', 'any one (usually Common)')
DOIS = ('dois quaisquer', 'any two')
EVASAO = N('Evasão', 'Evasion', 'Em resistência de DES para metade do dano: nada se passar, metade se falhar.', 'On Dexterity saves for half damage: none on success, half on failure.')
MATILHA = N('Táticas de Matilha', 'Pack Tactics', 'Vantagem no ataque com um aliado capaz a até 1,5 m do alvo.', 'Advantage on attacks with a capable ally within 5 ft. of the target.')
SOL = N('Sensibilidade à Luz do Sol', 'Sunlight Sensitivity', 'Ao sol, desvantagem em ataques e Percepção pela visão.', 'In sunlight, disadvantage on attacks and sight-based Perception.')
C('gnoll-hunter', 'Gnoll Caçador', 'Gnoll Hunter', 'v', 'M', 'mon', 'cm', 13, ('couro', 'leather armor'), '4d8', 22, {'walk': 30}, [14, 14, 12, 8, 12, 8], 0.5, 13, ('Gnoll', 'Gnoll'),
  per='per3 fur4', sent={'dv': 60},
  acoes=[multi('Dois ataques.', 'Two attacks.'), A('Mordida', 'Bite', 4, '1d4+2', 'per'), A('Lança', 'Spear', 4, '1d6+2', 'per', 5, (20, 60)),
         A('Arco Longo', 'Longbow', 4, '1d8+2', 'per', 0, (150, 600), extra=('O alvo perde 3 m de deslocamento por um turno.', "The target's speed drops 10 ft. for a turn."))],
  bonus=[N('Fúria Sanguinária', 'Rampage', 'Após derrubar alguém a 0 PV, move metade do deslocamento e morde.', 'After dropping a creature to 0 HP, moves half speed and bites.')])
C('archdruid', 'Arquidruida', 'Archdruid', 'v', 'M', 'hum', 'q', 14, ('peles', 'hide armor'), '28d8', 154, {'walk': 30}, [14, 14, 12, 12, 20, 11], 12, 19, ('Druídico e dois quaisquer', 'Druidic plus any two'),
  salv={'int': 5, 'sab': 9}, per='med9 nat5 per9',
  acoes=[multi('Três ataques de cajado ou fogo selvagem; pode trocar um por Magias.', 'Three staff or wildfire attacks; may swap one for Spellcasting.'),
         A('Cajado', 'Staff', 6, '1d6+2', 'con', mais=('6d6', 'ven')), A('Fogo Selvagem', 'Wildfire', 9, '6d6+5', 'fogo', 0, (120, 120), extra=('O alvo fica cego até o próximo turno do druida.', "The target is blinded until the start of the druid's next turn.")),
         N('Magias (CD 17)', 'Spellcasting (DC 17)', 'À vontade: sentido animal, constrição, falar com animais. 3/dia cada: mensageiro animal, dominar fera, fogo das fadas, andar em árvores. 1/dia cada: comunhão com a natureza, curar ferimentos em massa.', 'At will: beast sense, entangle, speak with animals. 3/day each: animal messenger, dominate beast, faerie fire, tree stride. 1/day each: commune with nature, mass cure wounds.')],
  bonus=[N('Mudar de Forma (2/dia)', 'Change Shape (2/day)', 'Vira fera ou elemental de ND até 6 por até 9 h.', 'Becomes a beast or elemental of CR 6 or less for up to 9 hours.')])
C('champion', 'Campeão', 'Champion', 'v', 'M', 'hum', 'q', 18, ('placas', 'plate'), '22d8', 143, {'walk': 30}, [20, 15, 14, 10, 14, 12], 9, 16, UM,
  salv={'for': 9, 'con': 6}, per='atl9 itm5 per6',
  tracos=[N('Indomável (2/dia)', 'Indomitable (2/day)', 'Refaz uma resistência que falhou.', 'Rerolls a failed saving throw.')],
  acoes=[multi('Três ataques.', 'Three attacks.'), A('Espada Grande', 'Greatsword', 9, '2d6+5', 'cor', extra=('Mais 7 (2d6) se ele tiver mais da metade dos PV.', 'Plus 7 (2d6) if it has more than half its HP.')),
         A('Arco Curto', 'Shortbow', 6, '1d6+2', 'per', 0, (80, 320), extra=('Mais 7 (2d6) se ele tiver mais da metade dos PV.', 'Plus 7 (2d6) if it has more than half its HP.'))],
  bonus=[N('Retomar o Fôlego (recarga após descanso)', 'Second Wind (recharges after a rest)', 'Recupera 20 PV.', 'Regains 20 HP.')])
C('warlord', 'Senhor da Guerra', 'Warlord', 'v', 'M', 'hum', 'q', 18, ('placas', 'plate'), '27d8', 229, {'walk': 30}, [20, 16, 18, 12, 12, 18], 12, 15, DOIS,
  salv={'for': 9, 'des': 7, 'con': 8}, per='atl9 itm8 per5 pers8',
  tracos=[N('Indomável (3/dia)', 'Indomitable (3/day)', 'Refaz uma resistência que falhou.', 'Rerolls a failed saving throw.'),
          N('Sobrevivente', 'Survivor', 'Recupera 10 PV no começo do turno se estiver abaixo da metade (e com ao menos 1).', 'Regains 10 HP at the start of its turn if below half (and at least 1).')],
  acoes=[multi('Dois ataques.', 'Two attacks.'), A('Espada Grande', 'Greatsword', 9, '2d6+5', 'cor'), A('Arco Curto', 'Shortbow', 7, '1d6+3', 'per', 0, (80, 320))],
  lendN=3, lend=[N('Comandar Aliado', 'Command Ally', 'Um aliado a até 9 m ataca com a reação, com vantagem.', 'An ally within 30 ft. attacks with its reaction, with advantage.'),
                 N('Atacar', 'Weapon Attack', 'Faz um ataque.', 'Makes one attack.'),
                 N('Amedrontar Inimigo (custa 2 ações)', 'Frighten Foe (costs 2 actions)', 'Criatura a até 9 m: resistência de SAB CD 16 ou amedrontada.', 'A creature within 30 ft.: DC 16 Wisdom save or frightened.')])
C('war-priest', 'Sacerdote de Guerra', 'War Priest', 'v', 'M', 'hum', 'q', 18, ('placas', 'plate'), '18d8', 117, {'walk': 30}, [16, 10, 14, 11, 17, 13], 9, 13, DOIS,
  salv={'con': 6, 'sab': 7}, per='itm5 rel4',
  acoes=[multi('Dois malhos e um Fogo Sagrado.', 'Two mauls, then one Holy Fire.'), A('Malho', 'Maul', 7, '2d6+3', 'con', mais=('3d6', 'rad')),
         N('Fogo Sagrado', 'Holy Fire', 'Criatura a até 18 m: resistência de SAB CD 15 ou 12 (2d8+3) radiante e cega; metade se passar.', 'Creature within 60 ft.: DC 15 Wisdom save or 12 (2d8+3) radiant and blinded; half on success.', cd=15, salva='sab', dano='2d8+3', tipo='rad'),
         N('Magias (CD 15)', 'Spellcasting (DC 15)', 'À vontade: luz, poupar os moribundos, taumaturgia. 1/dia cada: banimento, comando, dissipar magia, coluna de chamas, guardião da fé, imobilizar pessoa, restauração menor, revivificar.', 'At will: light, spare the dying, thaumaturgy. 1/day each: banishment, command, dispel magic, flame strike, guardian of faith, hold person, lesser restoration, revivify.')],
  bonus=[N('Luz Curativa (Recarga 4–6)', 'Healing Light (Recharge 4–6)', 'Cura 12 (2d8+3) em si ou em alguém a até 18 m.', 'Heals itself or a creature within 60 ft. for 12 (2d8+3).')])
C('blackguard', 'Cavaleiro Negro', 'Blackguard', 'v', 'M', 'hum', 'nm', 18, ('placas', 'plate'), '14d8', 119, {'walk': 30}, [18, 11, 18, 11, 14, 15], 8, 12, UM,
  salv={'sab': 5, 'car': 5}, per='atl7 eng5 itm5',
  acoes=[multi('Três ataques.', 'Three attacks.'), A('Glaive', 'Glaive', 7, '1d10+4', 'cor', 10, mais=('2d8', 'nec')), A('Arco Curto', 'Shortbow', 3, '1d6+2', 'per', 0, (80, 320)),
         N('Aspecto Terrível (recarga após descanso)', 'Dreadful Aspect (recharges after a rest)', 'Inimigos a até 9 m: resistência de SAB CD 13 ou amedrontados por 1 min.', 'Enemies within 30 ft.: DC 13 Wisdom save or frightened for 1 minute.', cd=13, salva='sab'),
         N('Magias (CD 13)', 'Spellcasting (DC 13)', '2/dia cada: comando, dissipar magia, convocar montaria.', '2/day each: command, dispel magic, find steed.')],
  bonus=[N('Destruição', 'Smite', 'Logo após acertar: resistência de CON CD 13 ou o alvo fica cego ou é empurrado 3 m e cai.', 'Right after a hit: DC 13 Constitution save or the target is blinded, or pushed 10 ft. and knocked prone.')])
C('bard', 'Bardo', 'Bard', 'v', 'M', 'hum', 'q', 15, ('camisão de malha', 'chain shirt'), '8d8', 44, {'walk': 30}, [11, 14, 12, 10, 13, 14], 2, 15, DOIS,
  salv={'des': 4, 'sab': 3}, per='acr4 per5 atu6',
  acoes=[multi('Dois ataques; pode trocar um por Magias.', 'Two attacks; may swap one for Spellcasting.'), A('Espada Curta', 'Shortsword', 4, '1d6+2', 'per'), A('Arco Curto', 'Shortbow', 4, '1d6+2', 'per', 0, (80, 320)),
         N('Cacofonia (Recarga 4–6)', 'Cacophony (Recharge 4–6)', 'Cubo de 4,5 m: resistência de CON CD 12, 9 (2d8) trovejante e empurrão; metade se passar.', '15-ft. cube: DC 12 Constitution save, 9 (2d8) thunder and pushed; half on success.', cd=12, salva='con', dano='2d8', tipo='tro', rec='4–6'),
         N('Magias (CD 12)', 'Spellcasting (DC 12)', 'À vontade: luzes dançantes, mãos mágicas, prestidigitação. 1/dia cada: enfeitiçar pessoa, invisibilidade, sono.', 'At will: dancing lights, mage hand, prestidigitation. 1/day each: charm person, invisibility, sleep.')],
  bonus=[N('Provocação (2/dia)', 'Taunt (2/day)', 'Criatura a até 9 m: resistência de CAR CD 12 ou desvantagem em testes, ataques e resistências por um turno.', 'Creature within 30 ft.: DC 12 Charisma save or disadvantage on checks, attacks and saves for a turn.')])
C('swashbuckler', 'Espadachim', 'Swashbuckler', 'v', 'M', 'hum', 'q', 17, ('couro e defesa elegante', 'leather armor, suave defense'), '12d8', 66, {'walk': 30}, [12, 18, 12, 14, 11, 15], 3, 10, UM,
  per='acr8 atl5 pers6',
  tracos=[N('Defesa Elegante', 'Suave Defense', 'Com armadura leve ou nenhuma e sem escudo, soma CAR à CA.', 'In light or no armor and no shield, adds Charisma to AC.')],
  acoes=[multi('Uma adaga e duas rapieiras.', 'One dagger and two rapiers.'), A('Adaga', 'Dagger', 6, '1d4+4', 'per', 5, (20, 60)), A('Rapieira', 'Rapier', 6, '1d8+4', 'per')],
  bonus=[N('Pés Ligeiros', 'Lightfooted', 'Disparada ou desengajar.', 'Dash or Disengage.')])
C('master-thief', 'Mestre Ladrão', 'Master Thief', 'v', 'M', 'hum', 'q', 16, ('couro batido', 'studded leather'), '13d8', 84, {'walk': 30}, [11, 18, 14, 11, 11, 12], 5, 13, ('um qualquer e gíria de ladrão', "any one plus thieves' cant"),
  salv={'des': 7, 'int': 3}, per='acr7 atl3 per3 pre7 fur7', tracos=[EVASAO],
  acoes=[multi('Três ataques.', 'Three attacks.'), A('Espada Curta', 'Shortsword', 7, '1d6+4', 'per', mais=('1d6', 'ven')), A('Arco Curto', 'Shortbow', 7, '1d6+4', 'per', 0, (80, 320), mais=('1d6', 'ven'))],
  bonus=[N('Ação Ardilosa', 'Cunning Action', 'Disparada, desengajar ou esconder.', 'Dash, Disengage or Hide.')],
  reacoes=[N('Esquiva Sobrenatural', 'Uncanny Dodge', 'Reduz à metade o dano de um ataque cujo atacante vê.', 'Halves the damage of an attack whose attacker it sees.')])
C('martial-arts-adept', 'Adepto das Artes Marciais', 'Martial Arts Adept', 'v', 'M', 'hum', 'q', 16, ('defesa sem armadura', 'unarmored defense'), '11d8', 60, {'walk': 40}, [11, 17, 13, 11, 16, 10], 3, 13, UM,
  per='acr5 ins5 fur5',
  tracos=[N('Defesa sem Armadura', 'Unarmored Defense', 'Sem armadura e escudo, soma SAB à CA.', 'With no armor or shield, adds Wisdom to AC.')],
  acoes=[multi('Três golpes desarmados ou cinco dardos.', 'Three unarmed strikes or five darts.'),
         A('Golpe Desarmado', 'Unarmed Strike', 5, '1d8+3', 'con', extra=('Uma vez por turno: resistência CD 13 ou cai (DES) ou é empurrado 3 m (FOR).', 'Once per turn: DC 13 save or prone (DEX) or pushed 10 ft. (STR).')),
         A('Dardo', 'Dart', 5, '1d4+3', 'per', 0, (20, 60))],
  reacoes=[N('Desviar Projéteis', 'Deflect Missile', 'Reduz o dano de um ataque à distância em 1d10+3; se zerar, apanha o projétil.', 'Reduces ranged attack damage by 1d10+3; at 0 it catches the missile.')])
C('apprentice-wizard', 'Aprendiz de Mago', 'Apprentice Wizard', 'v', 'M', 'hum', 'q', 10, ('13 com armadura arcana', '13 with mage armor'), '3d8', 13, {'walk': 30}, [10, 10, 10, 14, 10, 11], 0.25, 10, UM,
  per='arc4 his4',
  acoes=[A('Explosão Arcana', 'Arcane Burst', 4, '1d10+2', 'ene', 5, (120, 120)),
         N('Magias (CD 12)', 'Spellcasting (DC 12)', 'À vontade: mãos mágicas, prestidigitação. 1/dia cada: mãos flamejantes, disfarçar-se, armadura arcana.', 'At will: mage hand, prestidigitation. 1/day each: burning hands, disguise self, mage armor.')])
C('warlock-of-the-fiend', 'Bruxo do Ínfero', 'Warlock of the Fiend', 'v', 'M', 'hum', 'q', 13, ('16 com armadura arcana', '16 with mage armor'), '12d8', 78, {'walk': 30}, [10, 16, 15, 12, 12, 18], 7, 11, ('dois quaisquer (em geral Abissal ou Infernal)', 'any two (usually Abyssal or Infernal)'),
  salv={'sab': 4, 'car': 7}, per='arc4 eng7 pers7 rel4', sent={'dv': 60}, res=('fogo', 'fire'),
  tracos=[N('Sorte do Sombrio (recarga após descanso)', "Dark One's Own Luck (recharges after a rest)", 'Soma 1d10 a um teste ou resistência.', 'Adds 1d10 to a check or saving throw.')],
  acoes=[multi('Três cimitarras.', 'Three scimitars.'), A('Cimitarra', 'Scimitar', 6, '1d6+3', 'cor', mais=('4d6', 'fogo')),
         N('Fogo Infernal', 'Hellfire', 'Raio de 3 m a até 36 m: resistência de DES CD 15, 16 (3d10) fogo e 11 (2d10) necrótico, metade se passar.', '10-ft. radius within 120 ft.: DC 15 Dexterity save, 16 (3d10) fire and 11 (2d10) necrotic, half on success.', cd=15, salva='des', dano='3d10', tipo='fogo'),
         N('Magias (CD 15)', 'Spellcasting (DC 15)', 'À vontade: alterar-se, armadura arcana (em si), mãos mágicas, ilusão menor, prestidigitação. 1/dia cada: banimento, viagem planar, sugestão.', 'At will: alter self, mage armor (self), mage hand, minor illusion, prestidigitation. 1/day each: banishment, plane shift, suggestion.')],
  reacoes=[N('Repreensão Demoníaca (3/dia)', 'Fiendish Rebuke (3/day)', 'Quem o ferir a até 18 m faz resistência de CON CD 15: 22 (4d10) necrótico, metade se passar.', 'A creature within 60 ft. that damages it makes a DC 15 Constitution save: 22 (4d10) necrotic, half on success.')])
C('kobold-dragonshield', 'Kobold Escudo de Dragão', 'Kobold Dragonshield', 'v', 'S', 'dra', 'q', 15, ('couro e escudo', 'leather armor, shield'), '8d6', 44, {'walk': 20}, [12, 15, 14, 8, 9, 10], 1, 11, ('Comum, Dracônico', 'Common, Draconic'),
  per='per1', sent={'dv': 60}, res=('um tipo (d10: ácido, frio, fogo, elétrico ou veneno)', 'one type (d10: acid, cold, fire, lightning or poison)'),
  tracos=[N('Coração de Dragão', 'Heart of the Dragon', 'Amedrontado ou paralisado, repete a resistência no começo do turno e livra kobolds próximos.', 'Frightened or paralyzed, repeats the save at the start of its turn, freeing nearby kobolds too.'), MATILHA, SOL],
  acoes=[multi('Duas lanças.', 'Two spears.'), A('Lança', 'Spear', 3, '1d6+1', 'per', 5, (20, 60))])
C('kobold-inventor', 'Kobold Inventor', 'Kobold Inventor', 'v', 'S', 'hum', 'q', 12, ('', ''), '3d6', 13, {'walk': 30}, [7, 15, 12, 8, 7, 8], 0.25, 10, ('Comum, Dracônico', 'Common, Draconic'),
  sent={'dv': 60}, tracos=[MATILHA, SOL],
  acoes=[A('Adaga', 'Dagger', 4, '1d4+2', 'per', 5, (20, 60)), A('Funda', 'Sling', 4, '1d4+2', 'con', 0, (30, 120)),
         N('Invenção (1/dia cada)', 'Weapon Invention (1/day each)', 'Role d8: frasco de ácido, fogo alquímico, cesto de centopeias, pote de lodo verde, pote de larvas, escorpião na vara, gambá na gaiola ou saco de vespas.', 'Roll d8: acid flask, alchemist fire, centipede basket, green slime pot, rot grub pot, scorpion on a stick, skunk in a cage or wasp nest bag.')])
C('hobgoblin-iron-shadow', 'Hobgoblin Sombra de Ferro', 'Hobgoblin Iron Shadow', 'v', 'M', 'fad', 'ln', 15, ('defesa sem armadura', 'unarmored defense'), '5d8', 32, {'walk': 40}, [14, 16, 15, 14, 15, 11], 2, 12, ('Comum, Goblin', 'Common, Goblin'),
  per='acr5 atl4 fur5', sent={'dv': 60},
  acoes=[multi('Quatro ataques; pode usar o Salto Sombrio uma vez.', 'Four attacks; may use Shadow Jaunt once.'), A('Golpe Desarmado', 'Unarmed Strike', 5, '1d4+3', 'con'), A('Dardo', 'Dart', 5, '1d4+3', 'per', 0, (20, 60)),
         N('Salto Sombrio', 'Shadow Jaunt', 'Na penumbra, teleporta até 9 m para outra penumbra.', 'From dim light, teleports up to 30 ft. to dim light.'),
         N('Magias (CD 12)', 'Spellcasting (DC 12)', 'À vontade: ilusão menor, prestidigitação. 1/dia cada: enfeitiçar pessoa, disfarçar-se, imagem silenciosa.', 'At will: minor illusion, prestidigitation. 1/day each: charm person, disguise self, silent image.')])
C('yuan-ti-broodguard', 'Guarda da Ninhada Yuan-ti', 'Yuan-ti Broodguard', 'v', 'M', 'mon', 'nm', 14, ('armadura natural', 'natural armor'), '7d8', 45, {'walk': 30}, [15, 14, 14, 6, 11, 4], 2, 12, ('Abissal, Comum, Dracônico', 'Abyssal, Common, Draconic'),
  salv={'for': 4, 'des': 4, 'sab': 2}, per='per2', sent={'dv': 60}, imu=('veneno', 'poison'), imc=('enfeitiçado, paralisado, envenenado', 'charmed, paralyzed, poisoned'),
  tracos=[N('Imprudente', 'Reckless', 'Pode ter vantagem nos ataques corpo a corpo do turno; ataques contra ele também têm vantagem.', 'Can gain advantage on melee attacks for the turn; attacks against it gain advantage too.')],
  acoes=[multi('Uma mordida e duas garras.', 'One bite and two claws.'), A('Mordida', 'Bite', 4, '1d8+2', 'per'), A('Garra', 'Claw', 4, '1d6+2', 'cor')])
C('velociraptor', 'Velociraptor', 'Velociraptor', 'v', 'T', 'bes', 's', 13, ('armadura natural', 'natural armor'), '3d4', 10, {'walk': 30}, [6, 14, 13, 4, 12, 6], 0.25, 13, ('nenhum', 'none'),
  per='per3', tracos=[MATILHA],
  acoes=[multi('Uma mordida e uma garra.', 'One bite and one claw.'), A('Mordida', 'Bite', 4, '1d6+2', 'per'), A('Garra', 'Claw', 4, '1d4+2', 'cor')])
C('quetzalcoatlus', 'Quetzalcoatlus', 'Quetzalcoatlus', 'v', 'H', 'bes', 's', 13, ('armadura natural', 'natural armor'), '4d12', 30, {'walk': 10, 'fly': 80}, [15, 13, 13, 2, 10, 5], 2, 12, ('nenhum', 'none'),
  per='per2', tracos=[N('Passagem em Voo', 'Flyby', 'Não provoca ataques de oportunidade ao voar para fora do alcance.', 'Provokes no opportunity attacks when flying out of reach.')],
  acoes=[A('Mordida', 'Bite', 4, '3d6+2', 'per', 10, extra=('Se voou 9 m até o alvo, mais 10 (3d6).', 'If it flew 30 ft. to the target, plus 10 (3d6).'))])
