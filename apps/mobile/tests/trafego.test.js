import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contarMensagem, novoTrafego, resumoDoTrafego } from '../nucleo/trafego.js';

test('tráfego: média por minuto só dos minutos completos', () => {
  const tr = novoTrafego();
  const t0 = 10 * 60_000;
  for (let i = 0; i < 30; i++) contarMensagem(tr, 'batalha', 1024, t0 + i * 1000);
  for (let i = 0; i < 10; i++) contarMensagem(tr, 'estado', 2048, t0 + 60_000 + i * 1000);
  assert.equal(resumoDoTrafego(tr, t0 + 30_000), null, 'ainda sem minuto completo');
  const r = resumoDoTrafego(tr, t0 + 125_000);
  assert.equal(r.minutos, 2);
  assert.equal(r.porMin, 20);
  assert.equal(r.kbPorMin, 25);
  assert.deepEqual(r.tipos.map((x) => x.t), ['batalha', 'estado']);
  contarMensagem(tr, 'x', 1, t0 + 20 * 60_000);
  assert.ok(tr.minutos.size <= 11, 'janela de 10 min');
});
