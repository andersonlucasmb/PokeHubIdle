// Tela do jogo: o modo em que abre, o zoom dos quadros lado a lado e as preferências dela.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ZOOM_MIN, chavesDoModo, zoomDoQuadro } from '../src/tela-do-jogo.js';
import { normalizarPrefs } from '../src/avisos.js';

test('quadros: o zoom automático encolhe com o quadro e nunca passa do padrão do jogo', () => {
  assert.equal(zoomDoQuadro(700), 0.5);
  assert.equal(zoomDoQuadro(1400), 1);
  assert.equal(zoomDoQuadro(1400, 0, 0.8), 0.8);
  assert.equal(zoomDoQuadro(200), ZOOM_MIN);
  assert.equal(zoomDoQuadro(undefined), ZOOM_MIN);
});

test('quadros: o zoom escolhido vale no lugar do automático, dentro dos limites', () => {
  assert.equal(zoomDoQuadro(700, 0.65), 0.65);
  assert.equal(zoomDoQuadro(700, 0.1), ZOOM_MIN);
  assert.equal(zoomDoQuadro(700, 9), 1.5);
});

test('modo: "cena" desliga ULTRA e Economia; "jogo" não mexe em nada', () => {
  assert.match(chavesDoModo('cena'), /cfg-ultra','0'.*cfg-economia','0'/);
  assert.match(chavesDoModo('ultra'), /cfg-ultra','1'/);
  assert.match(chavesDoModo('economia'), /cfg-economia','1'/);
  assert.equal(chavesDoModo('jogo'), '');
});

test('preferências: zoom do jogo ao abrir (padrão 100%, de 50% a 150%)', () => {
  assert.deepEqual(normalizarPrefs({}).jogo, { zoom: 100, zoomQuadros: 0, modoQuadros: 'cena' });
  assert.equal(normalizarPrefs({ jogo: { zoom: 80 } }).jogo.zoom, 80);
  assert.equal(normalizarPrefs({ jogo: { zoom: 84 } }).jogo.zoom, 80);
  for (const zoom of [0, 20, 400, 'oi', null]) assert.equal(normalizarPrefs({ jogo: { zoom } }).jogo.zoom, 100, String(zoom));
  assert.equal(normalizarPrefs({ jogo: { zoomQuadros: 45 } }).jogo.zoomQuadros, 45);
  assert.equal(normalizarPrefs({ jogo: { modoQuadros: 'x' } }).jogo.modoQuadros, 'cena');
});
