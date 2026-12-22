import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agruparPorArea, areaDaConta, normalizarColunas } from '../src/flutuante-areas.js';

test('área de farm: boss recente, Outland pela hunt, o resto é Hunt', () => {
  const hunts = [{ slug: 'ruinas', area: 'outland' }, { slug: 'floresta' }];
  assert.equal(areaDaConta({ mapa: 'floresta', ultimoBossEm: 1000, agora: 1000 + 5 * 60_000 }), 'boss');
  assert.equal(areaDaConta({ mapa: 'floresta', ultimoBossEm: 1000, agora: 1000 + 11 * 60_000, hunts }), 'hunt');
  assert.equal(areaDaConta({ mapa: 'ruinas', hunts }), 'outland');
  assert.equal(areaDaConta({ mapa: 'outland-2' }), 'outland');
  assert.equal(areaDaConta({}), 'hunt');
});

test('colunas do mini e grupos por área', () => {
  assert.deepEqual(normalizarColunas({ raros: false }), { shiny: true, raros: false, capturas: true, xp: true });
  const g = agruparPorArea([{ nick: 'a', area: 'hunt' }, { nick: 'b', area: 'outland' }, { nick: 'c' }]);
  assert.deepEqual(g.map((x) => [x.area, x.contas.map((c) => c.nick)]), [['outland', ['b']], ['hunt', ['a', 'c']]]);
});
