// English version of the quick guide (same ids and order as SECOES in guia.js).
import { ic } from './icones.js';

export const SECOES = [
  ['comeco', 'How the game works', `
    <p>One player is the <b>Dungeon Master</b> (DM): they describe the world, play the other characters and decide what happens. Each of the other players controls one character.</p>
    <p>The game is a conversation in three steps:</p>
    <ol>
      <li>The DM describes the scene.</li>
      <li>You say what your character wants to do.</li>
      <li>If the outcome is uncertain, the DM asks for a die roll and narrates what happens.</li>
    </ol>
    <p>There is no "winning". The goal is to tell a good story together, and you can try anything that makes sense.</p>`],

  ['dados', 'The dice', `
    <p>The game uses seven dice: d4, d6, d8, d10, d12, d20 and the d100 (two d10s, one for tens and one for ones). The number tells how many faces the die has.</p>
    <p><b>2d6+3</b> means: roll two 6-sided dice, add the results and add 3.</p>
    <p>The <b>d20</b> is the main die: it decides whether your attacks hit and your checks succeed. The others are mostly for damage and healing.</p>
    <p class="dica">In the app, tap the ${ic('dado')} next to skills, saving throws, initiative and attacks to roll. Prefer your own dice? Pick “Type my dice” and the app adds the rest.</p>`],

  ['testes', 'Checks: d20 + modifier', `
    <p>Almost everything works like this: roll <b>1d20</b>, add the modifier and compare with a target number.</p>
    <ul>
      <li><b>Ability or skill check</b>: to try something hard, like climbing (Athletics), lying (Deception) or searching for a trap (Investigation). The target is the <b>DC</b> (Difficulty Class).</li>
      <li><b>Saving throw</b>: to avoid something bad, like a poison (Constitution), a fireball (Dexterity) or a charm (Wisdom).</li>
      <li><b>Attack roll</b>: to hit an enemy. The target is their <b>AC</b> (Armor Class).</li>
    </ul>
    <p>If the result equals or beats the target, you succeed.</p>
    <table class="guia-tabela">
      <tr><th>DC</th><th>Difficulty</th></tr>
      <tr><td>5</td><td>Very easy</td></tr><tr><td>10</td><td>Easy</td></tr>
      <tr><td>15</td><td>Medium</td></tr><tr><td>20</td><td>Hard</td></tr>
      <tr><td>25</td><td>Very hard</td></tr><tr><td>30</td><td>Nearly impossible</td></tr>
    </table>`],

  ['vantagem', 'Advantage and disadvantage', `
    <p><b>Advantage</b>: roll two d20s and use the <b>higher</b>. It comes from good conditions, like attacking a prone enemy next to you or getting help from an ally.</p>
    <p><b>Disadvantage</b>: roll two d20s and use the <b>lower</b>. It comes from bad conditions, like attacking in the dark or being poisoned.</p>
    <p>If you have both, they cancel out and you roll a single d20, however many sources of each you have.</p>`],

  ['atributos', 'The six abilities', `
    <ul>
      <li><b>Strength (STR)</b>: muscle. For heavy weapon attacks, Athletics and carrying weight.</li>
      <li><b>Dexterity (DEX)</b>: agility and reflexes. For bows, light weapons, AC without heavy armor, initiative, Stealth and Acrobatics.</li>
      <li><b>Constitution (CON)</b>: health and stamina. Raises HP and helps keep concentration on spells.</li>
      <li><b>Intelligence (INT)</b>: reasoning and memory. For Arcana, History and Investigation. It is the wizard's spellcasting ability.</li>
      <li><b>Wisdom (WIS)</b>: perception and intuition. For Perception, Insight and Survival. It is the spellcasting ability of clerics, druids and rangers.</li>
      <li><b>Charisma (CHA)</b>: presence and personality. For Persuasion, Deception and Intimidation. It is the spellcasting ability of bards, warlocks, sorcerers and paladins.</li>
    </ul>
    <p>What you add to rolls is the <b>modifier</b>, not the score. A score of 10 gives +0, 12 gives +1, 14 gives +2, 8 gives −1, and so on. The app does the math for you.</p>`],

  ['proficiencia', 'Proficiency', `
    <p>Proficiency is what your character has trained in: certain skills, weapons, armor, tools and two saving throws.</p>
    <p>When you are proficient, you add your <b>proficiency bonus</b> to the roll. It is +2 at 1st level and rises to +6 by 20th.</p>
    <p><b>Expertise</b> (rogues and bards) doubles that bonus in a skill.</p>`],

  ['combate', 'Combat, step by step', `
    <ol>
      <li>Everyone rolls <b>initiative</b> (d20 + DEX). Turns go from highest to lowest.</li>
      <li>Each round lasts about 6 seconds in the game.</li>
      <li>On your turn you can do, in any order:
        <ul>
          <li><b>Movement</b> up to your speed (usually 30 ft.), which you can split before and after your action.</li>
          <li><b>One action</b>: Attack, Cast a Spell, Dash (move twice as far), Disengage (leave without being attacked), Dodge (attacks against you have disadvantage), Help, Hide, Ready a reaction, Use an Object.</li>
          <li><b>One bonus action</b>, only if a feature or spell gives you one.</li>
          <li>One simple interaction with an object, like drawing your sword or opening a door.</li>
        </ul>
      </li>
      <li><b>Reaction</b>: one per round, even outside your turn. The most common is the <b>opportunity attack</b>, when an enemy leaves your reach.</li>
    </ol>
    <p class="dica">Saying a short sentence is free, even outside your turn.</p>`],

  ['ataque', 'Attacking and dealing damage', `
    <ol>
      <li>Roll d20 + your attack bonus. If the result equals or beats the target's AC, you hit.</li>
      <li>On a hit, roll the weapon's or spell's damage dice and add the modifier.</li>
    </ol>
    <p>A <b>natural 20</b> on the d20 is a <b>critical hit</b>: roll the damage dice twice (the modifier counts only once). A <b>natural 1</b> always misses.</p>
    <p>Some spells don't use an attack roll. With those, the target makes a <b>saving throw</b> against your spell save DC.</p>`],

  ['pv', 'Hit points and death', `
    <p><b>HP</b> measure how much you can take before going down. Damage removes HP and healing restores them, up to your maximum.</p>
    <p><b>Temporary HP</b> are an extra shield: damage takes them first. They don't stack and vanish on a rest.</p>
    <p>At <b>0 HP</b> you fall unconscious and, at the start of each of your turns, make a <b>death saving throw</b> (a plain d20):</p>
    <ul>
      <li>10 or higher is a success, 9 or lower a failure.</li>
      <li>Three successes: you are stable. Three failures: the character dies.</li>
      <li>Natural 20: you are back with 1 HP. Natural 1: counts as two failures.</li>
      <li>Taking damage at 0 HP counts as one failure (a critical counts as two).</li>
      <li>Any healing gets you up right away.</li>
    </ul>`],

  ['descanso', 'Rests', `
    <p><b>Short rest</b> (1 hour): you can spend <b>Hit Dice</b> to regain HP. For each die, roll it and add your CON. Some features come back here, like the warlock's pact magic and the monk's ki.</p>
    <p><b>Long rest</b> (8 hours, once a day): you regain all HP, all spell slots and half your Hit Dice.</p>
    <p class="dica">Use the rest buttons in Adventure → Table: the app does the math.</p>`],

  ['magia', 'Spells', `
    <ul>
      <li><b>Cantrips</b> are level 0 spells. You can use them as often as you like.</li>
      <li>Spells of 1st level or higher spend a <b>spell slot</b> of that level or higher. A higher slot usually makes the spell stronger.</li>
      <li><b>Spell save DC</b> = 8 + proficiency + spellcasting ability modifier. It is the number enemies need to resist.</li>
      <li><b>Spell attack</b> = proficiency + spellcasting ability modifier.</li>
      <li><b>Concentration</b>: you keep only one concentration spell at a time. If you take damage, make a CON save (DC 10 or half the damage, whichever is higher) or the spell ends.</li>
      <li><b>Components</b>: V (speech), S (gestures) and M (material). An arcane focus or component pouch replaces materials with no listed cost.</li>
      <li><b>Ritual</b>: can be cast without spending a slot, taking 10 extra minutes.</li>
    </ul>
    <p>Some classes <b>prepare</b> spells each day (cleric, druid, wizard, paladin). Others <b>know</b> a fixed list (bard, warlock, sorcerer, ranger).</p>`],

  ['outros', 'Other rules that come up a lot', `
    <ul>
      <li><b>Inspiration</b>: the DM awards it for good roleplaying. Spend it for advantage on a roll.</li>
      <li><b>Passive Perception</b> = 10 + Perception. It is what you notice without looking.</li>
      <li><b>Conditions</b> (prone, poisoned, frightened...) change what you can do. Mark them in Adventure → Table to see the effect.</li>
      <li><b>Cover</b>: half cover gives +2 AC, three-quarters gives +5 and total cover prevents the attack.</li>
      <li><b>Leveling up</b>: the DM says when, by XP or story milestone. Use the "Level up" button on the Sheet tab.</li>
    </ul>`],

  ['glossario', 'Quick glossary', `
    <dl class="guia-glossario">
      <dt>AC</dt><dd>Armor Class: how hard you are to hit.</dd>
      <dt>DC</dt><dd>Difficulty Class: the number to reach on a check.</dd>
      <dt>HP</dt><dd>Hit points.</dd>
      <dt>HD</dt><dd>Hit Die: your class's die, used on short rests and when leveling up.</dd>
      <dt>DM</dt><dd>Dungeon Master: who narrates and runs the game.</dd>
      <dt>NPC</dt><dd>Non-player character: anyone who isn't played by a player.</dd>
      <dt>XP</dt><dd>Experience points, used to level up.</dd>
      <dt>Round / turn</dt><dd>A round lasts about 6 seconds, and each one acts on their turn within it.</dd>
      <dt>Nat 20 / Nat 1</dt><dd>Rolling 20 or 1 on the die itself, before adding anything.</dd>
      <dt>SRD</dt><dd>The part of the rules Wizards of the Coast released for free.</dd>
    </dl>`],

  ['dicas', 'Tips for the first session', `
    <ul>
      <li>Read your class and race features under Character → Features. They say what makes you special.</li>
      <li>Say <b>what</b> you want to do, not which skill you want to use. The DM picks the check.</li>
      <li>Think about your turn while others play: combat flows better.</li>
      <li>Unsure about a rule? Ask the DM. They have the final word.</li>
      <li>During the game, keep the <b>Table</b> open (Adventure → Table): it has HP, AC, attacks, slots and spells on one screen, and shows combat in a live session.</li>
      <li>On a phone, <b>swipe</b> sideways to change tabs. <b>Hold an attack</b> to roll with advantage or disadvantage.</li>
    </ul>`],
];
