import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { constantesDoWelcome, normalizarHunts, pokemonParaMotor, semSensiveis } from '../src/hunt/consulta.js';
import { carregarJogo } from '../src/hunt/jogo-online.js';
import { ampliar, dano, ranquear, tempoMorto } from '../src/hunt/motor.js';

const tabelaTipos = { WATER: { FIRE: 2, GRASS: 0.5 }, FIRE: { GRASS: 2, WATER: 0.5 }, NORMAL: {} };
const mod = {
  cooldown: { cooldownGolpeComSpeed: (ms) => ms },
  recompensa: { xpPorDerrota: (h, n) => Math.floor((6 * n * n) / 10) + 8, ouroPorDerrotaHunt: (h, n) => 36 * n },
  tipos: { efetividade: (a, d1, d2, t) => (t[a]?.[d1] ?? 1) * (d2 ? (t[a]?.[d2] ?? 1) : 1) },
};
const especie = (pokeId, name, type1, golpes) => ({ pokeId, name, type1, baseHp: 50, baseAtk: 60, baseDef: 50, baseSpAtk: 60, baseSpDef: 50, baseSpeed: 60, attacks: golpes });
const especies = new Map([
  [1, especie(1, 'Peixe', 'WATER', [{ name: 'Jato', power: 60, type: 'WATER', category: 'SPECIAL', cooldownMs: 8000, learnLevel: 1 }])],
  [2, especie(2, 'Chama', 'FIRE', [{ name: 'Brasa', power: 40, type: 'FIRE', category: 'SPECIAL', cooldownMs: 6000, learnLevel: 1 }])],
  [3, especie(3, 'Folha', 'GRASS', [{ name: 'Folhada', power: 40, type: 'GRASS', category: 'SPECIAL', cooldownMs: 6000, learnLevel: 1 }])],
]);
const hunts = [
  { slug: 'chama', nome: 'Chama', nivel: 20, especies: [{ pokeId: 2, pontos: 10 }] },
  { slug: 'folha', nome: 'Folha', nivel: 20, especies: [{ pokeId: 3, pontos: 10 }] },
  { slug: 'alta', nome: 'Alta', nivel: 500, especies: [{ pokeId: 2, pontos: 10 }] },
];
const consts = { tabelaTipos, ampliacaoHunt: 1.5, multHpSelvagem: 5, multDanoSelvagem: 1.8 };
const pokemon = { speciesId: 1, level: 50, stats: { hp: 120, atk: 70, def: 60, spAtk: 90, spDef: 60, speed: 70 }, ivs: { speed: 16 } };

test('dano e ampliação seguem a fórmula do jogo', () => {
  assert.equal(ampliar(2, 1.5), 2.5);
  assert.equal(ampliar(0.5, 1.5), 0.5 / 1.5);
  assert.equal(ampliar(0, 1.5), 0);
  const d = dano(50, 60, 100, 100, true, 1);
  assert.ok(Math.abs(d - ((22 * 60) / 50 + 2) * 1.5 * 0.925) < 1e-9);
  assert.equal(tempoMorto(3.41, 0), 3.41);
  assert.ok(Math.abs(tempoMorto(3.41, 100) - 1.99) < 0.01, 'luta longa: sobra a caminhada mínima e a pausa da onda');
});

test('ranking: vantagem de tipo vem primeiro, hunt acima do treinador fica bloqueada', async () => {
  const r = await ranquear({ pokemon, especies, hunts, consts, mod, nivelTreinador: 100 });
  const porSlug = Object.fromEntries(r.linhas.map((l) => [l.slug, l]));
  assert.ok(porSlug.chama.xpH > porSlug.folha.xpH, 'água contra fogo rende mais que contra planta');
  assert.ok(porSlug.chama.lutaS < porSlug.folha.lutaS);
  assert.equal(porSlug.alta.liberada, false);
  assert.ok(porSlug.alta.inviavel || porSlug.alta.umHit, 'nível 500 contra um nível 50: não mata ou morre de um golpe');
});

test('welcome: acha as hunts e as constantes em qualquer lugar da mensagem', () => {
  const m = { t: 'welcome', dados: { mapa: { hunts: [{ slug: 'x', name: 'X', level: 7, spawns: [{ speciesId: 3, points: 4 }] }] } }, cliente: { ampliacaoHunt: 1.5, multHpSelvagem: 5 }, tabelaTipos };
  const h = normalizarHunts([{ slug: 'x', name: 'X', level: 7, spawns: [{ speciesId: 3, points: 4 }] }]);
  assert.deepEqual(h, [{ slug: 'x', nome: 'X', regiao: null, nivel: 7, totalSpawns: undefined, especies: [{ pokeId: 3, pontos: 4 }] }]);
  const c = constantesDoWelcome(m);
  assert.equal(c.ampliacaoHunt, 1.5);
  assert.equal(c.multHpSelvagem, 5);
  assert.ok(c.tabelaTipos.WATER);
});

test('pokémon da conta: usa os stats do jogo quando vêm, senão a fórmula', () => {
  const nota = { QUALIDADE_MIN: 0.8, QUALIDADE_MAX: 1.8, POTENCIA_MIN: 1, POTENCIA_MAX: 5, IV_POR_STAT: { min: 1, max: 32 }, EXPO_QUALIDADE: { hp: 0.95, atk: 0.8, def: 0.8, spAtk: 0.8, spDef: 0.8, speed: 0.95 }, multDeNascenca: () => 1 };
  const comStats = pokemonParaMotor({ id: 9, speciesId: 1, level: 50, stats: pokemon.stats }, especies, { nota });
  assert.equal(comStats.origem, 'jogo');
  const semStats = pokemonParaMotor({ id: 9, speciesId: 1, level: 100, ivs: { hp: 16, atk: 16, def: 16, spAtk: 16, spDef: 16, speed: 16 }, quality: 1 }, especies, { nota });
  assert.equal(semStats.origem, 'formula');
  assert.equal(semStats.stats.atk, 60 + 32); // (base + 2×IV) × 100/100
  assert.match(pokemonParaMotor({ speciesId: 999, level: 1 }, especies, { nota }).erro, /999/);
});

test('diagnóstico nunca leva campo com cara de credencial', () => {
  const s = semSensiveis({ nick: 'a', token: 'x', sessao: 'y', email: 'z', pokemon: { level: 3, authKey: 'k' } });
  assert.deepEqual(s, { nick: 'a', pokemon: { level: 3 } });
});

test('dados do jogo: baixa os módulos com as dependências, roda no cercado e guarda o original', async () => {
  const site = {
    'https://pokeidle.io/shared/cooldown-golpes.mjs': "import { base } from './base.mjs';\nexport const cooldownGolpeComSpeed = (ms) => ms - base;",
    'https://pokeidle.io/shared/base.mjs': 'export const base = 1;',
    'https://pokeidle.io/shared/recompensa-hunt.mjs': "export * from '../util.mjs';\nexport const xpPorDerrota = () => 1;",
    'https://pokeidle.io/util.mjs': 'export const raiz = true;',
    'https://pokeidle.io/assets/creatures.json': JSON.stringify({ creatures: [{ pokeId: 1, name: 'A' }] }),
  };
  const buscar = async (url) => (url in site ? { ok: true, status: 200, text: async () => site[url] } : { ok: false, status: 404, text: async () => '' });
  const pasta = mkdtempSync(join(tmpdir(), 'jogo-'));
  const jogo = await carregarJogo({ pasta, buscar });
  assert.equal(jogo.mod.cooldown.cooldownGolpeComSpeed(10), 9);
  assert.equal(jogo.mod.recompensa.raiz, true);
  assert.equal(jogo.especies.get(1).name, 'A');
  assert.match(readFileSync(join(pasta, 'jogo', 'shared', 'recompensa-hunt.mjs'), 'utf8'), /'\.\.\/util\.mjs'/);
  const deNovo = await carregarJogo({ pasta, buscar: async () => { throw new Error('sem rede'); } });
  assert.equal(deNovo.mod.cooldown.cooldownGolpeComSpeed(10), 9, 'sem rede, usa a cópia guardada');
});

test('tipo do dia: o pokémon do tipo bate ×2 e o selvagem do tipo aguenta ×4; o Shield anula o lado dele', async () => {
  const mult = (tipo, atacante, defensor) => (atacante.includes(tipo) ? 2 : 1) / (defensor.includes(tipo) ? 4 : 1);
  const base = await ranquear({ pokemon, especies, hunts, consts, mod, nivelTreinador: 100 });
  const comDia = await ranquear({ pokemon, especies, hunts, consts, mod, nivelTreinador: 100, sazonal: { tipo: 'FIRE', escudo: false, mult } });
  const comShield = await ranquear({ pokemon, especies, hunts, consts, mod, nivelTreinador: 100, sazonal: { tipo: 'FIRE', escudo: true, mult } });
  const chama = (r) => r.linhas.find((l) => l.slug === 'chama');
  assert.ok(chama(comDia).lutaS > chama(base).lutaS * 2, 'selvagem de Fogo no dia de Fogo aguenta muito mais');
  assert.ok(Math.abs(chama(comShield).lutaS - chama(base).lutaS) < 0.05, 'com o Shield ele volta ao normal');
});

test('multiplicador de tipo como o jogo mostra: ×0,25 quando os dois tipos resistem', async () => {
  const { rotuloMultTipo } = await import('../src/hunt/motor.js');
  assert.equal(rotuloMultTipo(0.25), '×0,25');
  assert.equal(rotuloMultTipo(0.5), '×0,5');
  assert.equal(rotuloMultTipo(0), '×0');
  assert.equal(rotuloMultTipo(1), '×1');
  assert.equal(rotuloMultTipo(2), '×2');
  assert.equal(rotuloMultTipo(4), '×4');
  assert.equal(rotuloMultTipo(null), '');
});

test('a linha da hunt traz o multiplicador de tipo sem a ampliação (×2 água contra fogo, ×0,5 contra planta)', async () => {
  const r = await ranquear({ pokemon, especies, hunts, consts, mod, nivelTreinador: 100 });
  const porSlug = Object.fromEntries(r.linhas.map((l) => [l.slug, l]));
  assert.equal(porSlug.chama.multTipo, 2);
  assert.equal(porSlug.folha.multTipo, 0.5);
});

test('dados do jogo: falha passageira não estraga a cópia boa, e a carga incompleta se completa depois', async () => {
  const dados = new Map();
  const armazemNaMemoria = (agora) => ({ ler: async (k) => dados.get(k) ?? null, gravar: async (k, texto) => { dados.set(k, { texto, em: agora() }); } });
  const { carregarJogo: carregar } = await import('../src/hunt/dados-do-jogo.js');
  const { novoMotor } = await import('../src/hunt/motor-js.js');
  const site = {
    'https://pokeidle.io/shared/taxa-mercado.mjs': 'export const TAXA_GOLD = 0.15;',
    'https://pokeidle.io/assets/creatures.json': JSON.stringify({ creatures: [{ pokeId: 1, baseHp: 10 }] }),
    'https://pokeidle.io/assets/creatures-audit-overrides.json': JSON.stringify({ overrides: [{ pokeId: 1, baseHp: 99 }] }),
  };
  let ruim = () => null; // url -> resposta especial
  const buscar = async (url) => { const x = ruim(url); if (x) return x(); return url in site ? { ok: true, status: 200, text: async () => site[url] } : { ok: false, status: 404, text: async () => '' }; };
  let agora = 1e12;
  const armazem = armazemNaMemoria(() => agora);
  const ir = async () => { const j = await carregar({ armazem, buscar, novoMotor, agora }); const r = { hp: j.especies.get(1)?.baseHp, taxa: j.mod.taxa?.TAXA_GOLD, faltando: j.faltando }; j.fechar(); return r; };
  const semRede = () => { throw new Error('sem rede'); };
  ruim = (u) => (/overrides|taxa/.test(u) ? semRede : null);
  assert.deepEqual(await ir(), { hp: 10, taxa: undefined, faltando: ['shared/taxa-mercado.mjs', 'assets/creatures-audit-overrides.json'] });
  ruim = () => null;
  assert.deepEqual(await ir(), { hp: 99, taxa: 0.15, faltando: [] }, 'a rede voltou');
  for (const falha of [() => ({ ok: false, status: 404, text: async () => '' }), () => ({ ok: true, status: 200, text: async () => '<!doctype html><p>manutenção' }), () => ({ ok: true, status: 200, text: async () => '{"creatures":[' }), semRede]) {
    agora += 7 * 3_600_000; // passou das 6 h: vai ao site
    ruim = (u) => (u.endsWith('.json') ? falha : null);
    assert.equal((await ir()).hp, 99, 'usa a cópia boa');
    ruim = () => null;
    assert.equal((await ir()).hp, 99);
  }
});
