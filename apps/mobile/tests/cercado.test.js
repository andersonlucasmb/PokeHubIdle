// O cercado dos arquivos do jogo (hunt/cercado.js), com módulos de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarCercado } from '../nucleo/hunt/cercado.js';
import { novoMotor } from '../nucleo/hunt/motor-js.js';

const montar = (modulos, extra = {}) => criarCercado({
  novoMotor,
  textos: new Map([...Object.entries(modulos).map(([k, t]) => [`shared/${k}.mjs`, t]), ...Object.entries(extra)]),
  modulos: Object.keys(modulos).map((k) => [k, `shared/${k}.mjs`]),
  fontes: { cr: JSON.stringify({ creatures: [{ pokeId: 1, name: 'A', evolvesToId: 2, attacks: [{ name: 'x' }] }, { pokeId: 2, name: 'B' }] }) },
});

test('cercado: chamadas na hora, constantes, tipos especiais e importação entre arquivos', async () => {
  const c = await montar({
    a: "import { base } from './b.mjs'; import { raiz } from '/util.mjs';\nexport const TAXA = 0.15; export const OK = /^[A-Z]{3}$/i; export const M = new Map([[1, { nome: 'um' }]]); export const LISTA = [1, [2, 3], { a: [4] }];\nexport const soma = (x) => x + base + raiz; export const vazio = () => undefined; export const estranhos = () => [NaN, Infinity, -0, null, undefined, new Set([1]), new Date(5)];",
    b: "import { soma } from './a.mjs'; export const base = 10; export const volta = () => soma(1);",
  }, { 'util.mjs': 'export const raiz = 100;' });
  assert.deepEqual(c.falhas, []);
  assert.equal(c.mod.a.soma(1), 111);
  assert.equal(c.mod.b.volta(), 111, 'importação em círculo funciona, como no navegador');
  assert.equal(c.mod.a.TAXA, 0.15);
  assert.deepEqual([c.mod.a.OK.test('abc'), c.mod.a.OK.test('abcd'), c.mod.a.OK instanceof RegExp], [true, false, false], 'a expressão regular do jogo roda lá dentro');
  assert.equal(c.mod.a.M.get(1).nome, 'um');
  assert.deepEqual(c.mod.a.LISTA, [1, [2, 3], { a: [4] }]);
  assert.equal(c.mod.a.vazio(), undefined);
  const e = c.mod.a.estranhos();
  assert.ok(Number.isNaN(e[0]) && e[1] === Infinity && Object.is(e[2], -0) && e[3] === null && e[4] === undefined && e[5].has(1) && e[6].getTime() === 5);
  assert.equal(typeof c.mod.a.naoExiste, 'undefined');
  c.fechar();
});

test('cercado: espécies vão e voltam por referência, e a busca do catálogo funciona lá dentro', async () => {
  const c = await montar({
    evo: 'export const destinos = (esp, buscar) => [{ especie: buscar(esp.evolvesToId), nivel: 16 }]; export const nome = (e) => e?.name ?? "sem";',
    outland: 'export const aplicarRemapOutlandLista = (l) => { for (const c of l) c.mexido = true; };',
    megas: 'export const criarEspeciesMega = () => [{ pokeId: 3000, name: "Mega A" }];',
  });
  const a = c.especies.get(1);
  assert.equal(a.mexido, true, 'o catálogo é montado com as funções do jogo');
  assert.equal(c.especies.get(3000).name, 'Mega A');
  const [d] = c.mod.evo.destinos(a, (id) => c.especies.get(id));
  assert.equal(d.especie, c.especies.get(2), 'o mesmo objeto do lado de cá');
  assert.equal(c.mod.evo.nome({ ...a, name: 'Cópia' }), 'Cópia', 'espécie copiada vai inteira');
  assert.equal(c.mod.evo.nome(null), 'sem');
  c.fechar();
});

test('cercado: resultado devolvido noutra chamada não é copiado, e some o velho sem errar', async () => {
  const c = await montar({ k: 'const vistos = new WeakSet(); export const novo = (n) => { const s = new Set([n]); vistos.add(s); return s; }; export const omesmo = (s, n) => [vistos.has(s), s.has(n)]; export const TAB = { x: 1 }; export const ehTab = (t) => t === TAB;' });
  const s = c.mod.k.novo(1);
  assert.deepEqual(c.mod.k.omesmo(s, 1), [true, true]);
  for (let i = 0; i < 100; i++) c.mod.k.novo(i);
  assert.deepEqual(c.mod.k.omesmo(s, 1), [false, true], 'saiu da lista: vai por cópia, com o mesmo conteúdo');
  assert.equal(c.mod.k.ehTab(c.mod.k.TAB), true);
  c.fechar();
});

test('cercado: o arquivo do jogo não alcança Node, rede, página nem a ponte', async () => {
  const c = await montar({
    x: `const g = [globalThis, (0, eval)('this'), Function('return this')(), (() => {}).constructor('return this')(), Object.getPrototypeOf(async () => {}).constructor];
export const achados = () => ['process', 'require', 'module', 'Buffer', 'fetch', 'XMLHttpRequest', 'WebSocket', 'window', 'document', 'localStorage', 'Capacitor', 'androidBridge', 'WebAssembly', 'setTimeout', 'importScripts', 'Deno', 'std', 'os'].filter((n) => g.some((o) => { try { return o[n] !== undefined; } catch { return false; } }));
export const peloArgumento = (o, f) => { const vistos = []; for (const v of [o, f, o.lista]) { try { vistos.push(typeof v.constructor.constructor('return typeof process + typeof require + typeof fetch')()); vistos.push(v.constructor.constructor('return typeof process + typeof require + typeof fetch')()); } catch (e) { vistos.push('erro'); } } return vistos; };
export const importar = () => import('node:fs').then(() => 'abriu', () => 'recusado');`,
    fora: "import fs from 'node:fs'; export const a = fs;",
    longe: "import x from 'https://exemplo.invalid/x.mjs'; export const a = x;",
  });
  assert.deepEqual(c.falhas.map((f) => f.chave).sort(), ['fora', 'longe']);
  c.fechar();
  const d = await montar({ x: `export const achados = () => { const g = [globalThis, (0, eval)('this'), Function('return this')()]; return ['process', 'require', 'Buffer', 'fetch', 'XMLHttpRequest', 'WebSocket', 'window', 'document', 'localStorage', 'Capacitor', 'androidBridge', 'WebAssembly', 'setTimeout'].filter((n) => g.some((o) => o[n] !== undefined)); };
export const peloArgumento = (o, f) => [o, f, o.lista].map((v) => v.constructor.constructor('return typeof process + typeof require + typeof fetch')()); export const poluir = () => JSON.parse('{"__proto__":{"invadido":true},"a":1}');` });
  assert.deepEqual(d.mod.x.achados(), []);
  assert.deepEqual(d.mod.x.peloArgumento({ lista: [1] }, () => 1), Array(3).fill('undefinedundefinedundefined'));
  assert.deepEqual(d.mod.x.poluir(), { a: 1 });
  assert.equal({}.invadido, undefined);
  d.fechar();
});

test('cercado: arquivo que estraga os objetos básicos só quebra a própria carga', async () => {
  await assert.rejects(montar({ veneno: "Object.prototype.toJSON = () => 'x'; Array.prototype.push = () => 0; JSON.parse = () => ({}); export const ok = 1;" }), /catálogo do jogo/);
  assert.equal(JSON.stringify({ a: 1 }), '{"a":1}');
  const c = await montar({ a: 'export const f = () => 1;' });
  assert.equal(c.mod.a.f(), 1, 'a próxima carga começa limpa');
  c.fechar();
});

test('cercado: laço sem fim e memória demais param, e o hub continua', async () => {
  const c = await montar({ l: 'export const trava = () => { for (;;); }; export const enche = () => { const a = []; for (;;) a.push(new Array(1e5).fill(1)); }; export const ok = () => 7; export const erro = () => { throw new Error("do jogo"); };' });
  const t0 = Date.now();
  assert.throws(() => c.mod.l.trava(), /interrupted/);
  assert.ok(Date.now() - t0 < 10_000);
  assert.throws(() => c.mod.l.erro(), /do jogo/);
  assert.throws(() => c.mod.l.enche());
  assert.equal(c.mod.l.ok(), 7);
  c.fechar();
  assert.throws(() => c.mod.l.ok(), /trocados/);
});

test('cercado: resposta gigante, recursão sem fim, expressão regular lenta e respostas forjadas viram erro comum', async () => {
  const c = await montar({ g: 'export const grande = () => "x".repeat(20e6); export const fundo = () => { const f = () => f() + 1; return f(); }; export const LENTA = /^(a+)+$/; export const ok = () => 7; export const forja = () => ({ __proto__: null, constructor: 1 }); export const marca = () => ["e", 1];' });
  assert.throws(() => c.mod.g.grande(), /grande demais/);
  assert.throws(() => c.mod.g.fundo());
  const t0 = Date.now();
  assert.throws(() => c.mod.g.LENTA.test(`${'a'.repeat(40)}!`));
  assert.ok(Date.now() - t0 < 10_000);
  assert.deepEqual(c.mod.g.marca(), ['e', 1], 'uma lista comum não vira referência');
  assert.equal(c.mod.g.ok(), 7);
  c.fechar();
  // A carga que falha não derruba o motor nem a carga seguinte.
  for (const ruim of ['const f = () => f() + 1; f(); export const a = 1;', 'throw new Error("na carga"); export const a = 1;', 'Object.keys = () => { throw new Error("x"); }; export const a = 1;', 'Object.keys = () => "zz"; export const a = 1;']) {
    try { const d = await montar({ r: ruim }); assert.equal(d.falhas.length, 1, ruim); d.fechar(); } catch (e) { assert.match(e.message, /catálogo do jogo/, ruim); }
  }
  const d = await montar({ a: 'export const f = () => 1;' });
  assert.equal(d.mod.a.f(), 1);
  d.fechar();
});
