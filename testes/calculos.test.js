// Testes de js/nucleo/calculos.js: valores automáticos da ficha, valores personalizados e bônus
// de itens mágicos, estilos de luta e características (Livro do Jogador 2014 / SRD 5.1).
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import {
  get, personalizado, formatar, rotulo, calc, textoDano, expressaoDano, recargaDe, maxRecurso, recursoIlimitado,
  bonusFixoItens, bonusDanoCaracteristicas, itemAtivo, catDoItem, ehNumero, valeNoAtaque, temEscolha,
} from '../js/nucleo/calculos.js';

/** Guerreiro 5 (Duelismo) / Bruxo celestial 6 (Rajada Agonizante), FOR 16, DES 14, CON 15, CAR 17. */
function fichaTeste() {
  const f = fichaNova();
  f.atr = { for: 16, des: 14, con: 15, int: 8, sab: 12, car: 17 };
  f.classes = [
    { ...novaClasse('guerreiro'), uid: 'cg', nivel: 5, escolhas: { 'estilo-guerreiro': ['duelismo'] } },
    { ...novaClasse('bruxo'), uid: 'cb', nivel: 6, subclasse: 'celestial', escolhas: { invocacoes: ['agonizante'] } },
  ];
  f.resist.for = true;
  f.pericias = { atletismo: 1, percepcao: 2 };
  f.ataques = [
    { uid: 'a1', nome: 'Espada longa', atr: 'for', prof: true, dano: '1d8', tipoDano: 'cortante', somarMod: true, origem: 'arma:espada-longa' },
    { uid: 'a2', nome: 'Arco longo', atr: 'des', prof: true, bonus: 1, dano: '1d8', tipoDano: 'perfurante', somarMod: true, distancia: true, origem: 'arma:arco-longo' },
    { uid: 'a3', nome: 'Rajada', atr: 'conj', dano: '1d10', tipoDano: 'energia', escala: 'raios', origem: 'magia:eldritch-blast', classeUid: 'cb' },
    { uid: 'a4', nome: 'Chama sagrada', atr: 'conj', dano: '1d8', tipoDano: 'radiante', escala: 'truque', origem: 'magia:sacred-flame', classeUid: 'cb' },
    { uid: 'a5', nome: 'Espada grande', atr: 'for', prof: true, dano: '2d6', tipoDano: 'cortante', somarMod: true, origem: 'arma:espada-grande' },
  ];
  f.inventario = [{ uid: 'i1', nome: 'Mochila', qtd: 2, peso: 2.5 }];
  f.recursos = [
    { uid: 'r1', nome: 'Surto de Ação', preset: 'surto-acao', classeUid: 'cg', recarga: 'auto', usados: 0 },
    { uid: 'r2', nome: 'Meu recurso', max: 3, recarga: 'curto', usados: 1 },
  ];
  f.sobrescritas = {};
  definirFicha(f);
  return f;
}

const anel = (extra = {}) => ({
  uid: 'i2', nome: 'Anel', qtd: 1, peso: 0, magico: true, sintonia: true, sintonizado: true,
  bonus: { ca: 1, ataque: '+1', dano: '1', resist: '1', alcance: 'todos', ataques: [], ...extra },
});

test('nível, proficiência e modificadores', () => {
  fichaTeste();
  assert.equal(get('nivelTotal'), 11);
  assert.equal(get('prof'), 4);
  assert.equal(get('mod', 'for'), 3);
  assert.equal(get('mod', 'int'), -1);
  assert.equal(get('resist', 'for'), 7, 'proficiente: mod + prof');
  assert.equal(get('resist', 'des'), 2);
  assert.equal(get('pericia', 'atletismo'), 7);
  assert.equal(get('pericia', 'percepcao'), 9, 'especialização: prof em dobro');
  assert.equal(get('passiva'), 19);
  assert.equal(get('iniciativa'), 2);
});

test('valor personalizado vence o automático e entra nos outros cálculos', () => {
  const f = fichaTeste();
  f.sobrescritas.prof = '6';
  assert.ok(personalizado('prof'));
  assert.equal(get('prof'), 6);
  assert.equal(get('resist', 'for'), 9);
  f.sobrescritas['mod:des'] = '';
  assert.ok(!personalizado('mod', 'des'), 'texto vazio volta ao automático');
  assert.equal(get('mod', 'des'), 2);
  f.sobrescritas['dano:a1'] = '2d6';
  assert.equal(get('dano', 'a1'), '2d6', 'dano personalizado continua texto');
});

test('acerto: proficiência, bônus, Arquearia e magia', () => {
  const f = fichaTeste();
  assert.equal(get('acerto', 'a1'), 7);
  assert.equal(get('acerto', 'a2'), 7, 'DES 2 + prof 4 + bônus 1');
  f.classes[0].escolhas['estilo-guerreiro'] = ['arquearia'];
  assert.equal(get('acerto', 'a2'), 9, 'Arquearia: +2 só à distância');
  assert.equal(get('acerto', 'a1'), 7);
  assert.equal(get('acerto', 'a3'), 7, 'magia: prof + CAR');
  assert.equal(get('cdMagia', 'cb'), 15);
  assert.equal(get('ataqueMagia', 'cb'), 7);
});

test('dano: estilos, truques por nível e características', () => {
  const f = fichaTeste();
  assert.equal(get('dano', 'a1'), '1d8+5 cortante', 'Duelismo +2 com arma de uma mão');
  assert.equal(get('dano', 'a5'), '2d6+3 cortante', 'Duelismo não vale em arma de duas mãos');
  assert.equal(get('dano', 'a2'), '1d8+2 perfurante', 'Duelismo não vale à distância');
  assert.equal(get('dano', 'a3'), '3× 1d10+3 energia', 'nível 11: 3 raios; Agonizante soma CAR');
  assert.equal(get('dano', 'a4'), '3d8+3 radiante', 'truque 3d8 no nível 11; Alma Radiante soma CAR');
  f.classes[1].nivel = 5;
  assert.equal(get('dano', 'a4'), '2d8 radiante', 'nível total 10 e bruxo 5: sem Alma Radiante');
  assert.equal(bonusDanoCaracteristicas(f.ataques[0]), 2);
  assert.deepEqual(expressaoDano(f.ataques[2]), { vezes: 2, dados: '1d10', mod: 3, tipo: 'energia' });
});

test('textoDano formata vezes, sinal e tipo', () => {
  assert.equal(textoDano({ vezes: 1, dados: '1d6', mod: 0, tipo: '' }), '1d6');
  assert.equal(textoDano({ vezes: 2, dados: '1d6', mod: -1, tipo: 'fogo' }), '2× 1d6−1 fogo');
  assert.equal(textoDano({ vezes: 1, dados: '', mod: 4, tipo: '' }), '4');
  assert.equal(textoDano({ vezes: 1, dados: '', mod: 0, tipo: '' }), '—');
});

test('itens mágicos: ativos só sintonizados; bônus fixos no acerto, dano e resistência', () => {
  const f = fichaTeste();
  assert.ok(!itemAtivo({ magico: true, sintonia: true, sintonizado: false }));
  assert.ok(itemAtivo({ magico: true, sintonia: false }));
  assert.deepEqual(catDoItem(anel()), { ca: 1, ataque: '1', dano: '1', resist: '1' });
  assert.ok(ehNumero('+2') && ehNumero('-1') && !ehNumero('1d4'));
  f.inventario.push(anel());
  assert.equal(bonusFixoItens('ataque', 'a1'), 1);
  assert.equal(get('acerto', 'a1'), 8);
  assert.equal(get('dano', 'a1'), '1d8+6 cortante');
  assert.equal(get('resist', 'des'), 3);
  f.inventario[1].bonus.alcance = 'alguns';
  f.inventario[1].bonus.ataques = ['a2'];
  assert.equal(get('acerto', 'a1'), 7, 'só nos ataques marcados');
  assert.equal(get('acerto', 'a2'), 8);
  assert.ok(!valeNoAtaque({ item: true, alcance: 'nenhum', ataques: [] }, 'a1'));
  f.inventario[1].bonus.dano = '1d4';
  assert.equal(get('dano', 'a2'), '1d8+2 perfurante', 'bônus em dados não entra no número');
  f.inventario[1].sintonizado = false;
  assert.equal(get('acerto', 'a2'), 7, 'sem sintonia, sem bônus');
});

test('CD de ataque: sopro usa CON e magia usa a CD da classe', () => {
  const f = fichaTeste();
  f.ataques.push({ uid: 's1', nome: 'Sopro', origem: 'sopro', escala: 'sopro', tipoDano: 'fogo' });
  assert.equal(get('cdAtaque', 's1'), 14, '8 + CON 2 + prof 4');
  assert.equal(get('dano', 's1'), '4d6 fogo', 'nível 11: 4d6');
  assert.equal(get('cdAtaque', 'a3'), 15);
});

test('magia: nível de conjurador, espaços e pacto', () => {
  const f = fichaTeste();
  assert.equal(get('nivelConjurador'), 0, 'guerreiro sem subclasse e bruxo não somam');
  assert.equal(get('pactoTotal'), 2);
  assert.equal(get('pactoCirculo'), 3);
  assert.deepEqual(calc.pacto(), { total: 2, circulo: 3 });
  f.magia.extras = [1];
  assert.equal(calc.espaco(0), 1, 'espaço criado com Fonte de Magia');
  f.magia.espacosAuto = false;
  f.magia.espacos[0].total = 3;
  assert.equal(calc.espacosTotais()[0], 3, 'modo manual usa os totais digitados');
});

test('peso, carga e recursos', () => {
  const f = fichaTeste();
  assert.equal(get('peso'), 5);
  assert.equal(get('carga'), 120);
  assert.equal(maxRecurso(f.recursos[0]), 1, 'Surto de Ação no nível 5');
  assert.equal(recargaDe(f.recursos[0]), 'curto');
  assert.equal(maxRecurso(f.recursos[1]), 3);
  assert.equal(recargaDe(f.recursos[1]), 'curto');
  f.classes.shift();
  assert.equal(get('recursoMax', 'r1'), 0, 'classe removida: preset sem efeito e max digitado vazio');
  assert.ok(temEscolha('invocacoes', 'agonizante'));
});

test('Fúria ilimitada no nível 20 do bárbaro', () => {
  const f = fichaTeste();
  f.classes.push({ ...novaClasse('barbaro'), uid: 'cbb', nivel: 19 });
  f.recursos.push({ uid: 'r3', nome: 'Fúria', preset: 'furia', classeUid: 'cbb', recarga: 'auto', usados: 2 });
  const furia = f.recursos[2];
  assert.equal(recursoIlimitado(furia), false, 'nível 19: limitada');
  assert.equal(maxRecurso(furia), 6);
  f.classes[2].nivel = 20;
  assert.equal(recursoIlimitado(furia), true, 'nível 20: ilimitada');
  f.sobrescritas['recursoMax:r3'] = 8;
  assert.equal(recursoIlimitado(furia), false, 'máximo digitado vale mais que o automático');
  assert.equal(maxRecurso(furia), 8);
  assert.equal(recursoIlimitado(f.recursos[0]), false, 'outros recursos não mudam');
  assert.equal(recursoIlimitado(f.recursos[1]), false, 'recurso seu não muda');
});

test('formatar e rótulos', () => {
  fichaTeste();
  assert.equal(formatar('mod', 3), '+3');
  assert.equal(formatar('pericia', -1), '−1');
  assert.equal(formatar('peso', 12.345), '12,3 kg');
  assert.equal(formatar('passiva', 15), '15');
  assert.equal(rotulo('resist', 'for'), 'Teste de resistência de Força');
  assert.equal(rotulo('acerto', 'a1'), 'Acerto: Espada longa');
  assert.equal(rotulo('cdMagia', 'cb'), 'CD de magia: Bruxo');
  assert.equal(rotulo('recursoMax', 'r2'), 'Usos de Meu recurso');
});
