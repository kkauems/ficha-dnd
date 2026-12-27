// A conferência antes de criar o personagem (js/importar/rascunho.js): o que faltou, o que a pessoa corrige e o que fica de fora.
import './apoio/dom-minimo.js';
import './apoio/fetch-local.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarRascunho, mudar, concluir } from '../js/importar/rascunho.js';
import { htmlConferencia } from '../js/importar/conferir-tela.js';

const dados = () => ({ nome: 'Tarn', classe: 'Mago 5', raca: 'Humano', atr: { for: 8, des: 14, con: 12, int: 18, sab: 10 }, resist: { int: 7, for: 2 }, pericias: { arcanismo: 7, atletismo: 5 },
  ataques: [['Adaga', '+5', '1d4+2 perfurante'], ['Lixo', '+1', '1d4']], magias: { 0: ['Luz'], 1: ['Magia Inventada'] }, equipamento: 'Corda\nTocha', moedas: {}, iniciativa: '+2', pvMax: 27 });

test('faltas: só o que não foi lido, e some quando a pessoa preenche', () => {
  const r = criarRascunho(dados());
  assert.deepEqual([...r.faltas], ['antecedente', 'atr.car', 'ca', 'deslocamento']);
  mudar(r, 'ca', '15');
  assert.ok(!r.faltas.has('ca'));
  mudar(r, 'ca', '');
  assert.ok(r.faltas.has('ca'));
  assert.equal(concluir(r).ca, 10); // vazio fica com o padrão da ficha nova
});

test('corrigir atributo ou nível refaz as proficiências e a iniciativa a partir do que estava impresso', () => {
  const d = dados();
  d.atr.for = 8;
  const r = criarRascunho(d);
  assert.equal(r.ficha.pericias.atletismo, 2); // −1 com +5 impresso: parece especialista
  mudar(r, 'atr.for', '14');
  assert.equal(r.ficha.pericias.atletismo, 1); // +2 e proficiência +3
  assert.equal(r.ficha.resist.for, false); // +2 impresso é só o modificador
  mudar(r, 'atr.des', '10');
  assert.equal(r.ficha.iniciativaBonus, 2);
});

test('proficiência marcada pela pessoa não é desfeita ao mudar um número', () => {
  const r = criarRascunho(dados());
  mudar(r, 'pericias.arcanismo', 0);
  mudar(r, 'pericias.furtividade', 2);
  mudar(r, 'atr.int', '16');
  assert.equal(r.ficha.pericias.arcanismo, 0);
  assert.equal(r.ficha.pericias.furtividade, 2);
});

test('trocar a classe mantém o nível, e as magias vão para a classe nova', () => {
  const r = criarRascunho(dados());
  mudar(r, 'classes.0.classe', 'feiticeiro');
  mudar(r, 'classes.0.nivel', '7');
  const f = concluir(r);
  assert.deepEqual([f.classes[0].classe, f.classes[0].nivel, f.classes[0].dv], ['feiticeiro', 7, 'd6']);
  assert.ok(f.magia.lista.every((m) => m.classeUid === f.classes[0].uid));
});

test('PV atual acompanha o máximo digitado quando não veio no PDF', () => {
  const d = dados();
  delete d.pvMax;
  const r = criarRascunho(d);
  mudar(r, 'pv.max', '33');
  assert.deepEqual([concluir(r).pv.max, concluir(r).pv.atual], [33, 33]);
});

test('o que a pessoa desmarca não entra na ficha', () => {
  const r = criarRascunho(dados());
  mudar(r, 'fora.ataques.1', false);
  mudar(r, 'fora.inventario.0', false);
  mudar(r, 'atr.des', '16'); // refazer as contas não traz o item de volta
  const f = concluir(r);
  assert.deepEqual(f.ataques.map((a) => a.nome), ['Adaga']);
  assert.deepEqual(f.inventario.map((i) => i.nome), ['Tocha']);
});

test('a tela mostra os textos do PDF sempre como texto', () => {
  const d = dados();
  d.nome = '<img src=x onerror=1>';
  d.equipamento = '<script>1</script>';
  const html = htmlConferencia(criarRascunho(d));
  assert.ok(!/<img|<script/.test(html));
  assert.match(html, /Carisma/);
});
