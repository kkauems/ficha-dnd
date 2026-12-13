import re

BASE = {
"Ability Score Improvement":"Aumento no Valor de Atributo","Action Surge":"Surto de Ação","Arcane Recovery":"Recuperação Arcana",
"Arcane Tradition":"Tradição Arcana","Arcane Tradition feature":"Característica da Tradição Arcana","Archdruid":"Arquidruida",
"Aura improvements":"Melhoria das Auras","Aura of Courage":"Aura de Coragem","Aura of Protection":"Aura de Proteção",
"Bard College":"Colégio de Bardo","Bard College feature":"Característica do Colégio de Bardo","Bardic Inspiration":"Inspiração de Bardo",
"Beast Spells":"Magias Bestiais","Blindsense":"Sentido Cego","Brutal Critical":"Crítico Brutal","Channel Divinity":"Canalizar Divindade",
"Channel Divinity: Turn Undead":"Canalizar Divindade: Expulsar Mortos-Vivos","Cleansing Touch":"Toque Purificador","Countercharm":"Contraencanto",
"Cunning Action":"Ação Ardilosa","Danger Sense":"Sentido de Perigo","Deflect Missiles":"Defletir Projéteis","Destroy Undead":"Destruir Mortos-Vivos",
"Diamond Soul":"Alma de Diamante","Divine Domain":"Domínio Divino","Divine Domain feature":"Característica do Domínio Divino",
"Divine Health":"Saúde Divina","Divine Intervention":"Intervenção Divina","Divine Intervention Improvement":"Intervenção Divina Aprimorada",
"Divine Sense":"Sentido Divino","Divine Smite":"Destruição Divina","Domain Spells":"Magias de Domínio","Druid Circle":"Círculo Druídico",
"Druid Circle feature":"Característica do Círculo Druídico","Druidic":"Druídico","Eldritch Invocations":"Invocações Místicas",
"Eldritch Master":"Mestre Místico","Elusive":"Elusivo","Empty Body":"Corpo Vazio","Evasion":"Evasão","Expertise":"Especialização",
"Extra Attack":"Ataque Extra","Fast Movement":"Movimento Rápido","Favored Enemy":"Inimigo Favorito","Feral Instinct":"Instinto Selvagem",
"Feral Senses":"Sentidos Selvagens","Fighting Style":"Estilo de Luta","Flexible Casting: Converting Spell Slot":"Conjuração Flexível: Converter Espaço de Magia",
"Flexible Casting: Creating Spell Slots":"Conjuração Flexível: Criar Espaços de Magia","Flurry of Blows":"Rajada de Golpes",
"Foe Slayer":"Exterminador de Inimigos","Font of Inspiration":"Fonte de Inspiração","Font of Magic":"Fonte de Magia",
"Hide in Plain Sight":"Camuflagem Natural","Improved Divine Smite":"Destruição Divina Aprimorada","Indomitable":"Indomável",
"Indomitable Might":"Poder Indomável","Jack of All Trades":"Versatilidade","Ki":"Ki","Ki Empowered Strikes":"Golpes de Ki",
"Land's Stride":"Caminhar pela Terra","Lay on Hands":"Cura pelas Mãos","Magical Secrets":"Segredos Mágicos",
"Martial Archetype":"Arquétipo Marcial","Martial Archetype feature":"Característica do Arquétipo Marcial","Martial Arts":"Artes Marciais",
"Metamagic":"Metamágica","Monastic Tradition":"Tradição Monástica","Monastic Tradition feature":"Característica da Tradição Monástica",
"Mystic Arcanum":"Arcana Mística","Natural Explorer":"Explorador Natural","Oath Spells":"Magias de Juramento",
"Otherworldly Patron":"Patrono Transcendental","Otherworldly Patron feature":"Característica do Patrono Transcendental",
"Pact Boon":"Dádiva do Pacto","Pact Magic":"Magia de Pacto","Path feature":"Característica do Caminho","Patient Defense":"Defesa Paciente",
"Perfect Self":"Auto Aperfeiçoamento","Persistent Rage":"Fúria Persistente","Primal Champion":"Campeão Primitivo","Primal Path":"Caminho Primitivo",
"Primeval Awareness":"Consciência Primitiva","Purity of Body":"Pureza Corporal","Rage":"Fúria","Ranger Archetype":"Arquétipo de Patrulheiro",
"Ranger Archetype feature":"Característica do Arquétipo de Patrulheiro","Reckless Attack":"Ataque Descuidado","Relentless Rage":"Fúria Implacável",
"Reliable Talent":"Talento Confiável","Roguish Archetype":"Arquétipo de Ladino","Roguish Archetype feature":"Característica do Arquétipo de Ladino",
"Sacred Oath":"Juramento Sagrado","Sacred Oath feature":"Característica do Juramento Sagrado","Second Wind":"Retomar o Fôlego",
"Signature Spell":"Assinatura Mágica","Slippery Mind":"Mente Escorregadia","Slow Fall":"Queda Lenta","Sneak Attack":"Ataque Furtivo",
"Song of Rest":"Canção do Descanso","Sorcerous Origin":"Origem de Feitiçaria","Sorcerous Origin feature":"Característica da Origem de Feitiçaria",
"Sorcerous Restoration":"Restauração Mística","Spell Mastery":"Domínio de Magia","Spellcasting":"Conjuração",
"Step of the Wind":"Passo do Vento","Stillness of Mind":"Mente Tranquila","Stroke of Luck":"Golpe de Sorte","Stunning Strike":"Ataque Atordoante",
"Superior Inspiration":"Inspiração Superior","Thieves' Cant":"Gíria de Ladrão","Timeless Body":"Corpo Atemporal",
"Tongue of the Sun and Moon":"Idioma do Sol e da Lua","Unarmored Defense":"Defesa sem Armadura","Unarmored Movement":"Movimento sem Armadura",
"Uncanny Dodge":"Esquiva Sobrenatural","Vanish":"Desaparecer","Wild Shape":"Forma Selvagem",
}

PARENTESES = {
"1 use":"1 uso","2 uses":"2 usos","3 uses":"3 usos","1 die":"1 dado","2 dice":"2 dados","3 dice":"3 dados",
"1/rest":"1/descanso","2/rest":"2/descanso","3/rest":"3/descanso","2":"2","3":"3",
"1 type":"1 tipo","2 types":"2 tipos","3 enemies":"3 inimigos",
"1 terrain type":"1 tipo de terreno","2 terrain types":"2 tipos de terreno","3 terrain types":"3 tipos de terreno",
"6th level":"6º nível","7th level":"7º nível","8th level":"8º nível","9th level":"9º nível",
"CR 1 or below":"ND 1 ou menor","CR 1/2 or below":"ND 1/2 ou menor","CR 2 or below":"ND 2 ou menor",
"CR 3 or below":"ND 3 ou menor","CR 4 or below":"ND 4 ou menor",
"CR 1/2 or below, no flying speed":"ND 1/2 ou menor, sem voo",
"CR 1/4 or below, no flying or swim speed":"ND 1/4 ou menor, sem voo ou natação",
"d6":"d6","d8":"d8","d10":"d10","d12":"d12",
}

def traduzir(nome):
    if nome.startswith("Spellcasting: "):
        return "Conjuração"
    m = re.match(r"^(.*?) \((.*)\)$", nome)
    if m:
        base, par = m.group(1), m.group(2)
        return f"{BASE[base]} ({PARENTESES[par]})"
    return BASE[nome]
