import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Guardiao } from '../src/guardiao.js';
import { Hub } from '../src/hub.js';
import { criarPainel } from '../src/painel.js';
import { esperaDeReconexao } from '../src/protocolo.js';

test('Guardião: só passa comando da lista e no formato da tela', () => {
  const g = new Guardiao();
  assert.equal(g.avaliar('a', { t: 'hunt.select', slug: 'rota-1' }).ok, true);
  assert.equal(g.avaliar('a', { t: 'market.comprar', id: 1 }).ok, false, 'mercado fora da lista nesta fase');
  assert.equal(g.avaliar('a', { t: 'orbs.sacar' }).ok, false, 'saque de Gemas nunca automático');
  assert.equal(g.avaliar('a', { t: 'auto.set', autoBallSemParar: true }).ok, false, 'auto.set incompleto');
  assert.equal(g.avaliar('a', {
    t: 'auto.set', autoBallSemParar: true, autoBallAteCapturar: false, ballIds: [1], autoRevive: true, autoPotion: true,
  }).ok, true);
  assert.equal(g.avaliar('a', { t: 'shop.buy', kind: 'item', id: 5, qty: 10000 }).ok, false, 'lote acima de 9.999 (o máximo da tela)');
  assert.equal(g.avaliar('a', { t: 'shop.buy', kind: 'gema', id: 5, qty: 1 }).ok, false, 'só a loja de ouro (item e bola)');
});

test('Guardião: limite de comandos por minuto e Parar tudo', () => {
  let agora = 0;
  const g = new Guardiao({ comandosPorMinuto: 3, agora: () => agora });
  const cmd = { t: 'hunt.select', slug: 'rota-1' };
  assert.ok(g.avaliar('a', cmd).ok);
  assert.ok(g.avaliar('a', cmd).ok);
  assert.ok(g.avaliar('a', cmd).ok);
  assert.equal(g.avaliar('a', cmd).ok, false);
  agora = 61_000;
  assert.ok(g.avaliar('a', cmd).ok, 'depois de 1 minuto libera');
  g.pararTudo('teste');
  assert.equal(g.avaliar('a', cmd).ok, false);
  g.liberar();
  assert.ok(g.avaliar('a', cmd).ok);
});

test('Guardião: recusa a quinta conta e conta repetida', () => {
  const g = new Guardiao();
  const contas = (n) => Array.from({ length: n }, (_, i) => ({ nick: `c${i}` }));
  assert.ok(g.conferirContas(contas(4)).ok);
  assert.equal(g.conferirContas(contas(5)).ok, false);
  assert.equal(g.conferirContas([{ nick: 'A' }, { nick: 'a' }]).ok, false);
});

test('espera de reconexão segue a da tela', () => {
  assert.equal(esperaDeReconexao({ tentativa: 1, aleatorio: () => 0 }), 800);
  assert.equal(esperaDeReconexao({ tentativa: 1, aleatorio: () => 1 }), 2500);
  assert.equal(esperaDeReconexao({ tentativa: 1, codigo: 1012, aleatorio: () => 1 }), 15000);
  assert.equal(esperaDeReconexao({ tentativa: 2, aleatorio: () => 1 }), 2000);
  assert.equal(esperaDeReconexao({ tentativa: 10, aleatorio: () => 1 }), 30000);
});

test('Hub: comando passa pelo Guardião e quinta conta é recusada', () => {
  const enviados = [];
  const falsa = (o) => ({
    nick: o.nick, on() {}, enviar: (m) => { enviados.push(m); return true; }, resumo: () => ({ nick: o.nick }),
    parar() {}, pausar() {}, iniciar() {},
  });
  const hub = new Hub({ config: { guardiao: {} }, criarSessao: falsa });
  hub.carregar([{ nick: 'a' }]);
  assert.equal(hub.comando('a', { t: 'orbs.sacar' }).ok, false);
  assert.equal(hub.comando('a', { t: 'hunt.select', slug: 'x' }).ok, true);
  assert.equal(enviados.length, 1);
  const hub5 = new Hub({ config: { guardiao: {} }, criarSessao: falsa });
  assert.throws(() => hub5.carregar(Array.from({ length: 5 }, (_, i) => ({ nick: `c${i}` }))));
});

test('Painel: escuta só no PC, recusa pedido de fora e não mostra token', async () => {
  const sessaoFalsa = {
    nick: 'a', status: 'online', on() {}, parar() {}, iniciar() {},
    pausar() { this.status = 'pausada'; }, retomar() { return true; },
    resumo() { return { nick: 'a', status: this.status, camposDoEstado: [], metricas: {} }; },
  };
  const hub = new Hub({ config: { guardiao: {} }, criarSessao: () => sessaoFalsa });
  hub.carregar([{ nick: 'a', token: 'segredo-nao-pode-vazar' }]);
  const porta = 18377;
  const { servidor, chave } = criarPainel(hub, { porta, host: '127.0.0.1' });
  await new Promise((r) => servidor.listen(porta, '127.0.0.1', r));
  const base = `http://127.0.0.1:${porta}`;
  try {
    const estado = await (await fetch(`${base}/api/estado`)).text();
    assert.ok(!estado.includes('segredo-nao-pode-vazar'));
    const semChave = await fetch(`${base}/api/conta/a/pausar`, { method: 'POST' });
    assert.equal(semChave.status, 403, 'POST sem a chave da página é recusado');
    const { request } = await import('node:http');
    const codigoOutroHost = await new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port: porta, path: '/api/estado', headers: { Host: 'evil.example' } },
        (res) => { res.resume(); resolve(res.statusCode); });
      req.on('error', reject);
      req.end();
    });
    assert.equal(codigoOutroHost, 403, 'host estranho é recusado (proteção contra DNS rebinding)');
    const comChave = await fetch(`${base}/api/conta/a/pausar`, { method: 'POST', headers: { 'X-Hub-Chave': chave } });
    assert.equal(comChave.status, 200);
    assert.equal(sessaoFalsa.status, 'pausada');
    const pagina = await (await fetch(base)).text();
    assert.ok(pagina.includes('PokeIdle Hub'));
  } finally {
    servidor.close();
  }
});

test('Cofre: guarda cifrado e lê de volta (modo de teste fora do Windows)', async () => {
  process.env.HUB_COFRE_TESTE = '1';
  const { salvarConta, lerContas, atualizarToken } = await import('../src/cofre.js');
  const pasta = mkdtempSync(join(tmpdir(), 'hub-'));
  const arq = join(pasta, 'contas.json');
  salvarConta(arq, { nick: 'Ash', token: 'tok-aaaaaaaaaaaaaaaa', dispositivo: 'disp-12345678' });
  const bruto = (await import('node:fs')).readFileSync(arq, 'utf8');
  assert.ok(!bruto.includes('tok-aaaaaaaaaaaaaaaa'), 'o arquivo não tem o token em texto');
  atualizarToken(arq, 'Ash', 'tok-bbbbbbbbbbbbbbbb');
  const [c] = lerContas(arq);
  assert.equal(c.token, 'tok-bbbbbbbbbbbbbbbb');
});

test('Sem caminho de copiar a sessão pelo Console do jogo (só o login com captcha, em Adicionar conta)', async () => {
  const { existsSync } = await import('node:fs');
  const raiz = new URL('..', import.meta.url);
  for (const f of ['comando-console.txt', 'capturar-conta.bat', 'src/capturar.js']) assert.equal(existsSync(new URL(f, raiz)), false, f);
  const pkg = JSON.parse((await import('node:fs')).readFileSync(new URL('package.json', raiz), 'utf8'));
  assert.equal(pkg.scripts.capturar, undefined);
});
