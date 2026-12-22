// 1.2: verificação de humano, limite do Depot e da Coleção, drops raros escolhidos, online e o vínculo do Discord.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, test } from 'node:test';
import { WebSocketServer } from 'ws';
import { Sessao } from '../src/sessao.js';
import { Hub } from '../src/hub.js';
import { condicoesDoTeto, nivelDoTeto, tetoDaConta } from '../src/teto.js';
import { catalogoDeDropsRaros, dropsRarosDoEvento, idsQueAvisam, normalizarDropsDesligados } from '../src/drops-raros.js';
import { lerOnline, limparOnlineUnicos } from '../src/online.js';
import { RegistroDiscord } from '../src/resgate-discord.js';
import { avisoDeVerificacao } from '../src/avisos-eventos.js';
import { REGRAS, REGRAS_VERSAO, normalizarCampos, regrasAceitas } from '../src/regras.js';

const abertos = [];
after(() => { for (const w of abertos) w.close(); });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

test('verificação de humano: a sessão marca, avisa e limpa quando o jogo confirma', async () => {
  const wss = new WebSocketServer({ port: 0 });
  abertos.push(wss);
  let cliente = null;
  wss.on('connection', (ws) => {
    cliente = ws;
    ws.on('message', (d) => {
      const m = JSON.parse(String(d));
      if (m.t === 'hello') ws.send(JSON.stringify({ t: 'welcome', estado: { cheio: true, pokemons: [] } }));
    });
  });
  const s = new Sessao({ nick: 'A', token: 'tok-1234567890abcdef', dispositivo: 'disp-12345678', url: `ws://127.0.0.1:${wss.address().port}`, tempos: { ping: 50, vigia: 20, semWelcome: 300, semWelcomeVivo: 150, semJogo: 200, escalaEspera: 0.01 } });
  const eventos = [];
  s.on('captcha', (e) => eventos.push(e.pedido));
  s.iniciar();
  await once(s, 'welcome');
  cliente.send(JSON.stringify({ t: 'captcha.pedir' }));
  await espera(80);
  assert.ok(s.captcha, 'ficou marcada');
  assert.ok(s.resumo().captcha);
  cliente.send(JSON.stringify({ t: 'captcha.ok' }));
  await espera(80);
  assert.equal(s.captcha, null);
  assert.deepEqual(eventos, [true, false]);
  s.parar?.('teste');
  s.encerrar?.();
});

test('verificação de humano: o hub não manda comando pela conta, menos o pedido de online', () => {
  const hub = new Hub({ config: { contas: [], guardiao: {} } });
  const enviados = [];
  const falsa = { nick: 'A', status: 'online', captcha: { desde: 1 }, enviar: (m) => { enviados.push(m); return true; }, resumo: () => ({}) };
  hub.sessoes.set('A', falsa);
  const r = hub.comando('A', { t: 'hunt.ir', slug: 'x' });
  assert.equal(r.ok, false);
  assert.match(r.motivo, /verificação de humano/);
  assert.equal(enviados.length, 0);
  assert.equal(hub.comando('A', { t: 'online.unicos' }).ok, true, 'a consulta de online é só leitura');
  assert.deepEqual(enviados, [{ t: 'online.unicos' }]);
  assert.equal(hub.comando('A', { t: 'online.unicos', x: 1 }).ok, false, 'sem campo extra');
  hub.sessoes.clear();
});

test('aviso de verificação nunca responde o desafio: só pede para abrir o jogo', () => {
  const a = avisoDeVerificacao('A', { celular: true });
  assert.equal(a.tipo, 'captcha');
  assert.match(a.texto + a.titulo, /abra o jogo|confirme/i);
});

test('Depot e Coleção: 95% avisa, 5.000 é cheio', () => {
  assert.equal(nivelDoTeto(4749, 5000), null);
  assert.equal(nivelDoTeto(4750, 5000), 'perto');
  assert.equal(nivelDoTeto(5000, 5000), 'cheio');
  const pokemons = [{ id: 0, slot: 0 }, ...Array.from({ length: 4800 }, (_, i) => ({ id: 10 + i })), ...Array.from({ length: 5000 }, (_, i) => ({ id: 100000 + i }))];
  const t = tetoDaConta({ pokemons, automation: { pokemonTravado: pokemons.slice(4801).map((p) => p.id) }, teto: { maxDepot: 5000, maxColecao: 5000 } });
  assert.deepEqual([t.depot, t.colecao, t.nivelDepot, t.nivelColecao], [4800, 5000, 'perto', 'cheio']);
  assert.equal(tetoDaConta({ pokemons }), null, 'sem o teto do jogo, não conta');
  const cond = condicoesDoTeto([{ nick: 'A', teto: { ...t, nivelDepot: 'perto', nivelColecao: 'cheio' } }]);
  assert.ok(cond.some((c) => c.ativo && c.chave.startsWith('teto-depot')));
  assert.ok(cond.some((c) => c.ativo && c.chave.startsWith('teto-colecao')));
});

test('drops raros: lista do jogo, só os marcados avisam, inclusive de boss', () => {
  const cat = catalogoDeDropsRaros({ tmResearcher: { pieceElemental: 61000 } });
  assert.ok(cat.some((d) => d.id === 61000), 'id do welcome');
  const ids = idsQueAvisam(cat, normalizarDropsDesligados({ 70012: false }));
  assert.equal(ids.has(70012), false);
  assert.equal(ids.has(70011), true);
  const r = dropsRarosDoEvento({ k: 'bossMorto', drops: [{ itemId: 61000, qtd: 1 }, { itemId: 1, qtd: 3 }] }, ids);
  assert.equal(r.length, 1);
});

test('online: /saude e a janela de treinadores', async () => {
  const o = await lerOnline({ buscar: async () => ({ ok: true, json: async () => ({ ok: true, online: 1834, versao: '1.563.8' }) }), agora: 5 });
  assert.deepEqual(o, { online: 1834, versao: '1.563.8', em: 5 });
  const d = limparOnlineUnicos({ t: 'onlineUnicos', unicos: 900, porContas: [1, 2, 3, 4, 5], total: 1800, nPaises: 7, recorde: { treinadores: { n: 2200, em: 1 } } }, 9);
  assert.equal(d.porContas.length, 4);
  assert.equal(d.recorde.treinadores.n, 2200);
  assert.equal(d.recorde.unicos, null);
});

test('Discord: a conta fica presa no primeiro resgate e é guardada', () => {
  const r = new RegistroDiscord({});
  assert.equal(r.presa('A'), false);
  r.marcarPresa('A');
  assert.equal(r.presa('A'), true);
  assert.deepEqual(r.contasPresas(), ['A']);
  const salvo = new RegistroDiscord(JSON.parse(JSON.stringify(r.paraSalvar())));
  assert.equal(salvo.presa('A'), true);
});

test('regras e campos do cartão', () => {
  assert.ok(REGRAS.some((x) => x.id === 'vinculo'));
  assert.ok(regrasAceitas(REGRAS_VERSAO));
  assert.equal(regrasAceitas('2020-01-01'), false);
  assert.equal(normalizarCampos({ depot: false }).depot, false);
});

test('1.3: aviso de economia ao jogo depois do welcome, e dá para desligar', () => {
  const hub = new Hub({ config: { contas: [], guardiao: {} } });
  const enviados = [];
  const falsa = { nick: 'A', status: 'online', enviar: (m) => { enviados.push(m); return true; } };
  hub.sessoes.set('A', falsa);
  hub.avisarEconomia('A');
  assert.deepEqual(enviados.at(-1), { t: 'cliente.economia', ativo: true });
  assert.equal(hub.comando('A', { t: 'cliente.economia', ativo: 'sim' }).ok, false);
  assert.equal(hub.comando('A', { t: 'cliente.economia', ativo: true, x: 1 }).ok, false);
  hub.mudarEconomia(false);
  assert.deepEqual(enviados.at(-1), { t: 'cliente.economia', ativo: false });
  const n = enviados.length;
  hub.avisarEconomia('A');
  assert.equal(enviados.length, n, 'desligado: não manda');
  hub.sessoes.clear();
});
