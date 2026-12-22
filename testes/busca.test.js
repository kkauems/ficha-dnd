// Testes da busca na ficha inteira (js/busca/indice.js): acentos, trecho marcado e pontuação.
import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { semAcento, semAcentoRapido, trechoBusca, procurar, indiceBusca, GRUPOS_BUSCA } from '../js/busca/indice.js';

test('semAcento: tira acentos e maiúsculas sem mudar o tamanho', () => {
  const t = semAcento('Ação Mágica');
  assert.equal(t.join(''), 'acao magica');
  assert.equal(t.length, 'Ação Mágica'.length);
});

test('semAcentoRapido: igual ao semAcento em todos os textos do índice', () => {
  definirFicha(fichaNova());
  for (const e of indiceBusca()) {
    for (const t of [e.titulo, ...e.campos.map(([, x]) => x)]) assert.equal(semAcentoRapido(t), semAcento(t).join(''));
  }
  assert.equal(semAcentoRapido(null), '');
});

test('procurar: a mesma lista serve para várias buscas seguidas', () => {
  const f = fichaNova();
  f.diario.npcs.push({ uid: 'n1', nome: 'Bartolo', papel: 'Taverneiro', local: '', atitude: '', notas: 'Devolveu a poção' });
  definirFicha(f);
  const lista = indiceBusca();
  for (const q of ['b', 'bartolo', 'pocao', 'fogo', 'cobertura', 'zzz']) {
    const resumo = (res) => res.map((r) => [r.e.titulo, r.pontos, r.campo, r.trecho]);
    assert.deepEqual(resumo(procurar(q, lista)), resumo(procurar(q)), q);
  }
  assert.match(procurar('pocao', lista).find((r) => r.e.titulo === 'Bartolo').trecho, /<mark>poção<\/mark>/);
});

test('trechoBusca: marca o termo no texto original, com acento', () => {
  assert.equal(trechoBusca('Poção de cura', ['pocao']), '<mark>Poção</mark> de cura');
  assert.equal(trechoBusca('Nada aqui', ['xyz']), 'Nada aqui');
});

// O índice tira o texto puro do HTML do guia: aqui basta apagar as marcas.
document.createElement = () => ({ set innerHTML(h) { this.textContent = String(h).replace(/<[^>]*>/g, ''); } });

test('procurar: acha NPC do diário e título vale mais que o texto', () => {
  const f = fichaNova();
  f.diario.npcs.push({ uid: 'n1', nome: 'Bartolo', papel: 'Taverneiro', local: '', atitude: '', notas: '' });
  f.diario.npcs.push({ uid: 'n2', nome: 'Lia', papel: '', local: '', atitude: '', notas: 'Irmã do Bartolo' });
  definirFicha(f);
  const res = procurar('bartolo').filter((r) => r.e.grupo === 'Diário');
  assert.deepEqual(res.map((r) => r.e.titulo), ['Bartolo', 'Lia']);
  assert.equal(procurar('   ').length, 0);
});

test('procurar: acha talento, ferramenta, origem, tempo livre e treino do Guia de Xanathar', () => {
  const f = fichaNova();
  f.talentos.push({ uid: 't1', id: 'xge-bountiful-luck', atr: '', pericia: '', nota: '' });
  f.ferramentas.push({ uid: 'f1', id: 'xge-suprimentos-alquimista', nivel: 1, atr: '', nota: '' });
  f.historia.origem.push({ uid: 'o1', tabela: 'pais', texto: 'Só a mãe criou você', nota: '' });
  f.diario.tempoLivre.push({ uid: 'l1', atividade: 'trabalho', data: '', dias: 1, custo: 0, complicacao: '', resultado: 'Fui ferreiro' });
  f.diario.treinos.push({ uid: 'r1', alvo: 'Língua Anã', meta: 250, custoDia: 1, dias: 0, feito: false });
  definirFicha(f);
  const acha = (q, grupo, aba) => assert.ok(procurar(q).some((r) => r.e.grupo === grupo && r.e.aba === aba), q);
  acha('sorte abundante', 'Características', 'caracteristicas');
  acha('alquimista', 'Ficha', 'pericias');
  acha('mãe criou', 'História', 'historia');
  acha('ferreiro', 'Diário', 'diario');
  acha('anã', 'Diário', 'diario');
});

test('procurar: todo resultado cai num grupo que a janela de busca mostra', () => {
  for (const r of procurar('a')) assert.ok(GRUPOS_BUSCA.includes(r.e.grupo), r.e.grupo);
});
