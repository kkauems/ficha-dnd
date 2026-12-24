# Monstruosidades e ínferos.
NAO_MAGICO = ('contundente, perfurante e cortante de ataques não mágicos', 'bludgeoning, piercing and slashing from nonmagical attacks')
ELEM = ('frio, fogo, elétrico', 'cold, fire, lightning')
C('flind', 'Flind', 'Flind', 'v', 'M', 'cor', 'cm', 16, ('peitoral', 'breastplate'), '15d8', 127, {'walk': 30}, [20, 14, 19, 11, 13, 12], 9, 15, ('Gnoll, Abissal', 'Gnoll, Abyssal'),
  salv={'con': 8, 'sab': 5}, per='itm5 per5', sent={'dv': 60},
  tracos=[N('Aura de Sede de Sangue', 'Aura of Blood Thirst', 'Enquanto o flind puder agir, criaturas com Fúria Sanguinária a até 3 m podem morder como ação bônus.', 'While the flind can act, creatures with Rampage within 10 ft. can bite as a bonus action.')],
  acoes=[multi('Um ataque com cada mangual, ou três com o arco longo.', 'One attack with each flail, or three longbow attacks.'),
         A('Mangual do Caos', 'Flail of Chaos', 9, '1d10+5', 'con', 10, extra=('Resistência de SAB CD 16: se falhar, ataca outra criatura ao acaso com a reação, ou se move sem rumo.', 'DC 16 Wisdom save: on a failure it uses its reaction to attack a random creature, or moves at random.')),
         A('Mangual da Dor', 'Flail of Pain', 9, '1d10+5', 'con', 10, mais=('3d10', 'psi')),
         A('Mangual da Paralisia', 'Flail of Paralysis', 9, '1d10+5', 'con', 10, extra=('Resistência de CON CD 16 ou fica paralisado até o fim do próximo turno.', 'DC 16 Constitution save or paralyzed until the end of its next turn.')),
         A('Arco Longo', 'Longbow', 6, '1d8+2', 'per', 0, (150, 600))])
C('banderhobb', 'Banderhobb', 'Banderhobb', 'v', 'L', 'mon', 'nm', 15, ('armadura natural', 'natural armor'), '8d10', 84, {'walk': 30}, [20, 12, 20, 11, 14, 8], 5, 12, ('entende Comum e o idioma do criador, não fala', "understands Common and its creator's languages, can't speak"),
  per='atl8 fur7', sent={'dv': 120}, imc=('enfeitiçado, amedrontado', 'charmed, frightened'),
  tracos=[N('Ligação Ressonante', 'Resonant Connection', 'Com um pedacinho de uma criatura ou objeto, sabe o caminho mais curto até ele a até 1,5 km.', 'Holding a tiny piece of a creature or object, it knows the most direct route to it within 1 mile.')],
  acoes=[multi('Uma mordida e uma língua; pode trocar um ataque pelo Passo Sombrio.', 'One bite and one tongue; may swap one attack for Shadow Step.'),
         A('Mordida', 'Bite', 8, '3d6+5', 'per', extra=('Criatura Grande ou menor fica agarrada (CD 16) e contida.', 'A Large or smaller target is grappled (escape DC 16) and restrained.')),
         A('Língua', 'Tongue', 8, '3d6', 'nec', 15, extra=('Resistência de FOR CD 16 ou é puxado para até 1,5 m.', 'DC 16 Strength save or pulled within 5 ft.')),
         N('Passo Sombrio', 'Shadow Step', 'Teleporta até 9 m para um espaço em penumbra ou escuridão.', 'Teleports up to 30 ft. to a space in dim light or darkness.'),
         A('Engolir', 'Swallow', 8, '3d6+5', 'per', extra=('Só criatura Média ou menor já agarrada: fica engolida, cega e contida, e sofre 10 (3d6) necrótico no começo de cada turno do banderhobb.', 'A grappled Medium or smaller creature is swallowed, blinded and restrained, taking 10 (3d6) necrotic at the start of each banderhobb turn.'))])
C('barghest', 'Barghest', 'Barghest', 'v', 'L', 'cor', 'nm', 17, ('armadura natural', 'natural armor'), '8d10', 60, {'walk': 60}, [19, 15, 14, 13, 12, 14], 4, 15, ('Abissal, Comum, Goblin, Infernal, telepatia 18 m', 'Abyssal, Common, Goblin, Infernal, telepathy 60 ft.'),
  per='eng4 itm4 per5 fur4', sent={'cega': 60, 'dv': 60}, res=('frio, elétrico; ' + NAO_MAGICO[0], 'cold, lightning; ' + NAO_MAGICO[1]), imu=('ácido, veneno', 'acid, poison'), imc=('envenenado', 'poisoned'),
  tracos=[N('Banimento pelo Fogo', 'Fire Banishment', 'Ao começar o turno em chamas de 3 m ou mais, resistência de CAR CD 15 ou é banido para Gehenna.', 'Starting its turn in flames 10 ft. or larger, DC 15 Charisma save or banished to Gehenna.'),
          N('Alimento de Almas', 'Soul Feeding', 'Devorando um humanoide ou fada que matou há até 10 min, prende a alma por 24 h antes de digeri-la.', 'Eating a fey or humanoid it killed within 10 minutes, it holds the soul for 24 hours before digesting it.')],
  acoes=[multi('Uma mordida e uma garra.', 'One bite and one claw.'), A('Mordida', 'Bite', 6, '2d8+4', 'per'), A('Garra', 'Claw', 6, '1d8+4', 'cor'),
         N('Magias (CD 12)', 'Spellcasting (DC 12)', 'À vontade: levitação, ilusão menor, passos sem pegadas. 1/dia cada: enfeitiçar pessoa, porta dimensional, sugestão.', 'At will: levitate, minor illusion, pass without trace. 1/day each: charm person, dimension door, suggestion.')],
  bonus=[N('Mudar de Forma', 'Change Shape', 'Vira um goblin Pequeno (deslocamento 9 m) ou volta à forma verdadeira.', 'Becomes a Small goblin (speed 30 ft.) or returns to its true form.')])
C('froghemoth', 'Sapo-hemote', 'Froghemoth', 'v', 'H', 'mon', 's', 14, ('armadura natural', 'natural armor'), '14d12', 161, {'walk': 30, 'swim': 30}, [23, 13, 20, 2, 12, 5], 10, 19, ('nenhum', 'none'),
  salv={'con': 9, 'sab': 5}, per='per9 fur5', sent={'dv': 60}, res=('fogo, elétrico', 'fire, lightning'),
  tracos=[N('Anfíbio', 'Amphibious', 'Respira ar e água.', 'Breathes air and water.'),
          N('Sensível a Choque', 'Shock Susceptibility', 'Após dano elétrico, deslocamento pela metade e desvantagem em resistências de DES até o fim do próximo turno.', 'After lightning damage, speed is halved and it has disadvantage on Dexterity saves until the end of its next turn.')],
  acoes=[multi('Uma mordida, dois tentáculos e pode usar a língua.', 'One bite, two tentacles, and it can use its tongue.'),
         A('Mordida', 'Bite', 10, '3d10+6', 'per', extra=('Engole criatura Média ou menor (cega, contida, 10 (3d6) ácido por turno). Cabem duas; 20 de dano de dentro num turno e resistência de CON CD 20 ou cospe todas.', 'Swallows a Medium or smaller creature (blinded, restrained, 10 (3d6) acid per turn). Holds two; 20 damage from inside in one turn forces a DC 20 Constitution save or it regurgitates.')),
         A('Tentáculo', 'Tentacle', 10, '3d8+6', 'con', 20, extra=('Criatura Enorme ou menor fica agarrada (CD 16). Tem quatro tentáculos.', 'A Huge or smaller target is grappled (escape DC 16). It has four tentacles.')),
         N('Língua', 'Tongue', 'Uma criatura Média ou menor a até 6 m faz resistência de FOR CD 18 ou é puxada para até 1,5 m.', 'A Medium or smaller creature within 20 ft. makes a DC 18 Strength save or is pulled within 5 ft.', cd=18, salva='for')])
C('catoblepas', 'Catóblepas', 'Catoblepas', 'v', 'L', 'mon', 's', 14, ('armadura natural', 'natural armor'), '8d10', 84, {'walk': 30}, [19, 12, 21, 3, 14, 8], 5, 15, ('nenhum', 'none'),
  per='per5', sent={'dv': 60},
  tracos=[N('Fedor', 'Stench', 'Quem começar o turno a até 3 m faz resistência de CON CD 16 ou fica envenenado até o próximo turno.', 'Creatures starting their turn within 10 ft. make a DC 16 Constitution save or are poisoned until their next turn.')],
  acoes=[A('Cauda', 'Tail', 7, '5d6+4', 'con', 10, extra=('Resistência de CON CD 16 ou fica atordoado até o próximo turno do catóblepas.', "DC 16 Constitution save or stunned until the start of the catoblepas's next turn.")),
         N('Raio da Morte (Recarga 5–6)', 'Death Ray (Recharge 5–6)', 'Uma criatura a até 9 m faz resistência de CON CD 16: 36 (8d8) necrótico, metade se passar; falhar por 5 ou mais dá 64. Quem cai a 0 PV morre.', 'One creature within 30 ft. makes a DC 16 Constitution save: 36 (8d8) necrotic, half on success; failing by 5 or more deals 64. Reduced to 0 HP, it dies.', cd=16, salva='con', dano='8d8', tipo='nec', rec='5–6')])
C('girallon', 'Girallon', 'Girallon', 'v', 'L', 'mon', 's', 13, ('', ''), '7d10', 59, {'walk': 40, 'climb': 40}, [18, 16, 16, 5, 12, 7], 4, 15, ('nenhum', 'none'),
  per='per5 fur5', sent={'dv': 60},
  acoes=[multi('Uma mordida e quatro garras.', 'One bite and four claws.'), A('Mordida', 'Bite', 6, '1d6+4', 'per'), A('Garra', 'Claw', 6, '1d6+4', 'cor', 10)],
  bonus=[N('Agressivo', 'Aggressive', 'Move-se até seu deslocamento em direção a um inimigo que vê.', 'Moves up to its speed toward a hostile creature it can see.')])
C('trapper', 'Armadilheiro', 'Trapper', 'v', 'L', 'mon', 's', 13, ('armadura natural', 'natural armor'), '8d10', 68, {'walk': 20, 'climb': 20}, [17, 10, 17, 2, 13, 4], 3, 11, ('nenhum', 'none'),
  per='fur2', sent={'cega': 30, 'dv': 60},
  tracos=[N('Aparência Falsa', 'False Appearance', 'Parado, parece parte do chão ou da parede (Investigação CD 18) e tem vantagem na iniciativa.', 'Motionless, it looks like part of the surface (DC 18 Investigation) and has advantage on initiative.'),
          N('Escalar como Aranha', 'Spider Climb', 'Escala paredes e tetos sem testes.', 'Climbs walls and ceilings without checks.')],
  acoes=[N('Sufocar', 'Smother', 'Uma criatura Grande ou menor a até 3 m faz resistência de DES CD 13 ou fica agarrada (CD 14), contida, cega e sem ar; sofre 13 (3d6+3) contundente e 3 (1d6) ácido no começo de cada turno.', 'A Large or smaller creature within 10 ft. makes a DC 13 Dexterity save or is grappled (escape DC 14), restrained, blinded and unable to breathe, taking 13 (3d6+3) bludgeoning and 3 (1d6) acid at the start of each turn.', cd=13, salva='des', dano='3d6+3', tipo='con')])
C('leucrotta', 'Leucrota', 'Leucrotta', 'v', 'L', 'mon', 'cm', 14, ('armadura natural', 'natural armor'), '9d10', 67, {'walk': 50}, [18, 14, 15, 9, 12, 6], 3, 15, ('Abissal, Gnoll', 'Abyssal, Gnoll'),
  per='eng2 per5', sent={'dv': 60},
  tracos=[N('Mimetismo', 'Mimicry', 'Imita sons de animais e vozes (Intuição CD 14 descobre).', 'Mimics beast sounds and voices (DC 14 Insight reveals it).'),
          N('Fedor', 'Stench', 'Quem começar o turno a até 1,5 m faz resistência de CON CD 12 ou fica envenenado até o próximo turno.', 'Creatures starting their turn within 5 ft. make a DC 12 Constitution save or are poisoned until their next turn.')],
  acoes=[multi('Uma mordida e um casco.', 'One bite and one hooves attack.'), A('Mordida', 'Bite', 6, '1d8+4', 'per', extra=('No crítico, rola os dados de dano três vezes.', 'On a critical hit, roll the damage dice three times.')), A('Cascos', 'Hooves', 6, '2d6+4', 'con')],
  bonus=[N('Coice e Fuga', 'Kicking Retreat', 'Logo depois de atacar com os cascos, desengaja.', 'Right after a hooves attack, it disengages.')])
C('xvart', 'Xvart', 'Xvart', 'v', 'S', 'mon', 'cm', 13, ('couro', 'leather armor'), '2d6', 7, {'walk': 30}, [8, 14, 10, 8, 7, 7], 0.125, 8, ('Abissal', 'Abyssal'),
  per='fur4', sent={'dv': 30},
  tracos=[N('Língua de Raxivort', "Raxivort's Tongue", 'Conversa com morcegos e ratos, inclusive gigantes.', 'Can talk with bats and rats, including giant ones.')],
  acoes=[A('Espada Curta', 'Shortsword', 4, '1d6+2', 'per', extra=('Com um aliado perto do alvo, pode empurrá-lo 1,5 m.', 'With an ally near the target, it can push it 5 ft.')), A('Funda', 'Sling', 4, '1d4+2', 'con', 0, (30, 120))],
  bonus=[N('Astúcia Baixa', 'Low Cunning', 'Desengaja.', 'Takes the Disengage action.')])
C('kraken-priest', 'Sacerdote do Kraken', 'Kraken Priest', 'v', 'M', 'mon', 'cm', 15, ('armadura natural', 'natural armor'), '10d8', 75, {'walk': 30, 'swim': 30}, [12, 10, 16, 10, 15, 14], 5, 15, ('dois quaisquer', 'any two'),
  per='per5',
  tracos=[N('Anfíbio', 'Amphibious', 'Respira ar e água.', 'Breathes air and water.')],
  acoes=[multi('Dois ataques: Toque Trovejante ou Raio de Trovão.', 'Two attacks: Thunderous Touch or Thunderbolt.'),
         A('Toque Trovejante', 'Thunderous Touch', 5, '5d10', 'tro'),
         A('Raio de Trovão', 'Thunderbolt', 5, '2d10', 'ele', 0, (60, 60), mais=('2d10', 'tro'), extra=('O alvo cai.', 'The target is knocked prone.')),
         N('Voz do Kraken (recarga após descanso)', 'Voice of the Kraken (recharges after a rest)', 'Quem ele escolher e ouvir a até 90 m faz resistência de SAB CD 14 ou fica amedrontado por 1 min.', 'Chosen creatures that hear it within 300 ft. make a DC 14 Wisdom save or are frightened for 1 minute.', cd=14, salva='sab'),
         N('Magias (CD 13)', 'Spellcasting (DC 13)', 'À vontade: comando, criar ou destruir água. 3/dia cada: controlar a água, escuridão, respirar na água, andar na água. 1/dia: tentáculos negros de Evard.', "At will: command, create or destroy water. 3/day each: control water, darkness, water breathing, water walk. 1/day: Evard's black tentacles.")])
