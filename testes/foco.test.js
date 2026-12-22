import './apoio/fetch-local.js';
import './apoio/dom-minimo.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { focarDeNovo } from '../js/ui/foco.js';

const elemento = (tagName, rotulo = null) => ({
  tagName, focos: 0, focus() { this.focos++; }, closest: () => rotulo,
});
const comToque = (toque, fn) => {
  globalThis.matchMedia = () => ({ matches: toque });
  try { fn(); } finally { delete globalThis.matchMedia; }
};

test('tela de toque: não foca o select (o iPhone reabriria o menu), e sim o rótulo dele', () => {
  comToque(true, () => {
    const rotulo = elemento('LABEL');
    const sel = elemento('SELECT', rotulo);
    focarDeNovo(sel);
    assert.equal(sel.focos, 0);
    assert.equal(rotulo.focos, 1);
    assert.equal(rotulo.tabIndex, -1);
    const solto = elemento('SELECT');
    focarDeNovo(solto);
    assert.equal(solto.focos, 0);
  });
});

test('mouse e teclado continuam focando o select; outros elementos, sempre', () => {
  comToque(false, () => {
    const sel = elemento('SELECT', elemento('LABEL'));
    focarDeNovo(sel);
    assert.equal(sel.focos, 1);
  });
  comToque(true, () => {
    const botao = elemento('BUTTON');
    focarDeNovo(botao);
    assert.equal(botao.focos, 1);
  });
  assert.doesNotThrow(() => focarDeNovo(null));
});
