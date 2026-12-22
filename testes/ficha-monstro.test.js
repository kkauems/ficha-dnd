// Ficha de personagem enviada ao mestre: vira criatura; aliado não conta XP e não mostra números.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const memoria = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
globalThis.sessionStorage ??= memoria();
globalThis.localStorage ??= memoria();

const { fichaNova } = await import('../js/regras.js');
const { criaturaDaFicha } = await import('../js/personagens/ficha-monstro.js');
const { montarPublico, lerPublico } = await import('../js/sessao/publico.js');
const { xpDoCombate, textoDoCombate } = await import('../js/mestre/registro-texto.js');

test('a ficha vira criatura com os números calculados', () => {
  const f = fichaNova();
  Object.assign(f, { nome: 'Lia', pv: { atual: 3, max: 27, temp: 0 }, ca: 15 });
  f.atr.des = 16;
  f.resist.des = true;
  f.pericias.percepcao = 1;
  f.ataques.push({ uid: 'a', nome: 'Arco', atr: 'des', prof: true, dano: '1d8', somarMod: true, tipoDano: 'perfurante' });
  const { criatura: c, iniciativa } = criaturaDaFicha(f);
  assert.equal(c.nome, 'Lia');
  assert.equal(c.pv, 27, 'PV máximo, não o atual');
  assert.equal(c.ca, 15);
  assert.equal(iniciativa, 3);
  assert.equal(c.salv.des, 5);
  assert.equal(c.pericias, 'Percepção +2');
  assert.equal(c.acoes[0].acerto, 5);
  assert.equal(c.acoes[0].dano, '1d8+3');
});

test('aliado: os jogadores veem só o estado, e a queda dele não vale XP', () => {
  const lista = [
    { uid: 'a', tipo: 'mon', aliado: true, nome: 'Lia', pv: 4, pvMax: 20, cond: [], xp: 0 },
    { uid: 'b', tipo: 'mon', nome: 'Orc', pv: 0, pvMax: 15, cond: [], xp: 100 },
  ];
  const combate = { lista, vez: 'a', rodada: 1, derrotados: [], quedas: [] };
  const publico = montarPublico({ nome: 'X', combate, ordem: lista, participantes: [], contaDoCartao: () => '', opcoes: { grupo: 'exato', inimigos: 'nada' } });
  const [lia] = lerPublico(JSON.stringify(publico)).lista;
  assert.equal(lia.aliado, true);
  assert.equal(lia.estado, 'muito-ferido');
  assert.equal(lia.pv, null);
  assert.equal(xpDoCombate(combate), 100);
  assert.ok(!textoDoCombate(combate).includes('Lia'));
});

test('a ficha escondida no PDF volta inteira, sem diário nem foto', async () => {
  const { embutirFicha, fichaEmbutida } = await import('../js/pdf/dados-embutidos.js');
  const f = fichaNova();
  f.nome = 'Lía 🐉';
  f.historia.foto = 'data:image/png;base64,AAAA';
  f.diario.campanha = 'segredo';
  f.ajuda.linkMagia = 'https://exemplo';
  f.tracos = 'texto que o PDF não mostra';
  f.companheiros = [{ uid: 'c', nome: 'Corvo', notas: 'segredo' }];
  f.magia.lista = [{ nome: 'Luz', nivel: 0, notas: 'lembrete' }];
  f.pv.max = 31;
  const volta = JSON.parse(fichaEmbutida(embutirFicha(f, { descricoes: false })));
  assert.equal(volta.ajuda, undefined);
  assert.equal(volta.tracos, undefined);
  assert.equal(volta.companheiros, undefined);
  assert.equal(volta.magia.lista[0].notas, '');
  assert.equal(volta.pv.max, 31);
  assert.equal(volta.nome, 'Lía 🐉');
  assert.equal(volta.historia.foto, undefined);
  assert.equal(volta.diario, undefined);
  assert.equal(fichaEmbutida('qualquer coisa'), '');
});
