// Casos de referência compartilhados (shared/fixtures/*.json): a mesma entrada e o mesmo resultado esperado
// nas duas aplicações. Cada fixture diz em quais plataformas a função existe; aqui roda o que existe neste app.
// Mais propriedades com gerador de semente fixa (sem dependência nova).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const APP = 'mobile';
const PASTA = new URL('../../../shared/fixtures/', import.meta.url);
const MODULOS = {
  pontosPorHora: () => import('../nucleo/pontos.js'),
  nivelDoTeto: () => import('../nucleo/teto.js'),
  ...(APP === 'desktop' ? { xpParaNivel: () => import('../src/planejador.js'), taxaDaVenda: () => import('../src/avaliacao.js') } : {}),
};

// Com só a pasta desta aplicação, a pasta shared/ não existe: sobram as propriedades abaixo.
for (const arquivo of (existsSync(PASTA) ? readdirSync(PASTA) : []).filter((f) => f.endsWith('.json')).sort()) {
  const fx = JSON.parse(readFileSync(new URL(arquivo, PASTA), 'utf8'));
  const aqui = (fx.plataformas ?? []).some((p) => p.startsWith(`${APP}:`));
  test(`fixture ${arquivo}: ${aqui ? fx.casos.length + ' casos' : 'não existe neste app'}`, { skip: !aqui }, async () => {
    assert.ok(MODULOS[fx.funcao], `sem módulo para ${fx.funcao}`);
    const f = (await MODULOS[fx.funcao]())[fx.funcao];
    for (const c of fx.casos) {
      const args = Array.isArray(c.entrada) && fx.funcao !== 'pontosPorHora' ? c.entrada : [c.entrada];
      const obtido = f(...args);
      if (typeof c.esperado === 'number' && fx.tolerancia > 0) assert.ok(Math.abs(obtido - c.esperado) <= fx.tolerancia, `${c.nota}: ${obtido}`);
      else assert.deepEqual(obtido, c.esperado, c.nota);
    }
  });
}

// Gerador com semente fixa (mulberry32): a mesma sequência em toda execução e nas duas apps.
function gerador(semente) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

test('propriedade: pontos por hora nunca negativo nem infinito, para qualquer sequência de leituras (semente 20261221)', async () => {
  const { pontosPorHora } = await MODULOS.pontosPorHora();
  const r = gerador(20261221);
  for (let k = 0; k < 500; k++) {
    let em = 0, saldo = Math.floor(r() * 10_000);
    const a = [];
    for (let i = 0, n = 1 + Math.floor(r() * 30); i < n; i++) { em += Math.floor(r() * 900_000); saldo = Math.max(0, saldo + Math.floor((r() - 0.3) * 500)); a.push({ em, saldo }); }
    const v = pontosPorHora(a);
    assert.ok(v === null || (Number.isFinite(v) && v >= 0), JSON.stringify(a));
  }
});

test('propriedade: teto nunca dá "perto" abaixo de 95% nem deixa de dar "cheio" no máximo (semente 7)', async () => {
  const { nivelDoTeto } = await MODULOS.nivelDoTeto();
  const r = gerador(7);
  for (let k = 0; k < 2000; k++) {
    const max = 1 + Math.floor(r() * 10_000), q = Math.floor(r() * max * 1.2);
    const v = nivelDoTeto(q, max);
    if (q >= max) assert.equal(v, 'cheio');
    else if (q * 100 >= max * 95) assert.equal(v, 'perto');
    else assert.equal(v, null);
  }
});

if (APP === 'desktop') {
  test('propriedade: XP do nível cresce sempre e a taxa da venda fica entre 0 e o total (semente 42)', async () => {
    const { xpParaNivel } = await MODULOS.xpParaNivel();
    const { taxaDaVenda, liquidoDaVenda } = await MODULOS.taxaDaVenda();
    for (let n = 1; n < 2000; n++) assert.ok(xpParaNivel(n + 1) > xpParaNivel(n), `nível ${n}`);
    const r = gerador(42);
    for (let k = 0; k < 3000; k++) {
      const total = Math.floor(r() * 50_000_000), moeda = r() < 0.5 ? 'gold' : 'orb', tipo = r() < 0.5 ? 'item' : 'pokemon';
      const t = taxaDaVenda(total, moeda, tipo);
      assert.ok(Number.isInteger(t) && t >= 0 && t <= total, `${total} ${moeda} ${tipo} → ${t}`);
      assert.equal(liquidoDaVenda(total, moeda, tipo) + t, total);
    }
  });
}
