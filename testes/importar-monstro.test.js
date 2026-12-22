// Bloco de monstro lido de PDF. Os exemplos são inventados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerMonstros } from '../js/importar/monstro.js';
import { linhasEmOrdem } from '../js/importar/monstro-linhas.js';

const PT = `Vorga, a Sentinela
Constructo Grande, leal e neutro · Guardiã · Cena 1
Como jogar. Ela fica na porta e não persegue
ninguém além dela.
Classe de Armadura 17 (placas)
Pontos de Vida 95 (10d10 + 40)
Deslocamento 9 m
FOR DES CON INT SAB CAR
20 (+5) 10 (+0) 18 (+4) 6 (−2) 12 (+1) 7 (−2)
Testes de Resistência For +8, Con +7
Perícias Percepção +4
Sentidos visão no escuro 18 m
Idiomas anão
Nível de Desafio 5 (1.800 XP) · Bônus de Proficiência +3
Traços
✦ Vigília. Ela não dorme.
Fraqueza: Ferrugem. A água a deixa lenta.
Ações
Martelo. Ataque Corpo-a-Corpo com Arma: +8 para atingir, um alvo.
Acerto: 12 (2d6 + 5) de dano contundente.
Sopro (Recarga 5–6). Cada criatura faz um teste de Destreza CD 15.
Reações
Aparar. Ela soma 2 à CA.
Vorga, a Segunda
Humanoide Médio, neutro
Classe de Armadura 12
Pontos de Vida 22 (4d8 + 4)
Deslocamento 9 m
FOR DES CON INT SAB CAR
10 (+0) 14 (+2) 12 (+1) 10 (+0) 10 (+0) 10 (+0)
Nível de Desafio 1/4 (50 XP)
Ações
Faca. +4 para acertar. Acerto: 4 (1d4 + 2) de dano perfurante.`.split('\n');

test('lê o bloco em português, com apresentação, e separa dois monstros', () => {
  const [a, b] = lerMonstros(PT);
  assert.equal(a.nome, 'Vorga, a Sentinela');
  assert.deepEqual([a.ca, a.pv, a.dv, a.tamanho, a.tipo, a.tendencia, a.nd], [17, 95, '10d10+40', 'Grande', 'constructo', 'leal e neutro', 5]);
  assert.deepEqual(a.atr, { for: 20, des: 10, con: 18, int: 6, sab: 12, car: 7 });
  assert.deepEqual(a.salv, { for: 8, con: 7 });
  assert.deepEqual(a.tracos.map((t) => t.n), ['Sobre', 'Vigília', 'Fraqueza: Ferrugem']);
  assert.deepEqual([a.acoes[0].acerto, a.acoes[0].dano, a.acoes[0].tipo], [8, '2d6+5', 'contundente']);
  assert.deepEqual([a.acoes[1].rec, a.acoes[1].cd, a.acoes[1].salva], ['5-6', 15, 'des']);
  assert.equal(a.reacoes[0].n, 'Aparar');
  assert.deepEqual([b.nome, b.nd, b.acoes[0].dano], ['Vorga, a Segunda', 0.25, '1d4+2']);
});

test('lê o bloco em inglês, e texto sem bloco não vira monstro', () => {
  const [m] = lerMonstros(`Glass Hound
Small beast, unaligned
Armor Class 13
Hit Points 18 (4d6 + 4)
Speed 40 ft.
STR DEX CON
8 (-1) 16 (+3) 12 (+1)
INT WIS CHA
3 (-4) 12 (+1) 6 (-2)
Damage Immunities poison
Challenge 1/2 (100 XP)
Actions
Bite. Melee Weapon Attack: +5 to hit. Hit: 6 (1d6 + 3) piercing damage.`.split('\n'));
  assert.deepEqual([m.nome, m.tipo, m.tamanho, m.imunidades, m.nd], ['Glass Hound', 'besta', 'Pequeno', 'poison', 0.5]);
  assert.equal(m.atr.cha ?? m.atr.car, 6);
  assert.deepEqual([m.acoes[0].acerto, m.acoes[0].dano, m.acoes[0].tipo], [5, '1d6+3', 'perfurante']);
  assert.deepEqual(lerMonstros(['Classe de Armadura 15', 'Um texto qualquer']), []);
});

test('duas colunas: a da esquerda inteira antes da direita', () => {
  const itens = [];
  for (let i = 0; i < 15; i++) {
    itens.push({ p: 1, t: `esquerda ${i}`, x: 40, y: 50 + i * 12, w: 200, h: 9 });
    itens.push({ p: 1, t: `direita ${i}`, x: 320, y: 50 + i * 12, w: 200, h: 9 });
  }
  const linhas = linhasEmOrdem(itens);
  assert.equal(linhas[1], 'esquerda 1');
  assert.equal(linhas[15], 'direita 0');
});
