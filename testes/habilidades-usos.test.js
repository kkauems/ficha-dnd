import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import './apoio/armazenamento-falso.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaNova, novaClasse } from '../js/regras.js';
import { definirFicha } from '../js/nucleo/estado.js';
import { executar } from '../js/nucleo/acoes.js';
import { presetDaHab, recursoDaHab } from '../js/abas/habilidades-usos.js';
import { recargaDe } from '../js/nucleo/calculos.js';

function fichaTeste() {
  const f = fichaNova();
  const c = novaClasse('barbaro'); c.nivel = 5;
  f.classes = [c];
  definirFicha(f);
  return { f, c };
}

test('habilidade com recurso pronto: cria o recurso do preset e o acha de novo', () => {
  const { f, c } = fichaTeste();
  assert.equal(presetDaHab('Fúria', c.uid).id, 'furia');
  assert.equal(recursoDaHab('k', 'Fúria', c.uid), -1);
  executar('hab-usos', { dataset: { chave: 'k', nome: 'Fúria', classe: c.uid } });
  assert.equal(f.recursos.length, 1);
  assert.equal(f.recursos[0].max, 3);
  assert.equal(recursoDaHab('k', 'Fúria', c.uid), 0);
});

test('habilidade sem preset: recurso próprio ligado pela chave, recarga pela habilidade', () => {
  const { f, c } = fichaTeste();
  executar('hab-usos', { dataset: { chave: 'classe|x|golpe', nome: 'Golpe de Sorte', classe: c.uid } });
  const r = f.recursos[0];
  assert.equal(r.hab, 'classe|x|golpe');
  assert.equal(r.recarga, 'curto');
  assert.equal(recursoDaHab('classe|x|golpe', 'Golpe de Sorte', c.uid), 0);
  assert.equal(recargaDe(r), 'curto'); // os descansos zeram os usos dos recursos por esta recarga
});

test('característica própria: usos ligados pelo uid, recarga padrão longo', () => {
  const { f } = fichaTeste();
  f.caracteristicas.push({ uid: 'minha', nome: 'Talento Sortudo', origem: 'Talento', tipo: 'R', descricao: '' });
  assert.equal(recursoDaHab('minha', 'Talento Sortudo', ''), -1);
  executar('hab-usos', { dataset: { chave: 'minha', nome: 'Talento Sortudo', classe: '' } });
  assert.equal(f.recursos[0].hab, 'minha');
  assert.equal(f.recursos[0].recarga, 'longo');
  assert.equal(recursoDaHab('minha', 'Talento Sortudo', ''), 0);
});
