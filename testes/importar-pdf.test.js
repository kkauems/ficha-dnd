// Testes de js/importar/: ficha padrão em PDF achatado (texto por posição) e com campos preenchíveis.
// O texto de exemplo imita a posição dos rótulos da ficha padrão em português; os dados são inventados.
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extrairDeTexto } from '../js/importar/extrair-texto.js';
import { extrairDeCampos } from '../js/importar/extrair-campos.js';
import { montarFicha } from '../js/importar/montar.js';
import { lerClasses, idDaRaca } from '../js/importar/identidade.js';

const it = (p, t, x, y, w, h = 7) => ({ p, t, x, y, w, h });
const rot = (t, x, y) => it(1, t, x, y, t.length * 4.2, 6.5);

function fichaPlana() {
  const l = [
    rot('NOME DO PERSONAGEM', 69, 89), it(1, 'Lia Teste', 55, 67, 50, 17),
    rot('CLASSE', 269, 64), it(1, 'Mago Nivel 5', 269, 49, 60, 9),
    rot('RAÇA', 270, 89), it(1, 'Alto Elfo', 270, 75, 40, 9),
    rot('ANTECEDENTE', 383, 63), it(1, 'Sábio', 383, 48, 25, 9),
    rot('NOME DO JOGADOR', 480, 63), it(1, 'Ana', 480, 49, 15, 9),
    rot('TENDÊNCIA', 384, 88), it(1, 'Neutro', 383, 75, 29, 9),
    // atributos: rótulo, valor grande e modificador pequeno embaixo
    rot('FORÇA', 47, 143), it(1, '8', 44, 171, 26, 24), it(1, '−1', 54, 189, 6, 11),
    rot('DESTREZA', 41, 214), it(1, '14', 44, 242, 26, 24), it(1, '2', 54, 261, 6, 11),
    rot('CONSTITUIÇÃO', 35, 286), it(1, '12', 44, 313, 26, 24), it(1, '1', 54, 333, 6, 11),
    rot('INTELIGÊNCIA', 37, 358), it(1, '18', 44, 385, 26, 24), it(1, '4', 54, 404, 6, 11),
    rot('SABEDORIA', 40, 429), it(1, '12', 44, 456, 26, 24), it(1, '1', 54, 475, 6, 11),
    rot('CARISMA', 43, 501), it(1, '10', 44, 529, 26, 24), it(1, '0', 54, 547, 6, 11),
    // salvaguardas e perícias: valor à esquerda do nome
    it(1, '−1', 113, 206, 10, 10), it(1, 'Força', 131, 206, 17), it(1, '7', 118, 261, 5, 10), it(1, 'Sabedoria', 131, 261, 30),
    it(1, '7', 118, 247, 5, 10), it(1, 'Inteligência', 131, 247, 35),
    it(1, '7', 115, 334, 5, 10), it(1, 'Arcanismo', 128, 334, 33), it(1, '(Int)', 162, 334, 14),
    it(1, '4', 115, 401, 5, 10), it(1, 'História', 128, 401, 24), it(1, '(Int)', 154, 401, 14),
    it(1, '1', 115, 427, 5, 10), it(1, 'Intuição', 128, 427, 26), it(1, '(Sab)', 155, 427, 16),
    rot('PONTOS DE VIDA ATUAIS', 270, 242), rot('PV Totais', 230, 199), it(1, '27', 314, 197, 19, 11),
    rot('ARMD', 239, 168), rot('INICIATIVA', 287, 172), rot('DESLOC.', 350, 172),
    it(1, '12', 233, 150, 14, 11), it(1, '2', 297, 155, 6, 24), it(1, '9m', 344, 159, 33, 24),
    rot('IDEAIS', 486, 241), it(1, 'Conhecimento acima de tudo.', 418, 209, 135, 8),
    rot('IDIOMAS E OUTRAS PROFICIÊNCIAS', 65, 755), it(1, 'Comum e Élfico.', 44, 650, 60, 6), it(1, 'Adagas e bordões.', 44, 658, 60, 6),
    // magias: número do círculo e nomes embaixo
    it(3, 'TRUQUES', 112, 151, 30, 7), it(3, '0', 37, 152, 6.5, 12), it(3, 'Raio de Fogo', 41, 174, 70, 10.5),
    it(3, '1', 37, 319, 6.5, 12), it(3, 'Mísseis Mágicos', 44, 344, 80, 10.5), it(3, 'Magia Inventada', 44, 359, 80, 10.5),
    it(3, '3', 226, 152, 6.5, 12), it(3, 'Bola de Fogo', 233, 175, 60, 10.5),
    it(3, 'SAB', 300, 62, 32, 15), it(3, 'HABILIDADE CHAVE', 287, 85, 59, 7),
  ];
  return l;
}

test('ficha plana: lê textos, atributos, proficiências e magias pela posição', () => {
  const d = extrairDeTexto(fichaPlana());
  assert.equal(d.nome, 'Lia Teste');
  assert.equal(d.classe, 'Mago Nivel 5');
  assert.equal(d.raca, 'Alto Elfo');
  assert.equal(d.jogador, 'Ana');
  assert.deepEqual(d.atr, { for: 8, des: 14, con: 12, int: 18, sab: 12, car: 10 });
  assert.equal(d.resist.for, -1);
  assert.equal(d.resist.int, 7);
  assert.equal(d.pericias.arcanismo, 7);
  assert.equal(d.pvMax, 27);
  assert.equal(d.ca, '12');
  assert.equal(d.iniciativa, '2');
  assert.equal(d.desloc, '9m');
  assert.equal(d.ideais, 'Conhecimento acima de tudo.');
  assert.match(d.proficiencias, /Comum e Élfico/);
  assert.deepEqual(d.magias[1], ['Mísseis Mágicos', 'Magia Inventada']);
  assert.deepEqual(d.magias[3], ['Bola de Fogo']);
  assert.equal(d.atrConj, 'SAB');
});

test('ficha plana vira personagem novo com proficiências deduzidas dos valores', () => {
  const { ficha, avisos } = montarFicha(extrairDeTexto(fichaPlana()));
  assert.equal(ficha.nome, 'Lia Teste');
  assert.equal(ficha.classes[0].classe, 'mago');
  assert.equal(ficha.classes[0].nivel, 5);
  assert.equal(ficha.racaId, 'alto-elfo');
  assert.equal(ficha.racaBonusAplicado, 'alto-elfo'); // bônus já está nos números do PDF
  assert.equal(ficha.atr.int, 18);
  assert.equal(ficha.resist.int, true); // 7 = mod 4 + proficiência 3
  assert.equal(ficha.resist.for, false);
  assert.equal(ficha.resist.sab, true);
  assert.equal(ficha.pericias.arcanismo, 1);
  assert.equal(ficha.pericias.intuicao, 0);
  assert.equal(ficha.pv.max, 27);
  assert.equal(ficha.pv.atual, 27);
  assert.equal(ficha.ca, 12);
  assert.equal(ficha.iniciativaBonus, 0); // 2 impresso − mod de Destreza (+2)
  assert.equal(ficha.deslocamento, '9 m');
  assert.equal(ficha.classes[0].atrConj, 'sab');
  const bola = ficha.magia.lista.find((m) => m.srd === 'fireball');
  assert.ok(bola && bola.preparada && bola.classeUid === ficha.classes[0].uid);
  assert.ok(ficha.magia.lista.some((m) => m.nome === 'Magia Inventada' && !m.srd));
  assert.ok(avisos.some((a) => /fora da lista do app.*Magia Inventada/.test(a)));
  assert.ok(ficha.id.length > 0);
});

test('atributo com número grande e pequeno trocados ainda sai certo', () => {
  const l = fichaPlana().filter((i) => !(i.t === '14' || i.t === '2') || i.y < 230);
  l.push(it(1, '2', 44, 242, 26, 24), it(1, '14', 54, 261, 6, 11));
  assert.equal(extrairDeTexto(l).atr.des, 14);
});

test('ficha com campos preenchíveis (nomes da ficha oficial)', () => {
  const d = extrairDeCampos({
    CharacterName: 'Bram', 'ClassLevel': 'Fighter 3 / Rogue 2', Race: 'Half-Orc', STR: '16', DEX: '12', CON: '14', INT: '8', WIS: '10', CHA: '10',
    'ST Strength': '5', 'ST Dexterity': '1', Athletics: '5', Acrobatics: '1', AC: '17', HPMax: '40', 'Wpn Name': 'Greatsword',
    'Wpn1 AtkBonus': '+5', 'Wpn1 Damage': '2d6+3', GP: '15', Speed: '30', 'Spells 1014': 'Mage Hand',
  });
  const { ficha } = montarFicha(d);
  assert.deepEqual(ficha.classes.map((c) => [c.classe, c.nivel]), [['guerreiro', 3], ['ladino', 2]]);
  assert.equal(ficha.racaId, 'meio-orc');
  assert.equal(ficha.atr.for, 16);
  assert.equal(ficha.resist.for, true);
  assert.equal(ficha.resist.des, false);
  assert.equal(ficha.pericias.atletismo, 1);
  assert.equal(ficha.moedas.po, 15);
  assert.equal(ficha.ataques[0].nome, 'Greatsword');
  assert.equal(ficha.ataques[0].dano, '2d6');
  assert.equal(ficha.deslocamento, '9 m');
  assert.equal(ficha.ataques[0].bonus, 5 - 3); // total impresso − modificador de Força
  assert.ok(ficha.magia.lista.some((m) => m.srd === 'mage-hand'));
});

test('lerClasses e idDaRaca', () => {
  assert.deepEqual(lerClasses('Bruxo Nivel 15').map((c) => [c.id, c.nivel]), [['bruxo', 15]]);
  assert.deepEqual(lerClasses('Mago (Evocação) 5').map((c) => [c.id, c.nivel]), [['mago', 5]]);
  assert.deepEqual(lerClasses('Nível 3 Clérigo').map((c) => [c.id, c.nivel]), [['clerigo', 3]]);
  assert.equal(lerClasses('Aventureiro 2')[0].id, '');
  assert.equal(idDaRaca('Humano Variante'), 'humano-variante');
  assert.equal(idDaRaca('Meio-Elfo'), 'meio-elfo');
  assert.equal(idDaRaca('Mountain Dwarf'), 'anao-montanha');
  assert.equal(idDaRaca('Aarakocra'), 'outra');
});
