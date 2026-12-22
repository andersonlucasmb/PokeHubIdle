import test from 'node:test';
import assert from 'node:assert/strict';
import { avisosDeBloqueio, conferirPendente, regrasDaConta } from '../src/reabastecer.js';
import { Guardiao } from '../src/guardiao.js';
import { Vigia } from '../src/avisos.js';
import { Hub } from '../src/hub.js';
import { Sessao } from '../src/sessao.js';
import { EventEmitter } from 'node:events';

// Regressões das automações: cada teste falhava antes da correção.

test('queda da conexão no meio da compra não vira "não valeu" (o limite do dia não é estornado)', () => {
  const p = () => ({ em: 0, conexao: 1, estoqueAntes: 10 });
  assert.equal(conferirPendente(p(), { online: true, conexao: 1, estoque: 60, agora: 5_000 }), 'confirmada');
  const a = p();
  assert.equal(conferirPendente(a, { online: true, conexao: 1, estoque: 10, agora: 5_000 }), 'espera');
  assert.equal(conferirPendente(a, { online: true, conexao: 1, estoque: 10, agora: 91_000 }), 'falhou');
  // Caiu entre duas conferências: só o número da conexão mostra.
  const b = p();
  conferirPendente(b, { online: true, conexao: 1, estoque: 10, agora: 5_000 });
  assert.equal(conferirPendente(b, { online: true, conexao: 2, estoque: 10, agora: 91_000 }), 'sem-prova');
  // Caiu e ficou fora: o prazo para enquanto está fora do ar.
  const c = p();
  conferirPendente(c, { online: true, conexao: 1, estoque: 10, agora: 10_000 });
  conferirPendente(c, { online: false, conexao: 1, estoque: 10, agora: 20_000 });
  conferirPendente(c, { online: false, conexao: 1, estoque: 10, agora: 200_000 });
  assert.equal(conferirPendente(c, { online: true, conexao: 2, estoque: 10, agora: 210_000 }), 'espera');
  assert.equal(conferirPendente(c, { online: true, conexao: 2, estoque: 10, agora: 320_000 }), 'sem-prova');
});

test('falhas numa conta param a regra só nela', () => {
  const regras = [{ kind: 'ball', id: 4, nome: 'Ultra Ball', ligado: true }];
  const bloqueios = { 'Ana|ball:4': 1 };
  assert.equal(regrasDaConta(regras, 'Ana', bloqueios)[0].ligado, false);
  assert.equal(regrasDaConta(regras, 'Bia', bloqueios)[0].ligado, true);
  assert.equal(regras[0].ligado, true, 'a regra de todas não muda');
  assert.equal(avisosDeBloqueio(regras, 'Ana', bloqueios).length, 1);
  assert.deepEqual(avisosDeBloqueio(regras, 'Bia', bloqueios), []);
});

class Falsa extends EventEmitter {
  constructor(o) { super(); this.nick = o.nick; this.status = 'parada'; this.vezes = 0; }
  iniciar() { this.vezes++; this.status = 'online'; }
  parar() { this.status = 'parada'; }
  pausar() { this.status = 'pausada'; }
}

test('conta pausada, removida ou bloqueada antes da vez dela não entra', async () => {
  const hub = new Hub({ config: { intervaloEntreContasMs: 15 }, criarSessao: (o) => new Falsa(o) });
  hub.carregar(['A', 'B', 'C', 'D'].map((nick) => ({ nick })));
  const [a, b, c, d] = [...hub.sessoes.values()];
  hub.iniciar();
  b.pausar();
  hub.remover('C');
  await new Promise((r) => setTimeout(r, 120));
  assert.deepEqual([a.vezes, b.vezes, c.vezes, d.vezes], [1, 0, 0, 1]);
});

test('segurado pelo limite de ritmo, o seu clique continua valendo', () => {
  let agora = 0;
  const g = new Guardiao({ comandosPorMinuto: 1, agora: () => agora });
  const compra = { t: 'market.comprar', id: 5, qtd: 1, preco: 10, moeda: 'gold', sorteioUi: 1 };
  assert.equal(g.avaliar('A', { t: 'centro.curar' }).ok, true);
  agora = 50_000;
  g.autorizar('A', 'market.comprar');
  assert.equal(g.avaliar('A', compra).motivo, 'limite de comandos por minuto');
  agora = 61_000;
  assert.equal(g.avaliar('A', compra).ok, true, 'dentro dos 15 s do clique');
  agora = 122_000;
  assert.equal(g.avaliar('A', compra).ok, false, 'um clique, uma compra');
});

test('o lembrete do dia não repete depois de uma queda das contas', () => {
  const v = new Vigia();
  const T = Date.UTC(2026, 11, 21, 22);
  const c = [{ chave: 'prey:2026-12-21', tipo: 'prey', ativo: true, esperarMs: 0, titulo: 't', texto: 'x' }];
  assert.equal(v.verificar(c, T).length, 1);
  v.verificar([], T + 60_000);
  v.verificar([], T + 120_000);
  assert.equal(v.verificar(c, T + 180_000).length, 0);
});

class Soquete extends EventEmitter {
  constructor() { super(); this.readyState = 1; }
  send() {}
  close() { this.readyState = 3; }
}

test('servidor que aceita e derruba, ou conexão que nem abre, aumenta a espera', async () => {
  let ws;
  const s = new Sessao({ nick: 'A', token: 't', dispositivo: 'd', url: 'wss://exemplo.invalid', criarSocket: () => (ws = new Soquete()), tempos: { escalaEspera: 100 } });
  for (let i = 1; i <= 3; i++) {
    s.iniciar();
    ws.emit('message', JSON.stringify({ t: 'welcome', estado: {} }));
    ws.emit('close', 1006, '');
    assert.equal(s.tentativas, i);
  }
  s.parar();
  const q = new Sessao({ nick: 'B', token: 't', dispositivo: 'd', url: 'wss://exemplo.invalid', criarSocket: () => { throw new Error('sem rede'); }, tempos: { escalaEspera: 100 } });
  q.iniciar(); q.iniciar();
  assert.equal(q.tentativas, 2);
  q.parar();
  // Estável: depois do tempo no ar, a contagem zera.
  const e = new Sessao({ nick: 'C', token: 't', dispositivo: 'd', url: 'wss://exemplo.invalid', criarSocket: () => (ws = new Soquete()), tempos: { escalaEspera: 100, estavel: 20 } });
  e.tentativas = 4;
  e.iniciar();
  ws.emit('message', JSON.stringify({ t: 'welcome', estado: {} }));
  assert.equal(e.tentativas, 4);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(e.tentativas, 0);
  e.parar();
});

test('pedido segurado pelo hub não gasta a cota do Passe nem da chocadeira', async () => {
  const { PasseAuto } = await import('../src/passe-auto.js');
  const { ChocadeiraAuto } = await import('../src/chocadeira-auto.js');
  for (const x of [new PasseAuto(), new ChocadeiraAuto()]) {
    x.estado('A').enviados.push(1, 2);
    x.segurado('A');
    assert.equal(x.estado('A').enviados.length, 1);
  }
});

test('o sorteio da liberação tem 3 min e a resposta atrasada corrige o registro', async () => {
  const { RegistroDeCompras } = await import('../src/compras.js');
  let agora = 0;
  const r = new RegistroDeCompras([], { agora: () => agora });
  const c = r.anotar({ nick: 'A', tipo: 'anuncio', descricao: 'x', valor: 10, anuncioId: 7 });
  r.aoEvento('A', { k: 'mktSorteio', id: 7, fase: 'entrou' });
  agora = 120_000;
  assert.deepEqual(r.vencer(), [], 'o jogo leva até 2 min no sorteio');
  agora = 181_000;
  assert.equal(r.vencer()[0].estado, 'sem-resposta');
  agora = 200_000;
  r.aoEvento('A', { k: 'marketComprado', id: 7 });
  assert.equal(c.estado, 'comprada');
});

test('entrar de novo na conta conta como queda (o número da conexão não se repete entre sessões)', () => {
  const nova = () => { const s = new Sessao({ nick: 'A', token: 't', dispositivo: 'd', url: 'wss://exemplo.invalid', criarSocket: () => new Soquete() }); s.iniciar(); const id = s.idDaConexao; s.parar(); return id; };
  assert.notEqual(nova(), nova());
});
