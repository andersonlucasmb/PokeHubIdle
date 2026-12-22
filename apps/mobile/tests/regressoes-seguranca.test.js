import test from 'node:test';
import assert from 'node:assert/strict';
import { motivoParaRecusar, veioDoJogo } from '../nucleo/hunt/modulo-confiavel.js';

test('módulo do jogo que mexe na ponte nativa ou importa de fora não roda', () => {
  for (const r of ['window.Capacitor.Plugins.PokeHub', "import x from 'https://exemplo.invalid/x.mjs';", "import 'data:text/javascript,1';", 'androidBridge.postMessage(1)']) assert.ok(motivoParaRecusar(r), r);
  assert.equal(motivoParaRecusar("import { a } from './x.mjs'; export const b = a;"), null);
  assert.equal(veioDoJogo({ url: 'https://exemplo.invalid/' }), false);
});
