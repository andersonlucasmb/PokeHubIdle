// Cenários de borda achados na revisão de 25/11: PC dormindo, histórico de pontos com buracos e aviso do jogo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Sessao } from '../src/sessao.js';
import { amostrasRecentes, pontosPorHora } from '../app/pontos.js';
import { relogiosDaConta } from '../src/relogios.js';

function sessaoComRelogio() {
  let t = 1_000_000;
  const s = new Sessao({ nick: 'Treinador', token: 'tok-1234567890abcdef', dispositivo: 'disp-12345678', url: 'ws://127.0.0.1:1', agora: () => t });
  return { s, avancar: (ms) => { t += ms; }, agora: () => t };
}

test('PC dormindo: o tempo sem mensagens do jogo não entra nas horas online', () => {
  const { s, avancar, agora } = sessaoComRelogio();
  s.ultimaMsgJogo = agora();
  s.mudar('online');
  avancar(10 * 60_000); // 10 min jogando
  s.ultimaMsgJogo = agora();
  avancar(8 * 3_600_000); // 8 h dormindo, sem nenhuma mensagem
  assert.ok(s.msOnline() <= 10 * 60_000 + 30_000, `contou ${s.msOnline()} ms`);
  s.mudar('reconectando', 'jogo parado');
  assert.ok(s.metricas.msOnline <= 10 * 60_000 + 30_000);
  assert.ok(s.metricas.msOnline >= 10 * 60_000);
});

test('online normal: conta o tempo todo enquanto o jogo manda mensagens', () => {
  const { s, avancar, agora } = sessaoComRelogio();
  s.ultimaMsgJogo = agora();
  s.mudar('online');
  for (let i = 0; i < 60; i++) { avancar(60_000); s.ultimaMsgJogo = agora(); }
  assert.equal(s.msOnline(), 60 * 60_000);
});

test('ritmo de pontos parte do histórico recente e corta no buraco de hub fechado', () => {
  const agora = 10 * 3_600_000;
  const h = [];
  // trecho antigo (antes de um buraco de 2 h): não pode entrar
  for (let i = 0; i < 10; i++) h.push([agora - 4 * 3_600_000 + i * 60_000, 100 + i * 10]);
  // trecho contínuo da última meia hora: 1 leitura por minuto, +1 ponto por minuto (60/h)
  for (let i = 30; i >= 1; i--) h.push([agora - i * 60_000, 1000 + (30 - i)]);
  const a = amostrasRecentes(h, { agora });
  assert.equal(a.length, 30);
  assert.equal(a[0].saldo, 1000);
  assert.equal(pontosPorHora(a), 60);
  // último registro velho demais (hub fechado há 1 h): começa vazio
  assert.deepEqual(amostrasRecentes(h, { agora: agora + 3_600_000 }), []);
  // entradas quebradas não derrubam
  assert.deepEqual(amostrasRecentes([[null, 1], ['x', 2]], { agora }), []);
  assert.deepEqual(amostrasRecentes(undefined, { agora }), []);
});

test('aviso do jogo fica guardado com a hora (a troca de hunt mostra o motivo)', () => {
  const { s, agora } = sessaoComRelogio();
  s.ws = { readyState: 1, close() {} };
  s.aoMensagem(s.ws, JSON.stringify({ t: 'erro', chave: 'hunt.bloqueada', msg: 'Precisa do ticket' }));
  assert.equal(s.ultimoAviso.texto, 'Precisa do ticket');
  assert.equal(s.ultimoAviso.em, agora());
});

test('chocadeira vazia aparece como vaga livre', () => {
  const r = relogiosDaConta({ chocadeira: { total: 1, ovos: [] } }, {}, 1000);
  const livre = r.find((x) => x.livre);
  assert.ok(livre);
  assert.equal(livre.nome, '1 slot livre');
});

test('mercado: anúncio no piso (2) não vira desconto nem alerta de alvo', async () => {
  const { descontos, anunciosNoPiso, linhasDoMercado, situacaoObservado } = await import('../src/mercado.js');
  // formato real: quase todo item com mínimo 2 em gemas; um com 2 de ouro
  const linhas = linhasDoMercado(
    { 23: { anuncios: 3695, minGold: 2, minOrb: 2 }, 87: { anuncios: 2258, minGold: 30998, minOrb: 2 }, 5: { anuncios: 40, minGold: 3000, minOrb: null } },
    { 23: { gold: { media: 20447, unidades: 3529440 }, orb: { media: 17, unidades: 9104 } }, 87: { gold: { media: 31536, unidades: 2300499 }, orb: { media: 25, unidades: 2138 } }, 5: { gold: { media: 10000, unidades: 50 } } },
  );
  const d = descontos(linhas);
  assert.deepEqual(d.map((x) => x.itemId), [5]); // só o desconto de verdade (3.000 contra 10.000)
  assert.deepEqual(anunciosNoPiso(linhas), { ouro: 1, gemas: 2 });
  const s = situacaoObservado({ itemId: 23, alvoGold: 15000, alvoOrb: null }, linhas.get(23));
  assert.equal(s.abaixo, false);
  assert.equal(s.noPiso, true);
  assert.equal(situacaoObservado({ itemId: 5, alvoGold: 3500 }, linhas.get(5)).abaixo, true);
});
