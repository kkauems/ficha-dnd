// Fichas de personagem em PDF fora do modelo padrão (js/importar/interpretar.js): os dados são achados pelo nome,
// onde quer que estejam na página. Os exemplos em apoio/fichas-pdf/ são o texto de PDFs montados para o teste
// ({ itens, campos } de `coletar`, js/importar/pdf.js), com personagens inventados.
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { interpretar } from '../js/importar/interpretar.js';
import { montarFicha } from '../js/importar/montar.js';

const ler = (nome) => interpretar(JSON.parse(readFileSync(new URL(`./apoio/fichas-pdf/${nome}.json`, import.meta.url))));
const nomes = (lista) => lista.map((x) => x.nome);
const comProf = (mapa) => Object.keys(mapa).filter((k) => mapa[k]).sort();

test('lista em inglês: "rótulo: valor", vários na mesma linha', () => {
  const d = ler('lista-en');
  assert.equal(d.nome, 'Thora Ironvein');
  assert.equal(d.raca, 'Mountain Dwarf');
  assert.equal(d.antecedente, 'Soldier');
  assert.equal(d.alinhamento, 'Lawful Good');
  assert.deepEqual(d.atr, { for: 18, des: 12, con: 16, int: 8, sab: 13, car: 10 });
  assert.equal(d.pvMax, 52);
  const { ficha } = montarFicha(d);
  assert.deepEqual(ficha.classes.map((c) => [c.classe, c.nivel]), [['guerreiro', 5]]);
  assert.equal(ficha.ca, 18);
  assert.equal(ficha.pv.atual, 49);
  assert.equal(ficha.iniciativaBonus, 0);
  assert.equal(ficha.deslocamento, '7,5 m');
  assert.deepEqual(comProf(ficha.resist), ['con', 'for']);
  assert.deepEqual(comProf(ficha.pericias), ['atletismo', 'intimidacao', 'percepcao']);
  assert.deepEqual(ficha.ataques.map((a) => [a.nome, a.dano, a.prof, a.somarMod, a.tipoDano]), [['Warhammer', '1d8', true, true, 'contundente'], ['Handaxe', '1d6', true, true, 'cortante']]);
  assert.deepEqual(ficha.inventario.map((i) => [i.nome, i.qtd]), [['Chain mail', 1], ['shield', 1], ['warhammer', 1], ['handaxes', 2], ["explorer's pack", 1]]);
  assert.equal(ficha.moedas.po, 45);
  assert.equal(ficha.moedas.pp, 12);
  assert.deepEqual(nomes(ficha.caracteristicas), ['Second Wind', 'Action Surge']);
  assert.equal(ficha.historia.personalidade, 'I face problems head-on.');
  assert.equal(ficha.historia.ideais, 'Responsibility.');
  assert.match(ficha.proficiencias, /Common, Dwarvish/);
});

test('cartões em português: rótulo em cima do valor, atributos numa tabela', () => {
  const d = ler('cartoes-pt');
  assert.equal(d.nome, 'Iara Campos');
  assert.equal(d.raca, 'Elfo da Floresta');
  assert.equal(d.antecedente, 'Eremita');
  assert.equal(d.alinhamento, 'Neutra e Boa');
  assert.equal(d.jogador, 'Bia');
  assert.deepEqual(d.atr, { for: 8, des: 14, con: 14, int: 10, sab: 18, car: 12 });
  const { ficha } = montarFicha(d);
  assert.deepEqual(ficha.classes.map((c) => [c.classe, c.nivel]), [['druida', 4]]);
  assert.equal(ficha.ca, 14);
  assert.equal(ficha.pv.max, 31);
  assert.equal(ficha.pv.atual, 22);
  assert.equal(ficha.deslocamento, '10,5 m');
  assert.deepEqual(comProf(ficha.resist), ['int', 'sab']);
  assert.deepEqual(comProf(ficha.pericias), ['adestrar', 'furtividade', 'medicina', 'natureza', 'percepcao', 'sobrevivencia']);
  assert.deepEqual(ficha.inventario.map((i) => [i.nome, i.qtd]), [['Cajado de carvalho', 1], ['Kit de herbalismo', 1], ['poções de cura', 3]]);
  const magias = ficha.magia.lista.map((m) => [m.nome, m.nivel]);
  assert.equal(magias.length, 7);
  assert.ok(ficha.magia.lista.some((m) => m.srd === 'cure-wounds'));
  assert.deepEqual(magias.find(([n]) => n === 'Magia da Lua Velha'), ['Magia da Lua Velha', 2]);
  assert.match(ficha.historia.historia, /^Cresceu sozinha na mata/);
});

test('modelo de 2024: valor em cima do rótulo e perícias dentro do bloco do atributo', () => {
  const d = ler('modelo-2024-en');
  assert.equal(d.nome, 'Kestrel Vane');
  assert.equal(d.raca, 'Halfling');
  assert.equal(d.antecedente, 'Criminal');
  assert.deepEqual(d.atr, { for: 8, des: 18, con: 14, int: 12, sab: 13, car: 14 });
  const { ficha } = montarFicha(d);
  assert.deepEqual(ficha.classes.map((c) => [c.classe, c.nivel, c.subclasse]), [['ladino', 7, 'ladrao']]);
  assert.equal(ficha.xp, 23000);
  assert.equal(ficha.ca, 15);
  assert.equal(ficha.pv.max, 45);
  assert.equal(ficha.iniciativaBonus, 0);
  assert.equal(ficha.deslocamento, '9 m');
  assert.deepEqual(comProf(ficha.resist), ['des', 'int']);
  assert.equal(ficha.pericias.furtividade, 2);
  assert.equal(ficha.pericias.percepcao, 2);
  assert.equal(ficha.pericias.acrobacia, 1);
  assert.equal(ficha.pericias.arcanismo, 0);
  assert.deepEqual(ficha.ataques.map((a) => [a.nome, a.dano]), [['Rapier', '1d8'], ['Shortbow', '1d6']]);
  assert.deepEqual(nomes(ficha.inventario), ["Thieves' tools", 'Leather armor']);
  assert.ok(nomes(ficha.caracteristicas).includes('Cunning Action'));
});

test('documento de texto: atributos numa tabela e proficiências só com o nome', () => {
  const d = ler('tabela-pt');
  assert.equal(d.nome, 'Dario Fontes');
  assert.deepEqual(d.atr, { for: 16, des: 10, con: 14, int: 9, sab: 12, car: 18 });
  const { ficha } = montarFicha(d);
  assert.deepEqual(ficha.classes.map((c) => [c.classe, c.nivel]), [['paladino', 6]]);
  assert.equal(ficha.racaId, 'humano');
  assert.equal(ficha.antecedente, 'Nobre');
  assert.equal(ficha.pv.max, 52);
  assert.equal(ficha.ca, 20);
  assert.deepEqual(comProf(ficha.resist), ['car', 'sab']);
  assert.deepEqual(comProf(ficha.pericias), ['atletismo', 'intuicao', 'persuasao']);
  assert.deepEqual(ficha.ataques.map((a) => [a.nome, a.dano, a.prof, a.somarMod, a.tipoDano]), [['Espada longa', '1d8', true, true, 'cortante'], ['Azagaia', '1d6', true, true, 'perfurante']]);
  assert.deepEqual(ficha.magia.lista.map((m) => m.srd).sort(), ['bless', 'cure-wounds', 'shield-of-faith']);
  assert.deepEqual(nomes(ficha.inventario), ['Espada longa', 'Escudo', 'Cota de placas']);
  assert.match(ficha.notas, /Deve um favor ao duque/);
});

test('formulário com nomes de campo sem sentido: vale a posição do campo', () => {
  const d = ler('formulario-pt');
  assert.equal(d.nome, 'Ravi Moura');
  assert.equal(d.antecedente, 'Acólito');
  assert.deepEqual(d.atr, { for: 14, des: 10, con: 14, int: 8, sab: 16, car: 14 });
  const { ficha } = montarFicha(d);
  assert.deepEqual(ficha.classes.map((c) => [c.classe, c.nivel]), [['clerigo', 3]]);
  assert.equal(ficha.racaId, 'tiefling');
  assert.equal(ficha.ca, 18);
  assert.equal(ficha.pv.max, 24);
  assert.equal(ficha.pv.atual, 20);
  assert.deepEqual(comProf(ficha.pericias), ['historia', 'intuicao', 'medicina', 'religiao']);
  assert.deepEqual(nomes(ficha.inventario), ['Maça', 'Escudo', 'Cota de malha', 'Símbolo sagrado']);
  assert.deepEqual(nomes(ficha.caracteristicas), ['Canalizar Divindade (1 por descanso)', 'Discípulo da Vida']);
});

test('formulário vazio ou documento qualquer não é ficha', () => {
  const vazio = JSON.parse(readFileSync(new URL('./apoio/fichas-pdf/formulario-pt.json', import.meta.url)));
  vazio.campos = vazio.campos.map((c) => (c.t ? { ...c, t: '' } : { ...c, marcado: false }));
  assert.equal(interpretar(vazio).lidos, 0);
  const carta = ['Reunião do grupo na sexta', 'Classe de inglês às 10', 'Levar dados, papel e força de vontade.'].map((t, i) => ({ p: 1, t, x: 50, y: 60 + i * 14, w: t.length * 5, h: 11, f: 'a' }));
  assert.ok(interpretar({ itens: carta, campos: [] }).lidos < 3);
});

test('PDF do D&D Beyond: nomes de campo próprios, marcas de proficiência, itens com quantidade', () => {
  const v = { CharacterName: 'Mira Holt', 'CLASS  LEVEL': 'Ranger 5 / Rogue 1', 'PLAYER NAME': 'x', RACE: 'Wood Elf', BACKGROUND: 'Outlander', 'EXPERIENCE POINTS': '(Milestone)',
    STR: '10', STRmod: '+0', DEX: '18', DEXmod: '+4', CON: '14', CONmod: '+2', INT: '10', INTmod: '+0', WIS: '14', WISmod: '+2', CHA: '8', CHamod: '-1',
    'ST Strength': '+3', StrProf: '•', 'ST Dexterity': '+7', DexProf: '•', 'ST Constitution': '+2', 'ST Intelligence': '+0', 'ST Wisdom': '+2', 'ST Charisma': '-1',
    Stealth: '+10', StealthProf: 'E', Perception: '+5', PerceptionProf: 'P', Acrobatics: '+5', AcrobaticsProf: '', AC: '16', Init: '+4', Speed: '35 ft. (Walking)', MaxHP: '49', CurrentHP: '41', Total: '5d10+1d8',
    'Wpn Name': 'Longbow', 'Wpn1 AtkBonus': '+9', 'Wpn1 Damage': '1d8+4 Piercing', 'Wpn Name 2': 'Dagger', 'Wpn2 AtkBonus ': '+7', 'Wpn2 Damage ': '1d4+4 Piercing',
    'Eq Name0': 'Arrows', 'Eq Qty0': '20', 'Eq Weight0': '1 lb.', 'Eq Name1': 'Rope, Hempen', 'Eq Qty1': '1', 'Eq Weight1': '10 lb.', GP: '37',
    FeaturesTraits1: '=== RANGER FEATURES ===\n\n* Favored Enemy • PHB 91\nYou have advantage on tracking.\n\n* Natural Explorer • PHB 91\nYou know the forest.', FeaturesTraits2: '* Darkvision • PHB 23\nYou can see in the dark.',
    spellHeader0: '=== CANTRIPS ===', spellHeader1: '=== 1st LEVEL ===', spellName0: "Hunter's Mark", spellPrepared0: 'P', spellName1: 'Strange Bloom', spellPrepared1: 'O', ProfBonus: '+3', ProficienciesLang: '=== ARMOR ===\nLight Armor' };
  const y = { spellHeader0: 100, spellHeader1: 130, spellName0: 144, spellName1: 158 };
  const campos = Object.entries(v).map(([campo, t], i) => ({ p: campo.startsWith('spell') ? 3 : 1, x: 40, y: y[campo] || 60 + i * 9, w: 90, h: 9, campo, t }));
  const { ficha } = montarFicha(interpretar({ itens: [], campos }));
  assert.equal(ficha.nome, 'Mira Holt');
  assert.deepEqual(ficha.classes.map((c) => [c.classe, c.nivel]), [['patrulheiro', 5], ['ladino', 1]]);
  assert.equal(ficha.atr.des, 18);
  assert.equal(ficha.pv.max, 49);
  assert.equal(ficha.pv.atual, 41);
  assert.equal(ficha.deslocamento, '10,5 m');
  assert.deepEqual(comProf(ficha.resist), ['des', 'for']);
  assert.equal(ficha.pericias.furtividade, 2);
  assert.equal(ficha.pericias.percepcao, 1);
  assert.equal(ficha.pericias.acrobacia, 0); // o bônus vem de outra coisa: o PDF diz que não é proficiente
  assert.deepEqual(ficha.ataques.map((a) => [a.nome, a.dano, a.atr]), [['Longbow', '1d8', 'des'], ['Dagger', '1d4', 'des']]);
  assert.deepEqual(ficha.inventario.map((i) => [i.nome, i.qtd, i.peso]), [['Arrows', 20, 0.025], ['Rope, Hempen', 1, 5]]);
  assert.deepEqual(nomes(ficha.caracteristicas), ['Favored Enemy', 'Natural Explorer', 'Darkvision']);
  assert.deepEqual(ficha.magia.lista.map((m) => [m.srd || m.nome, m.nivel, m.preparada]), [['hunters-mark', 1, true], ['Strange Bloom', 1, false]]);
});

test('magia que o app não conhece não some da lista', () => {
  const itens = ['Nome: Lume', 'Classe: Bardo 2', 'PV: 14', 'CA: 13', 'Magias: Luz, Zumbido Doce, Curar Ferimentos'].map((t, i) => ({ p: 1, t, x: 40, y: 60 + i * 14, w: t.length * 5, h: 11, f: 'a' }));
  const { ficha, avisos } = montarFicha(interpretar({ itens, campos: [] }));
  assert.deepEqual(ficha.magia.lista.map((m) => m.nome).sort(), ['Curar Ferimentos', 'Luz', 'Zumbido Doce']);
  assert.ok(avisos.some((a) => a.includes('Zumbido Doce')));
});

test('PDF de monstro não passa por ficha de personagem, e ficha com CA e PV não passa por monstro', () => {
  const monstro = ['Goblin', 'Humanoide Pequeno, neutro e mau', 'Classe de Armadura 15', 'Pontos de Vida 7 (2d6)', 'Deslocamento 9 m', 'FOR 8 (−1) DES 14 (+2) CON 10 (+0) INT 10 (+0) SAB 8 (−1) CAR 8 (−1)', 'Perícias Furtividade +6']
    .map((t, i) => ({ p: 1, t, x: 40, y: 60 + i * 14, w: t.length * 5, h: 11, f: 'a' }));
  assert.equal(interpretar({ itens: monstro, campos: [] }).personagem, false);
  for (const f of ['lista-en', 'cartoes-pt', 'modelo-2024-en', 'tabela-pt', 'formulario-pt']) assert.equal(ler(f).personagem, true, f);
});
