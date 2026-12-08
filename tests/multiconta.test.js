import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Hub } from '../src/hub.js';
import { normalizarPrefs } from '../src/avisos.js';
import { normalizarConfig } from '../src/reabastecer.js';

const falsa = (o) => ({ nick: o.nick, on() {}, enviar: () => true, resumo: () => ({ nick: o.nick }), parar() { this.parada = true; }, pausar() {}, iniciar() {} });

test('Multi-conta: entrar de novo numa conta mantém a ordem (cofre e hub)', async () => {
  process.env.HUB_COFRE_TESTE = '1';
  const { salvarConta, lerContas } = await import('../src/cofre.js');
  const arq = join(mkdtempSync(join(tmpdir(), 'hub-')), 'contas.json');
  for (const nick of ['Principal', 'Reserva1', 'Reserva2']) salvarConta(arq, { nick, token: `tok-${nick}-aaaaaaaaaaaa`, dispositivo: 'disp-12345678' });
  salvarConta(arq, { nick: 'Principal', token: 'tok-novo-bbbbbbbbbbbbbbbb', dispositivo: 'disp-12345678' });
  const lidas = lerContas(arq);
  assert.deepEqual(lidas.map((c) => c.nick), ['Principal', 'Reserva1', 'Reserva2']);
  assert.equal(lidas[0].token, 'tok-novo-bbbbbbbbbbbbbbbb');

  const hub = new Hub({ config: { guardiao: {} }, criarSessao: falsa });
  hub.carregar([{ nick: 'Principal' }, { nick: 'Reserva1' }, { nick: 'Reserva2' }]);
  const antiga = hub.sessoes.get('Principal');
  hub.adicionar({ nick: 'Principal' });
  assert.deepEqual([...hub.sessoes.keys()], ['Principal', 'Reserva1', 'Reserva2']);
  assert.notEqual(hub.sessoes.get('Principal'), antiga);
  assert.equal(antiga.parada, true);
});

test('Multi-conta: 5ª conta é recusada sem derrubar as outras', () => {
  const hub = new Hub({ config: { guardiao: {} }, criarSessao: falsa });
  hub.carregar(['a', 'b', 'c', 'd'].map((nick) => ({ nick })));
  assert.throws(() => hub.adicionar({ nick: 'e' }), /Guardião/);
  assert.equal(hub.sessoes.size, 4);
  hub.adicionar({ nick: 'b' }); // re-login de uma das 4 continua valendo
  assert.deepEqual([...hub.sessoes.keys()], ['a', 'b', 'c', 'd']);
  assert.equal(hub.guardiao.conferirContas([{ nick: 'a' }, { nick: 'A' }]).ok, false, 'mesma conta com outra grafia');
});

test('Multi-conta: preferências e reabastecer aguentam dados velhos ou estranhos', () => {
  assert.equal(normalizarPrefs({}).contaPrincipal, null);
  assert.equal(normalizarPrefs({ contaPrincipal: 42 }).contaPrincipal, null);
  assert.equal(normalizarPrefs({ contaPrincipal: 'x'.repeat(80) }).contaPrincipal.length, 40);
  assert.equal(normalizarConfig({ ativo: true }).contas, null, 'config antiga: sem lista de contas');
  assert.deepEqual(normalizarConfig({ contas: ['a', 'a', 7, '', 'b', 'c', 'd', 'e'] }).contas, ['a', 'b', 'c', 'd']);
});

test('Multi-conta: remover conta do hub e do cofre (remover conta)', async () => {
  process.env.HUB_COFRE_TESTE = '1';
  const { salvarConta, lerContas, removerConta } = await import('../src/cofre.js');
  const arq = join(mkdtempSync(join(tmpdir(), 'hub-')), 'contas.json');
  for (const nick of ['Principal', 'Excluida']) salvarConta(arq, { nick, token: `tok-${nick}-aaaaaaaaaaaa`, dispositivo: 'disp-12345678' });
  assert.equal(removerConta(arq, 'excluida'), 1, 'mesma conta com outra grafia');
  assert.deepEqual(lerContas(arq).map((c) => c.nick), ['Principal']);
  assert.equal(removerConta(arq, 'NaoExiste'), 1);
  const hub = new Hub({ config: { guardiao: {} }, criarSessao: falsa });
  hub.carregar([{ nick: 'Principal' }, { nick: 'Excluida' }]);
  const s = hub.sessoes.get('Excluida');
  assert.equal(hub.remover('Excluida'), true);
  assert.equal(s.parada, true);
  assert.deepEqual([...hub.sessoes.keys()], ['Principal']);
  assert.equal(hub.remover('Excluida'), false);
  hub.adicionar({ nick: 'Nova' }); // a vaga volta a ficar livre
  assert.equal(hub.sessoes.size, 2);
  const P = await import('../src/protocolo.js');
  assert.equal(P.ALERTAS['login.precisaNick'], 'sem-nick');
});
