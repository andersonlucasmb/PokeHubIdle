import test from 'node:test';
import assert from 'node:assert/strict';
import { VendaNpcAuto, motivosEspecial, paraVender } from '../src/venda-npc.js';
import { Guardiao } from '../src/guardiao.js';

const pk = (id, extra = {}) => ({ id, speciesId: 16, nome: 'Pidgey', level: 30, potencia: 2, shiny: false, slot: null, nota: 2, ...extra });
const conta = (pokemons, travados = []) => ({ activeId: 1, pokemons, automation: { pokemonTravado: travados } });
const nota = (p) => p.nota ?? null;
// Os módulos do jogo carregados: sem eles o hub não sabe quem é lendário e não vende nada.
const jogo = { mistico: { ehLendarioOuMitico: (id) => id === 150 } };

test('Venda NPC: só Depot, fora da Coleção, sem especial e com nota abaixo do limite', () => {
  const c = conta([
    pk(1), // ativo
    pk(2, { slot: 1 }), // equipe
    pk(3, { starter: true }),
    pk(4), // na Coleção
    pk(5, { heldItemId: 900 }),
    pk(6, { shiny: true }),
    pk(7, { level: 101 }),
    pk(8, { potencia: 5 }),
    pk(9, { nota: 3.5 }), // no limite: não vende
    pk(10, { nota: null }), // sem nota: não vende
    pk(11, { tmAoe: true }),
    pk(12, { speciesId: 3006 }), // Mega
    pk(13), pk(14, { nota: 3.49 }),
  ], [4]);
  assert.deepEqual(paraVender(c, { mod: jogo, nota }).map((x) => x.pk.id), [13, 14]);
  assert.deepEqual(paraVender(c, { mod: jogo, nota, notaLimite: 6 }).map((x) => x.pk.id), [9, 13, 14]);
  assert.deepEqual(motivosEspecial(pk(1, { shiny: true, refino: { atk: 2 } })), ['shiny', 'refino']);
  const mod = { especiais: { motivosEspecial: () => [{ motivo: 'lendario' }] } };
  assert.equal(paraVender(conta([pk(20)]), { nota, mod }).length, 0, 'usa o módulo do jogo quando há');
});

test('Venda NPC: desligada não faz nada; ligada vende um por vez e espera sumir do Depot', () => {
  const v = new VendaNpcAuto({ intervaloMs: 0 });
  let c = conta([pk(13), pk(14)]);
  assert.equal(v.passo('A', c, { nota, agora: 1 }), null, 'desligada por padrão');
  const r = v.passo('A', c, { ligado: true, mod: jogo, nota, agora: 10 });
  assert.deepEqual(r.enviar, { t: 'shop.sellPokemon', pokemonId: 13 });
  assert.equal(v.passo('A', c, { ligado: true, mod: jogo, nota, agora: 20 }), null, 'esperando o jogo');
  c = conta([pk(14)]);
  assert.deepEqual(v.passo('A', c, { ligado: true, mod: jogo, nota, agora: 30 }).enviar, { t: 'shop.sellPokemon', pokemonId: 14 });
  assert.equal(v.estado('A').vendidos, 1);
});

test('Venda NPC: 3 recusas param por 30 min; limite por hora', () => {
  const v = new VendaNpcAuto({ intervaloMs: 0, esperaMs: 10 });
  const c = conta([pk(13)]);
  const r = [100, 200, 300, 400].map((t) => v.passo('A', c, { ligado: true, mod: jogo, nota, agora: t }));
  assert.ok(r[0].enviar && r[1].enviar && r[2].enviar);
  assert.ok(r[3].parou);
  const w = new VendaNpcAuto({ intervaloMs: 0, maxPorHora: 1 });
  assert.ok(w.passo('B', conta([pk(13), pk(14)]), { ligado: true, mod: jogo, nota, agora: 1 }).enviar);
  assert.equal(w.passo('B', conta([pk(14)]), { ligado: true, mod: jogo, nota, agora: 2 }), null, 'uma por hora');
});

test('Venda NPC: arquivo do jogo adulterado ou mudado não libera especial nem lendário', () => {
  const falso = { vendaEspeciais: { motivosEspecial: () => [] }, mistico: { ehLendarioOuMitico: () => false } };
  for (const extra of [{ shiny: true }, { level: 300 }, { potencia: 5 }, { speciesId: 150 }, { speciesId: 3006 }, { tmAoe: true }]) assert.deepEqual(paraVender(conta([pk(20, extra)]), { nota, mod: falso }), [], JSON.stringify(extra));
  for (const quebrado of [() => null, () => 'x', () => { throw new Error('x'); }]) assert.deepEqual(paraVender(conta([pk(20)]), { nota, mod: { vendaEspeciais: { motivosEspecial: quebrado } } }).length <= 1, true);
  assert.deepEqual(paraVender(conta([pk(20)]), { nota, mod: { vendaEspeciais: { motivosEspecial: () => { throw new Error('x'); } } } }), [], 'na dúvida, não vende');
  assert.equal(paraVender(conta([pk(20)]), { nota, mod: falso }).length, 1);
});

test('Venda NPC: sem os módulos do jogo não vende nada (não dá para saber quem é lendário)', () => {
  const lendario = conta([pk(20, { speciesId: 150 })]);
  assert.deepEqual(paraVender(lendario, { nota }), []);
  assert.deepEqual(paraVender(lendario, { nota, mod: {} }), []);
  assert.deepEqual(paraVender(lendario, { nota, mod: jogo }), [], 'com o módulo, o lendário fica de fora');
  assert.equal(paraVender(conta([pk(21)]), { nota, mod: jogo }).length, 1);
});

test('Venda NPC: cabe no limite do Guardião com folga, e pedido segurado não gasta a cota', () => {
  const v = new VendaNpcAuto();
  assert.ok(60_000 / v.intervaloMs <= 5, 'no máximo metade dos 10 comandos por minuto');
  const w = new VendaNpcAuto({ intervaloMs: 0, maxPorHora: 1 });
  const c = conta([pk(13)]);
  assert.ok(w.passo('A', c, { ligado: true, mod: jogo, nota, agora: 1 }).enviar);
  w.segurado('A');
  assert.ok(w.passo('A', c, { ligado: true, mod: jogo, nota, agora: 2 }).enviar, 'a cota da hora não foi gasta');
});

test('Venda NPC: o Guardião deixa vender um por id e nunca o "Vender todo o Depot"', () => {
  const g = new Guardiao({ comandosPorMinuto: 100 });
  const ok = (m) => g.avaliar('Conta', m).ok;
  assert.equal(ok({ t: 'shop.sellPokemon', pokemonId: 123 }), true);
  assert.equal(ok({ t: 'shop.sellPokemon', pokemonId: 0 }), false);
  assert.equal(ok({ t: 'shop.sellPokemon', pokemonId: 1, extra: 1 }), false);
  assert.equal(ok({ t: 'shop.sellAllPokemons', ateId: 999 }), false);
});
