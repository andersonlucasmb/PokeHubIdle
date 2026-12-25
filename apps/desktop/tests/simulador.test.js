import test from 'node:test';
import assert from 'node:assert/strict';
import { confere, fichaLimpa, formasSeguintes, golpesDaEspecie, listaDeEspecies, niveisDaTabela, oQueRende, porNivel, simular, temAsFormulas } from '../src/simulador.js';

// Um "jogo" de mentira com os mesmos nomes de função: o teste confere o que o hub pergunta e como monta a resposta.
const base = (n) => ({ baseHp: n, baseAtk: n, baseDef: n, baseSpAtk: n - 10, baseSpDef: n, baseSpeed: n });
const especies = new Map([
  [1, { pokeId: 1, name: 'Um', type1: 'GRASS', type2: null, ...base(50), attacks: [{ name: 'Folha', type: 'GRASS', power: 40, learnLevel: 1, cooldownMs: 10_000 }, { name: 'Raio', type: 'GRASS', category: 'SPECIAL', power: 120, learnLevel: 200, cooldownMs: 30_000 }] }],
  [2, { pokeId: 2, name: 'Dois', type1: 'GRASS', type2: 'POISON', ...base(80), attacks: [] }],
  [3, { pokeId: 3, name: 'Mega Dois', type1: 'GRASS', type2: 'POISON', ...base(120), attacks: [] }],
  [2001, { pokeId: 2001, name: 'Um', type1: 'GHOST', type2: null, ...base(60), attacks: [] }],
]);
const arena = (n, e) => (n <= 150 ? n : Math.round(150 * (n / 150) ** e));
const criarMod = () => ({
  cooldown: { cooldownGolpeComSpeed: (ms) => ms * 0.9 },
  nota: { notaDePokemon: (p) => p.potencia, poderDePokemon: (p) => p.level * 10 },
  ginasios: {
    nivelNoGinasio: (n) => arena(n, 0.45), nivelNaGuerra: (n) => arena(n, 0.2), hpDeCombateGinasio: (hp) => hp * 12,
    statsNoNivel: (p, e, n) => Object.fromEntries(['hp', 'atk', 'def', 'spAtk', 'spDef', 'speed'].map((k) => [k, Math.round((e[`base${k[0].toUpperCase()}${k.slice(1)}`] + 2 * p.ivs[k] + (p.refino[k] ?? 0)) * n / 100)])),
    melhorGolpeDoGinasio: (e, n, _s, tm) => (tm ? { name: `Z-Move ${tm}`, type: tm, power: 1800, cooldownMs: 60_000, tmElemental: true } : e.attacks.filter((a) => a.learnLevel <= n).at(-1) ?? { power: 30, cooldownMs: 2000, category: 'PHYSICAL' }),
    poderNoNivel(p, e, n) { const s = this.statsNoNivel(p, e, n); return Math.max(1, s.atk * s.hp * (s.def + s.spDef) * (p.tmElemental ? 3 : 1)); },
    compararDuelo1v1: (a, ea, b, eb, o) => ({ a: { nivel: 1, golpe: null, ef: 2 }, b: { nivel: 1, golpe: null, ef: 1 }, poderA: 10, poderB: 5, pctA: 0.7, pctB: 0.3, _t: o.tabelaTipos }),
  },
});
const mod = criarMod();
const bruto = { id: 9, speciesId: 1, level: 400, quality: 1.3, potencia: 3, shiny: false, ivs: { hp: 10, atk: 11, def: 12, spAtk: 13, spDef: 14, speed: 15 }, refino: { atk: 4 }, stats: undefined };
const proximas = (id) => ({ 1: [{ speciesId: 2, tipo: 'evolucao' }], 2: [{ speciesId: 3, tipo: 'mega' }, { speciesId: 1, tipo: 'evolucao' }] }[id] ?? []);

test('ficha: tudo dentro dos limites do jogo, e o que não foi mexido vem do pokémon', () => {
  const b = fichaLimpa(bruto);
  assert.deepEqual([b.level, b.quality, b.potencia, b.refino.atk, b.refino.hp], [400, 1.3, 3, 4, 0]);
  const f = fichaLimpa({ level: 999_999, ivs: { atk: 99, def: -3 }, quality: 7, potencia: 9, refino: { hp: 1e9, speed: 50 }, tmElemental: 'fire', tmFisico: 'sim' }, b);
  assert.deepEqual([f.level, f.ivs.atk, f.ivs.def, f.ivs.hp, f.quality, f.potencia, f.refino.hp, f.refino.atk], [20_000, 32, 1, 10, 1.8, 5, 9_999, 4]);
  assert.equal('speed' in f.refino, false);
  assert.deepEqual([f.tmElemental, f.tmFisico], ['FIRE', false]);
  assert.equal(fichaLimpa({ tmElemental: 'COISA' }, b).tmElemental, null);
  for (const lixo of [null, undefined, '', 'x', NaN, Infinity, {}, []]) assert.equal(fichaLimpa({ level: lixo }).level, 1);
});

test('PvE usa o nível inteiro; ginásio e guerra usam o nível que o jogo conta', () => {
  const r = simular({ bruto, especies, mod, proximas });
  assert.equal(r.ok, true);
  assert.deepEqual([r.depois.pve.nivel, r.depois.ginasio.nivel, r.depois.guerra.nivel], [400, arena(400, 0.45), arena(400, 0.2)]);
  assert.equal(r.mudou, false);
  assert.equal(r.depois.pve.golpe.nome, 'Raio');
  assert.equal(r.depois.guerra.golpe.nome, 'Folha'); // na guerra conta como nível 182: o Raio (200) ainda não vale
});

test('mudar o nível não mexe no "antes", e Voltar é não mandar mudança', () => {
  const r = simular({ bruto, mudancas: { level: 1000 }, especies, mod, proximas });
  assert.deepEqual([r.antes.nivel, r.depois.nivel, r.mudou], [400, 1000, true]);
  assert.ok(r.depois.pve.poder > r.antes.pve.poder);
});

test('forma: só a de agora ou uma das seguintes; espécie fora da lista é ignorada', () => {
  const ok = simular({ bruto, mudancas: { speciesId: 3 }, especies, mod, proximas });
  assert.equal(ok.depois.nome, 'Mega Dois');
  assert.deepEqual(ok.formas.map((f) => f.speciesId), [1, 2, 3]);
  assert.equal(simular({ bruto, mudancas: { speciesId: 2001 }, especies, mod, proximas }).depois.nome, 'Um');
  assert.deepEqual(formasSeguintes(1, proximas), [{ speciesId: 2, tipo: 'evolucao' }, { speciesId: 3, tipo: 'mega' }]); // em círculo não trava
});

test('tabela de níveis: o nível simulado aparece marcado, em ordem e sem repetir', () => {
  for (const n of [1, 50, 137, 2697, 10_000, 20_000]) {
    const l = niveisDaTabela(n);
    assert.ok(l.includes(n));
    assert.equal(l.length, 9);
    assert.deepEqual(l, [...new Set(l)].sort((a, b) => a - b));
  }
  const t = porNivel(fichaLimpa(bruto), especies.get(1), mod);
  assert.deepEqual(t.filter((x) => x.atual).map((x) => x.nivel), [400]);
  assert.ok(t.every((x, i) => i === 0 || x.pve > t[i - 1].pve));
});

test('o que rende: só o que dá para mudar, sem refino inútil, com Z-Move e evolução', () => {
  const pk = fichaLimpa(bruto);
  const l = oQueRende(pk, especies.get(1), mod, [{ esp: especies.get(2), tipo: 'evolucao' }]);
  assert.deepEqual([...new Set(l.map((x) => x.chave))].sort(), ['forma', 'nivel', 'refino', 'zmove']);
  assert.equal(l.some((x) => x.chave === 'refino' && x.stat === 'spAtk'), false); // este "jogo" não usa o ataque especial
  assert.equal(oQueRende({ ...pk, tmElemental: 'FIRE' }, especies.get(1), mod).some((x) => x.chave === 'zmove'), false);
});

test('golpes: recarga com a Velocidade, nível em que aprende e o que ainda falta', () => {
  const g = golpesDaEspecie(fichaLimpa({ ...bruto, level: 100 }), especies.get(1), mod);
  assert.deepEqual(g.map((x) => [x.nome, x.recargaS, x.tem, x.mesmoTipo]), [['Folha', 9, true, true], ['Raio', 27, false, true]]);
});

test('confere com o jogo: igual, diferente e sem nada para comparar', () => {
  const pk = fichaLimpa(bruto);
  const s = mod.ginasios.statsNoNivel(pk, especies.get(1), 400);
  assert.equal(confere({ stats: s, poder: 4000 }, pk, especies.get(1), mod), true);
  assert.equal(confere({ stats: { ...s, atk: s.atk * 2 } }, pk, especies.get(1), mod), false);
  assert.equal(confere({ poder: 9000 }, pk, especies.get(1), mod), false);
  assert.equal(confere({}, pk, especies.get(1), mod), null);
});

test('duelo: usa a conta do jogo; sem as fórmulas ou sem a espécie, devolve o erro em vez de quebrar', () => {
  const r = simular({ bruto, rival: { ...bruto, id: 8, speciesId: 2 }, especies, mod, proximas, tabelaTipos: { GRASS: {} } });
  assert.deepEqual([r.duelo.voce.pct, r.duelo.rival.pct, r.duelo.rival.nome, r.duelo.comTipos], [0.7, 0.3, 'Dois', true]);
  assert.equal(simular({ bruto, especies, mod: { ginasios: {} } }).ok, false);
  assert.equal(temAsFormulas(null), false);
  assert.equal(simular({ speciesId: 777, especies, mod }).ok, false);
});

test('lista de espécies: nomes repetidos levam o que os diferencia', () => {
  const l = listaDeEspecies(especies);
  assert.deepEqual(l.filter((e) => e.nome.startsWith('Um')).map((e) => e.nome), ['Um', 'Um (Outland)']);
  assert.equal(new Set(l.map((e) => e.nome)).size, l.length);
});
