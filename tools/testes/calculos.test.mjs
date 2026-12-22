// Casos de referência C02–C15, cartão e livro-caixa (shared/fixtures/calculos/*.json) contra os módulos reais do monorepo.
// Função do par do núcleo: os mesmos casos rodam no desktop e no mobile, e as duas saídas têm de ser idênticas.
// Um resultado que o código ainda não dá pode entrar em "problemas" (roda como `todo`) até a correção.
// Rodar: npm run calculos:testar (faz parte de all:test).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';

const REPO = new URL('../../', import.meta.url);
const PASTA = new URL('shared/fixtures/calculos/', REPO);
const RAIZ = { desktop: 'apps/desktop/', mobile: 'apps/mobile/' };
const importar = (app, caminho) => import(new URL(RAIZ[app] + caminho, REPO));

// JSON não tem NaN, infinito nem data: "@NaN", "@Infinity", "@utc:ISO" e "@local:ISO" (ms).
function reviver(v) {
  if (typeof v === 'string' && v[0] === '@') {
    if (v === '@NaN') return NaN;
    if (v === '@Infinity') return Infinity;
    if (/^@(utc|local):/.test(v)) return new Date(v.slice(v.indexOf(':') + 1)).getTime();
    return v;
  }
  if (Array.isArray(v)) return v.map(reviver);
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, reviver(x)])) : v;
}

// Objeto: compara os campos citados na fixture. Lista: mesmo tamanho. "@texto": qualquer texto não vazio.
function conferir(obtido, esperado, tol, onde = '') {
  if (esperado === '@texto') return assert.ok(typeof obtido === 'string' && obtido, `${onde}: esperava texto, veio ${obtido}`);
  if (typeof esperado === 'number' && Number.isFinite(esperado)) {
    const folga = tol * Math.max(1, Math.abs(esperado));
    return assert.ok(typeof obtido === 'number' && Math.abs(obtido - esperado) <= folga, `${onde || 'valor'}: esperado ${esperado}, obtido ${obtido}`);
  }
  if (Array.isArray(esperado)) {
    assert.ok(Array.isArray(obtido), `${onde}: esperava lista`);
    assert.equal(obtido.length, esperado.length, `${onde}: tamanho da lista`);
    return esperado.forEach((x, i) => conferir(obtido[i], x, tol, `${onde}[${i}]`));
  }
  if (esperado && typeof esperado === 'object') {
    assert.ok(obtido && typeof obtido === 'object', `${onde}: esperava objeto, veio ${obtido}`);
    if (!Object.keys(esperado).length) return assert.deepEqual(obtido, {}, onde);
    return Object.keys(esperado).forEach((k) => conferir(obtido[k], esperado[k], tol, onde ? `${onde}.${k}` : k));
  }
  return assert.ok(Object.is(obtido, esperado), `${onde || 'valor'}: esperado ${esperado}, obtido ${obtido}`);
}

// ---------- montagem das funções que recebem módulos do jogo, mapas ou uma sequência de chamadas ----------
const especie = (pokeId, type1, xp, ouro, attacks = []) => ({ pokeId, name: `E${pokeId}`, type1, xp, ouro, attacks, baseHp: 50, baseAtk: 60, baseDef: 50, baseSpAtk: 60, baseSpDef: 50, baseSpeed: 60, tetoCaptura: 1 });
const GOLPE = { name: 'Golpe', power: 60, type: 'NORMAL', category: 'SPECIAL', cooldownMs: 500, learnLevel: 1 };
const ESPECIES = new Map([especie(1, 'WATER', 1, 1, [GOLPE]), especie(2, 'FIRE', 100, 10), especie(3, 'FIRE', 500, 30), especie(4, 'GHOST', 1, 1), especie(5, 'NORMAL', 1, 1, [GOLPE])].map((e) => [e.pokeId, e]));
const captura = { fatorDeCaptura: ({ tetoCaptura }) => tetoCaptura, capturaPeloDegrau: () => null, chavesEmHunt: () => new Set(), FATOR_CAPTURA_DO_DEGRAU: {} };
const MOD = {
  cooldown: { cooldownGolpeComSpeed: (ms) => ms }, capturaDegrau: captura,
  recompensa: { xpPorDerrota: (h, n, e) => e.xp, ouroPorDerrotaHunt: (h, n, e) => e.ouro },
  tipos: { efetividade: (a, d1) => (a === 'NORMAL' && d1 === 'GHOST' ? 0 : 1) },
};
const CAP = { base: 0.0075, piso: 0.003, teto: 0.1, catchRate: 4, multCaptura: 1, multShiny: 1, chanceShiny: 1 / 24000, prey: [] };
const NOTAS = new Map([[1, 1, 2], [2, 1.1, 3], [3, 1.2, null], [10, 1, null], [20, NaN, null], [99, 1, null]].map(([pokeId, fator, evolvesToId]) => [pokeId, { pokeId, name: `E${pokeId}`, fator, evolvesToId }]));
const MODNOTA = { nota: { notaDePokemon: (p, e) => Math.min(10, (p.ivs.reduce((s, x) => s + x, 0) / 192) * 10 * e.fator) }, mistico: { ehLendarioOuMitico: (id) => id === 99 } };
const DIA = '2026-12-21';
const historico = (m, anotacoes) => anotacoes.reduce((h, a) => m.anotarDeltas(h, a), m.normalizarHistorico(null));
const livro = (m, lancamentos) => {
  const l = new m.LivroCaixa({}, { agora: () => new Date(`${DIA}T15:00:00`).getTime() });
  for (const x of lancamentos) l.lancar({ nick: 'A', ...x });
  return l;
};
const ADAPTADORES = {
  hunt: async (m, { pokemon, hunt, captura: cap, ...resto }) => (await m.ranquear({ pokemon, hunts: [hunt], especies: ESPECIES, consts: {}, mod: MOD, captura: cap ? CAP : null, ...resto })).linhas[0] ?? null,
  captura: (m, { fator, cap }) => m.chanceDeCaptura({ pokeId: 7, tetoCaptura: fator }, cap, MOD),
  capturaHunt: (m, { pontos, cap }) => m.chancesDaHunt({ h: { especies: [{ pokeId: 1, pontos: pontos[0] }, { pokeId: 2, pontos: pontos[1] }] }, especies: new Map([[1, { pokeId: 1, tetoCaptura: 1 }], [2, { pokeId: 2, tetoCaptura: 17 }]]), cap: cap && { ...cap, shinyLooks: { 1: 1 } }, mod: MOD }),
  prey: (m, ef, id) => ({ captura: m.multCapturaPrey(ef, id), dano: m.multDanoPrey(ef, id), defesa: m.multDefesaPrey(ef, id), spawn: m.extrasDeSpawnPrey(ef, id) }),
  notaFinal: (m, ficha) => m.notaNaEvolucaoFinal(ficha, { mod: MODNOTA, especies: NOTAS }),
  trafego: (m, { mensagens, minutoAgora }) => {
    const tr = m.novoTrafego();
    for (const x of mensagens) for (let i = 0; i < x.n; i++) m.contarMensagem(tr, x.tipo, x.bytes, x.min * 60_000 + i);
    return m.resumoDoTrafego(tr, minutoAgora * 60_000 + 30_000);
  },
  historico: (m, { anotacoes, dias }) => m.resumoDoHistorico(historico(m, anotacoes), 'A', { dias, hoje: DIA }),
  comparativo: (m, { anotacoes, dias, quedas }) => {
    const h = historico(m, anotacoes);
    const t0 = new Date(`${DIA}T08:00:00`).getTime();
    for (let i = 0; i < quedas; i++) {
      m.anotarStatus(h, { nick: 'A', de: 'online', para: 'reconectando', em: t0 + i * 60_000 });
      m.anotarStatus(h, { nick: 'A', de: 'conectando', para: 'online', em: t0 + i * 60_000 + 5_000 });
    }
    return m.comparativoDasContas(h, ['A'], { dias, hoje: DIA })[0];
  },
  livroLucro: (m, { lancamentos }) => livro(m, lancamentos).lucroRealizado(),
  livroExtrato: (m, { lancamentos, ...o }) => livro(m, lancamentos).extrato({ ...o, hoje: DIA }),
  // A mesma montagem de planejarConta (apps/desktop/app/principal.js): ritmo × bônus, e só os bônus com fim vão para o plano.
  planoDaConta: async (m, { conta, xpAtual, nivelAlvo, xpHSemBonus }) => {
    const { bonusDeXp } = await importar('desktop', 'src/conta-extras.js');
    const b = bonusDeXp(conta, { analyser: null }, 0);
    return m.planejarNivel({ xpAtual, nivelAlvo, xpH: xpHSemBonus * b.treinador, bonus: m.bonusComFim(b.itens, 'treinador'), agora: 0 });
  },
};

const total = { casos: 0, execucoes: 0 };
for (const arquivo of readdirSync(PASTA).filter((f) => f.endsWith('.json')).sort()) {
  const fx = JSON.parse(readFileSync(new URL(arquivo, PASTA), 'utf8'));
  const alvos = fx.plataformas.map((p) => ({ app: p.slice(0, p.indexOf(':')), caminho: p.slice(p.indexOf(':') + 1) }));
  const rodar = async ({ app, caminho }, entrada) => {
    const m = await importar(app, caminho);
    const args = reviver(entrada);
    return fx.adaptador ? ADAPTADORES[fx.adaptador](m, ...args) : m[fx.funcao](...args);
  };
  const um = async (c) => {
    const saidas = [];
    for (const a of alvos) {
      const obtido = await rodar(a, c.entrada);
      conferir(obtido, reviver(c.esperado), fx.tolerancia, '');
      saidas.push(obtido);
    }
    if (saidas.length === 2) assert.deepEqual(saidas[1], saidas[0], 'desktop e mobile diferem');
  };
  total.casos += fx.casos.length;
  total.execucoes += fx.casos.length * alvos.length;
  test(`${fx.id} ${fx.funcao} (${arquivo}): ${fx.casos.length} casos em ${alvos.map((a) => a.app).join(' e ')}`, async (t) => {
    for (const c of fx.casos) await t.test(c.nota, () => um(c));
  });
  for (const c of fx.problemas ?? []) test(`${c.problema} ${fx.id} ${fx.funcao}: ${c.nota}`, { todo: 'problema conhecido' }, () => um(c));
}

// ---------- propriedades (semente fixa, sem dependência) ----------
function gerador(semente) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

for (const app of ['desktop', 'mobile']) {
  const nucleo = app === 'desktop' ? 'src/' : 'nucleo/';
  test(`propriedade (${app}): o reabastecer nunca fura a reserva, o limite do dia nem 9.999 por compra (3.000 casos, semente 10)`, async () => {
    const { planejar } = await importar(app, `${nucleo}reabastecer.js`);
    const r = gerador(10);
    for (let k = 0; k < 3000; k++) {
      const n = (max) => Math.floor(r() * max);
      const config = { ativo: true, ouroMaxPorDia: n(3e6), reservaOuro: n(2e6), regras: [1, 2, 3].map((id) => ({ kind: 'ball', id, nome: 'b', ligado: true, abaixoDe: n(5000), comprar: 1 + n(20000) })) };
      const conta = { gold: n(5e6), balls: { 1: n(5000), 2: n(5000), 3: n(5000) } };
      const gastoHoje = n(3e6);
      const { compras } = planejar({ config, conta, gastoHoje, catalogos: { catalogoBolas: [1, 2, 3].map((id) => ({ id, priceGold: 1 + n(2000) })) } });
      const custo = compras.reduce((s, c) => s + c.custo, 0);
      assert.ok(compras.every((c) => Number.isInteger(c.qtd) && c.qtd >= 1 && c.qtd <= 9999));
      if (compras.length) assert.ok(conta.gold - custo >= config.reservaOuro && gastoHoje + custo <= config.ouroMaxPorDia, JSON.stringify({ config, conta, gastoHoje }));
    }
  });
  test(`propriedade (${app}): a chance de captura fica entre o piso e o teto com qualquer boost ≥ 1 (3.000 casos, semente 4)`, async () => {
    const { chanceDeCaptura } = await importar(app, `${nucleo}hunt/motor.js`);
    const r = gerador(4);
    for (let k = 0; k < 3000; k++) {
      const p = chanceDeCaptura({ pokeId: 7, tetoCaptura: r() * 40 }, { ...CAP, catchRate: r() * 254, multCaptura: 1 + r() * 5, prey: [{ pk: 7, bonus: 'captura', valor: r() * 10 }] }, MOD);
      assert.ok(p >= 0.003 && p <= 0.1, String(p));
    }
  });
}
test('propriedade: um bônus que acaba nunca adianta a chegada, e o trecho fecha a conta do XP (2.000 casos, semente 2)', async () => {
  const { planejarNivel } = await importar('desktop', 'src/planejador.js');
  const r = gerador(2);
  for (let k = 0; k < 2000; k++) {
    const xpH = 1 + r() * 1e6;
    const bonus = [1, 2, 3].map((i) => ({ nome: `b${i}`, mult: 1 + r() * 2, ate: Math.floor(1 + r() * 50 * 3_600_000) }));
    const p = planejarNivel({ xpAtual: r() * 1e5, nivelAlvo: 30 + Math.floor(r() * 100), xpH, bonus, agora: 0 });
    assert.ok(p.horas >= p.horasRitmoAtual * (1 - 1e-12));
    let xp = 0, t = 0, ritmo = xpH;
    for (const x of p.trechos) { xp += ritmo * (x.ate - t) / 3_600_000; t = x.ate; ritmo = x.ritmo; }
    xp += ritmo * (p.horas - t / 3_600_000);
    assert.ok(Math.abs(xp - p.xpFalta) <= 1e-6 * p.xpFalta, `${xp} × ${p.xpFalta}`);
  }
});
test(`resumo: ${total.casos} casos, ${total.execucoes} execuções (o par do núcleo roda nas duas apps)`, () => assert.ok(total.casos > 0));
