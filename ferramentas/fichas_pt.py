"""Nomes em português usados por gerar_fichas.py (traços, ações, idiomas, sentidos), traduzidos para esta ficha."""

TRACOS = {
    'Amphibious': 'Anfíbio', 'Mucous Cloud': 'Nuvem de Muco', 'Probing Telepathy': 'Telepatia Sondadora',
    'Legendary Resistance': 'Resistência Lendária', 'Ice Walk': 'Andar no Gelo', 'Air Form': 'Forma de Ar', 'Inscrutable': 'Inescrutável',
    'Magic Weapons': 'Armas Mágicas', 'Antimagic Susceptibility': 'Vulnerável a Antimagia', 'False Appearance': 'Aparência Falsa',
    'Magic Resistance': 'Resistência à Magia', 'Assassinate': 'Assassinar', 'Evasion': 'Evasão', 'Sneak Attack (1/Turn)': 'Ataque Furtivo (1/turno)',
    'Heated Body': 'Corpo Aquecido', 'Heated Weapons': 'Armas Aquecidas', 'Illumination': 'Iluminação', 'Pack Tactics': 'Táticas de Matilha',
    'Keen Smell': 'Olfato Aguçado', 'Death Throes': 'Estertor', 'Fire Aura': 'Aura de Fogo', 'Barbed Hide': 'Couro Farpado',
    "Devil's Sight": 'Visão do Diabo', 'Petrifying Gaze': 'Olhar Petrificante', 'Echolocation': 'Ecolocalização', 'Keen Hearing': 'Audição Aguçada',
    'Steadfast': 'Inabalável', 'Reckless': 'Imprudente', 'Amorphous': 'Amorfo', 'Corrosive Form': 'Forma Corrosiva', 'Spider Climb': 'Escalada de Aranha',
    'Keen Hearing and Smell': 'Audição e Olfato Aguçados', 'Keen Sight': 'Visão Aguçada', 'Charge': 'Investida', 'Relentless': 'Implacável',
    'Brute': 'Bruto', 'Surprise Attack': 'Ataque Surpresa', 'Standing Leap': 'Salto Parado', 'Sense Magic': 'Sentir Magia',
    'Acid Absorption': 'Absorver Ácido', 'Berserk': 'Fúria', 'Immutable Form': 'Forma Imutável', 'Damage Transfer': 'Transferir Dano',
    'Light Sensitivity': 'Sensível à Luz', 'Shielded Mind': 'Mente Protegida', 'Hold Breath': 'Prender a Respiração', 'Dark Devotion': 'Devoção Sombria',
    'Two-Headed': 'Duas Cabeças', 'Two Heads': 'Duas Cabeças', 'Stone Camouflage': 'Camuflagem na Pedra', 'Gnome Cunning': 'Esperteza Gnômica',
    'Angelic Weapons': 'Armas Angelicais', 'Elemental Demise': 'Fim Elemental', 'Shapechanger': 'Metamorfo', 'Ambusher': 'Emboscador',
    'Fey Ancestry': 'Ancestral Feérico', 'Sunlight Sensitivity': 'Sensível à Luz do Sol', 'Web Walker': 'Andar em Teias',
    'Speak with Beasts and Plants': 'Falar com Bestas e Plantas', 'Tree Stride': 'Passo pelas Árvores', 'Duergar Resilience': 'Resistência Duergar',
    'Death Burst': 'Explosão ao Morrer', 'Earth Glide': 'Deslizar na Terra', 'Siege Monster': 'Monstro de Cerco', 'Trampling Charge': 'Investida Atropeladora',
    'Hellish Weapons': 'Armas Infernais', 'Web Sense': 'Sentir a Teia', 'Wakeful': 'Vigilante', 'Fire Form': 'Forma de Fogo',
    'Water Susceptibility': 'Vulnerável à Água', 'Aversion of Fire': 'Aversão ao Fogo', 'Lightning Absorption': 'Absorver Raios', 'Flyby': 'Voo Rasante',
    'Ooze Cube': 'Cubo de Limo', 'Transparent': 'Transparente', 'Stench': 'Fedor', 'Turn Defiance': 'Desafiar o Afastamento',
    'Ethereal Sight': 'Visão Etérea', 'Incorporeal Movement': 'Movimento Incorpóreo', 'Sure-Footed': 'Passo Firme', 'Rampage': 'Frenesi',
    'Underwater Camouflage': 'Camuflagem na Água', 'Water Breathing': 'Respirar na Água', 'Keen Hearing and Sight': 'Audição e Visão Aguçadas',
    'Blood Frenzy': 'Frenesi de Sangue', 'Keen Sight and Smell': 'Visão e Olfato Aguçados', 'Aberrant Ground': 'Chão Aberrante', 'Gibbering': 'Balbucio',
    'Brave': 'Corajoso', 'Nimble Escape': 'Fuga Ágil', 'Corrode Metal': 'Corroer Metal', 'Mimicry': 'Mimetismo', 'Blind Senses': 'Sentidos Cegos',
    'Rejuvenation': 'Rejuvenescer', 'Martial Advantage': 'Vantagem Marcial', 'Telepathic Bond': 'Vínculo Telepático', 'Multiple Heads': 'Várias Cabeças',
    'Reactive Heads': 'Cabeças Reativas', 'Invisibility': 'Invisibilidade', 'Faultless Tracker': 'Rastreador Infalível', 'Fire Absorption': 'Absorver Fogo',
    'Freedom of Movement': 'Movimento Livre', 'Hellish Rejuvenation': 'Rejuvenescer no Inferno', 'Turn Resistance': 'Resistência a Afastamento',
    'Pounce': 'Bote', 'Running Leap': 'Salto com Corrida', 'Ignited Illumination': 'Corpo em Chamas', 'Tail Spike Regrowth': 'Espinhos que Renascem',
    'Reactive': 'Reativo', 'Adhesive (Object Form Only)': 'Adesivo (só na forma de objeto)', 'False Appearance (Object Form Only)': 'Aparência Falsa (só na forma de objeto)',
    'Grappler': 'Agarrador', 'Labyrinthine Recall': 'Memória de Labirinto', 'Beast of Burden': 'Besta de Carga', 'Night Hag Items': 'Itens da Bruxa Noturna',
    'Confer Fire Resistance': 'Dar Resistência a Fogo', 'Undead Fortitude': 'Fortitude de Morto-Vivo', 'Regeneration': 'Regeneração', 'Aggressive': 'Agressivo',
    'Limited Telepathy': 'Telepatia Limitada', 'Ethereal Jaunt': 'Passagem Etérea', 'Fear Aura': 'Aura de Medo', 'Divine Awareness': 'Percepção Divina',
    'Divine Eminence': 'Eminência Divina', 'Keen Senses': 'Sentidos Aguçados', 'Tunneler': 'Escavador de Túneis', 'Limited Magic Immunity': 'Imunidade Limitada a Magia',
    'Grasping Tendrils': 'Gavinhas Agarradoras', 'Iron Scent': 'Farejar Ferro', 'Rust Metal': 'Enferrujar Metal', 'Limited Amphibiousness': 'Anfíbio Limitado',
    'Shark Telepathy': 'Telepatia com Tubarões', 'Horrific Appearance': 'Aparência Horrenda', 'Shadow Stealth': 'Furtividade nas Sombras',
    'Sunlight Weakness': 'Fraqueza à Luz do Sol', 'Bound': 'Ligado', 'Spell Storing': 'Guardar Magia', 'Cunning Action': 'Ação Ardilosa', 'Swarm': 'Enxame',
    'Reflective Carapace': 'Carapaça Refletora', 'Misty Escape': 'Fuga em Névoa', 'Vampire Weaknesses': 'Fraquezas de Vampiro', 'Water Form': 'Forma de Água',
    'Freeze': 'Congelar', 'Charge (Boar or Hybrid Form Only)': 'Investida (só na forma de javali ou híbrida)', 'Consume Life': 'Consumir Vida',
    'Ephemeral': 'Efêmero', 'Variable Illumination': 'Luz Variável', 'Snow Camouflage': 'Camuflagem na Neve', 'Treasure Sense': 'Farejar Tesouro',
    'Multiattack': 'Ataque Múltiplo', 'Breath Weapons': 'Sopros', 'Whirlwind': 'Redemoinho', 'Change Shape': 'Mudar de Forma', 'Roar': 'Rugido',
    'Teleport': 'Teletransporte', 'Deadly Leap': 'Salto Mortal', 'Animate Chains': 'Animar Correntes', 'Haste': 'Velocidade', 'Phantasms': 'Fantasmas',
    'Darkness Aura': 'Aura de Escuridão', 'Healing Touch': 'Toque de Cura', 'Read Thoughts': 'Ler Pensamentos', 'Enlarge': 'Aumentar',
    'Etherealness': 'Forma Etérea', 'Illusory Appearance': 'Aparência Ilusória', 'Invisible Passage': 'Passagem Invisível', 'Luring Song': 'Canção Sedutora',
    'Wall of Ice': 'Parede de Gelo', 'Leadership': 'Liderança', 'Fling': 'Arremessar', 'Nightmare Haunting': 'Assombração em Pesadelo',
    'Ethereal Stride': 'Passo Etéreo', 'Reel': 'Puxar', 'Antennae': 'Antenas', 'Flying Sword': 'Espada Voadora', 'Animate Trees': 'Animar Árvores',
    'Children of the Night': 'Filhos da Noite', 'Create Specter': 'Criar Espectro', 'Parry': 'Aparar', 'Split': 'Dividir', 'Unnerving Mask': 'Máscara Perturbadora',
    'Shield': 'Escudo', 'Shriek': 'Guincho', 'Rock Catching': 'Pegar Pedras', 'Detect': 'Detectar', 'Tail Swipe': 'Golpe de Cauda',
    'Psychic Drain': 'Drenar Mente', 'Tail Attack': 'Ataque de Cauda', 'Wing Attack': 'Ataque de Asas', 'Claw Attack': 'Ataque de Garra',
    'Cast a Spell': 'Conjurar uma Magia', 'Tentacle Attack or Fling': 'Tentáculo ou Arremessar', 'Cantrip': 'Truque', 'Frightening Gaze': 'Olhar Assustador',
    'Disrupt Life': 'Perturbar a Vida', 'Attack': 'Ataque', 'Blinding Dust': 'Poeira Cegante', 'Blasphemous Word': 'Palavra Blasfema',
    'Channel Negative Energy': 'Canalizar Energia Negativa', 'Whirlwind of Sand': 'Redemoinho de Areia', 'Searing Burst': 'Explosão Abrasadora',
    'Blinding Gaze': 'Olhar Cegante', 'Move': 'Mover', 'Chomp': 'Abocanhar', 'Shimmering Shield': 'Escudo Cintilante', 'Heal Self': 'Curar a Si',
}

# Nomes curtos ("o golem", "a aranha"): a primeira palavra do nome, menos estes, que ficam inteiros ou mudam.
CURTOS = {'Povo do Mar': 'povo do mar', 'Senhor Múmia': 'senhor múmia', 'Cria Vampírica': 'cria vampírica',
          'Monstro da Ferrugem': 'monstro da ferrugem', 'Súcubo/Íncubo': 'corruptor'}
FEMININOS = set('''águia aparição aranha androesfinge armadura árvore bocarra bruxa centopeia cobra cocatriz coruja cria doninha dríade erínia espada
estirge gárgula geleia ginoesfinge górgona harpia hidra hiena lâmia mantícora marilith medusa mula múmia naga orca pantera piranha quimera roca
salamandra serpe sombra tartaruga-dragão vespa'''.split())

SUBTIPOS = {'any race': 'qualquer raça', 'human': 'humano', 'devil': 'diabo', 'demon': 'demônio', 'shapechanger': 'metamorfo', 'goblinoid': 'goblinoide',
            'titan': 'titã', 'gnome': 'gnomo', 'elf': 'elfo', 'dwarf': 'anão', 'lizardfolk': 'povo-lagarto', 'merfolk': 'povo do mar'}
TENDENCIAS = {
    'unaligned': 'sem tendência', 'chaotic evil': 'caótico e mau', 'lawful evil': 'leal e mau', 'neutral evil': 'neutro e mau', 'neutral': 'neutro',
    'lawful good': 'leal e bom', 'any alignment': 'qualquer tendência', 'chaotic good': 'caótico e bom', 'neutral good': 'neutro e bom',
    'any non-good alignment': 'qualquer tendência que não seja boa', 'lawful neutral': 'leal e neutro', 'chaotic neutral': 'caótico e neutro',
    'any non-lawful alignment': 'qualquer tendência que não seja leal', 'any chaotic alignment': 'qualquer tendência caótica',
    'neutral good (50%) or neutral evil (50%)': 'neutro e bom (50%) ou neutro e mau (50%)', 'any evil alignment': 'qualquer tendência má',
}
ARMADURAS = {'Leather Armor': 'armadura de couro', 'Hide Armor': 'gibão de peles', 'Shield': 'escudo', 'Splint Armor': 'cota de talas', 'Breastplate': 'peitoral',
             'Scale Mail': 'cota de escamas', 'Plate Armor': 'armadura de placas', 'Studded Leather Armor': 'armadura de couro batido',
             'Chain Shirt': 'camisão de malha', 'Chain Mail': 'cota de malha', 'Mage Armor': 'armadura arcana', 'Barkskin': 'pele de árvore', 'Prone': 'caído',
             'patchwork armor': 'armadura remendada', 'armor scraps': 'restos de armadura', 'barding scraps': 'restos de armadura de montaria'}
MOVES = {'walk': '', 'burrow': 'escavação', 'climb': 'escalada', 'fly': 'voo', 'swim': 'natação'}
SENTIDOS = {'blindsight': 'percepção às cegas', 'darkvision': 'visão no escuro', 'tremorsense': 'sentido sísmico', 'truesight': 'visão verdadeira'}
PERICIAS = {'Perception': 'Percepção', 'Stealth': 'Furtividade', 'Deception': 'Enganação', 'Insight': 'Intuição', 'Persuasion': 'Persuasão', 'History': 'História',
            'Arcana': 'Arcanismo', 'Athletics': 'Atletismo', 'Religion': 'Religião', 'Survival': 'Sobrevivência', 'Medicine': 'Medicina',
            'Intimidation': 'Intimidação', 'Investigation': 'Investigação', 'Nature': 'Natureza', 'Acrobatics': 'Acrobacia', 'Performance': 'Atuação'}
CONDICOES = {'Frightened': 'amedrontado', 'Blinded': 'cego', 'Exhaustion': 'exaustão', 'Poisoned': 'envenenado', 'Charmed': 'enfeitiçado', 'Paralyzed': 'paralisado',
             'Restrained': 'contido', 'Deafened': 'surdo', 'Stunned': 'atordoado', 'Unconscious': 'inconsciente', 'Petrified': 'petrificado', 'Grappled': 'agarrado', 'Prone': 'caído'}
FISICO = 'contundente, perfurante e cortante de ataques não mágicos'
DEFESAS = {
    'bludgeoning, piercing, and slashing from nonmagical weapons': FISICO,
    "bludgeoning, piercing, and slashing from nonmagical weapons that aren't silvered": FISICO + ' que não sejam de prata',
    "bludgeoning, piercing, and slashing from nonmagical weapons that aren't adamantine": FISICO + ' que não sejam de adamante',
    'bludgeoning, piercing, and slashing from nonmagical attacks (from stoneskin)': FISICO + ' (pela magia pele de pedra)',
    'damage from spells': 'dano de magias', 'piercing from magic weapons wielded by good creatures': 'perfurante de armas mágicas empunhadas por criaturas boas',
    "piercing and slashing from nonmagical weapons that aren't adamantine": 'perfurante e cortante de ataques não mágicos que não sejam de adamante',
}
IDIOMAS = {
    'Abyssal': 'Abissal', 'Aquan': 'Aquan', 'Auran': 'Auran', 'Celestial': 'Celestial', 'Common': 'Comum', 'Deep Speech': 'Dialeto Profundo', 'Draconic': 'Dracônico',
    'Druidic': 'Druídico', 'Dwarvish': 'Anão', 'Elvish': 'Élfico', 'Giant': 'Gigante', 'Gnoll': 'Gnoll', 'Gnomish': 'Gnômico', 'Goblin': 'Goblin', 'Ignan': 'Ignan',
    'Infernal': 'Infernal', 'infernal': 'Infernal', 'Orc': 'Orc', 'Otyugh': 'Otyugh', 'Primordial': 'Primordial', 'Sahuagin': 'Sahuagin', 'Sphinx': 'Esfinge', 'Sylvan': 'Silvestre',
    'Terran': 'Terran', 'Undercommon': 'Subcomum', 'Winter Wolf': 'Lobo Invernal', 'Worg': 'Worg', 'Giant Eagle': 'Águia Gigante', 'Giant Elk': 'Alce Gigante',
    'Giant Owl': 'Coruja Gigante', 'Blink Dog': 'Cão Cintilante', 'all': 'todos',
}
IDIOMAS_FRASES = {  # trechos inteiros, trocados antes dos nomes
    "telepathy 60 ft. (works only with creatures that understand Abyssal)": 'telepatia 18 m (só com criaturas que entendam Abissal)',
    "Common (can't speak in boar form)": 'Comum (não fala na forma de javali)',
    'Common plus up to five other languages': 'Comum e até mais cinco idiomas', 'Druidic plus any two languages': 'Druídico e mais dois idiomas quaisquer',
    "Thieves' cant plus any two languages": 'Gíria de ladrões e mais dois idiomas quaisquer', 'any one language (usually Common)': 'um idioma qualquer (em geral Comum)',
    'any one language': 'um idioma qualquer', 'any two languages': 'dois idiomas quaisquer', 'any four languages': 'quatro idiomas quaisquer', 'any six languages': 'seis idiomas quaisquer',
    'any languages it knew in life': 'os idiomas que sabia em vida', 'the languages it knew in life': 'os idiomas que sabia em vida', 'one language known by its creator': 'um idioma do criador',
    "understands all languages it knew in life but can't speak": 'entende os idiomas que sabia em vida, mas não fala',
    "understands all languages it spoke in life but can't speak": 'entende os idiomas que falava em vida, mas não fala',
    "understands commands given in any language but can't speak": 'entende ordens em qualquer idioma, mas não fala',
    "understands the languages of its creator but can't speak": 'entende os idiomas do criador, mas não fala',
}
COMPONENTES = {('V', 'S'): 'Sem componentes materiais.', ('V',): 'Só componentes verbais.', (): 'Sem componentes.'}
NOTAS_MAGIA = {
    'Cast on self before combat': 'já conjurada em si antes do combate', 'Fire Elemental only': 'só elemental do fogo', 'Self Only': 'só em si', 'Self only': 'só em si',
    'Can create wine instead of water': 'pode criar vinho em vez de água', 'Air Elemental Only': 'só elemental do ar', 'Any Humanoid Form': 'qualquer forma humanoide',
}
