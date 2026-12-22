import assert from 'node:assert/strict';
import { test } from 'node:test';
import { curto, dadosDoCartao, horasMinutos } from '../nucleo/cartao.js';

test('cartão: drops da sessão, mochila com estoque baixo, treinador e lucro', () => {
  const d = dadosDoCartao({
    metricas: { raros: { bossTokens: 15, fragChave: 2 }, drops: { 70018: 1 }, xpTreinador: 3_442_013_216, ouro: 146_481_348, abates: 179_855 },
    ritmo: { xpTreinadorH: 20_630_714, ouroH: 877_979, abatesH: 1078 },
    inv: { bolas: [{ id: 1, nome: 'Ultra', qtd: 5000, gastoH: 100 }, { id: 2, nome: 'Poke', qtd: 0 }], pocoes: [{ id: 5, nome: 'Small', qtd: 35, gastoH: 30 }], revives: [] },
    bonus: { tr: 2.25, itens: [{ nome: 'VIP', mult: 1.5, quem: 'ambos' }, { nome: 'Evento', mult: 1.5, quem: 'ambos' }, { nome: 'XP Boost Pokémon', mult: 2, quem: 'pokemon' }] },
    custos: { lucro: 146_473_867, lucroH: 877_000 },
    msOnline: (166 * 60 + 49) * 60_000,
  });
  assert.deepEqual(d.drops.map((x) => x.n), [15, 2, 0, 0, 1]);
  assert.deepEqual(d.mochila.map((x) => [x.id, x.baixo]), [[1, false], [5, true]]);
  assert.equal(d.treinador.bonusPct, 125);
  assert.deepEqual(d.treinador.selos, [{ nome: 'VIP', pct: 50 }, { nome: 'Evento', pct: 50 }]);
  assert.equal(d.lucro, 146_473_867);
  assert.equal(horasMinutos(d.tempoMs), '166:49');
  assert.equal(curto(20_630_714), '20,6 mi');
  assert.equal(curto(877_979), '878 mil');
  assert.equal(curto(1078), '1.078');
  assert.equal(curto(3_442_013_216), '3,4 bi');
});

test('cartão: estilo novo por padrão; o antigo fica guardado', async () => {
  const { normalizarPrefs } = await import('../nucleo/avisos.js');
  assert.equal(normalizarPrefs({}).cartao.estilo, 'novo');
  assert.equal(normalizarPrefs({ cartao: { estilo: 'antigo' } }).cartao.estilo, 'antigo');
  assert.equal(normalizarPrefs({ cartao: { estilo: 'outro' } }).cartao.estilo, 'novo');
});
