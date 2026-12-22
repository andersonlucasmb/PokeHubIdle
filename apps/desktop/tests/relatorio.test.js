import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NOVIDADES, compararVersoes, novidadesAoAbrir } from '../src/novidades.js';
import { limparTexto, montarRelatorio, nomeDoRelatorio, prefsSemSegredos } from '../src/relatorio-erro.js';

test('Novidades: só depois de atualizar, só as versões novas, nunca na primeira instalação', () => {
  assert.equal(compararVersoes('1.10.0', '1.9.9'), 1);
  assert.equal(compararVersoes('v1.0.3', '1.0.3'), 0);
  assert.deepEqual(novidadesAoAbrir(null, '1.0.3'), { mostrar: [], gravar: '1.0.3' }, 'primeira instalação: grava e não mostra');
  assert.deepEqual(novidadesAoAbrir('1.0.3', '1.0.3'), { mostrar: [], gravar: null }, 'mesma versão: nada');
  assert.deepEqual(novidadesAoAbrir('1.0.4', '1.0.3').mostrar, [], 'voltou para uma mais velha: nada');
  const r = novidadesAoAbrir('1.0.1', '1.0.3');
  assert.deepEqual(r.mostrar.map((n) => n.versao), ['1.0.3', '1.0.2']);
  assert.equal(r.gravar, '1.0.3');
  assert.ok(NOVIDADES.every((n, i) => i === 0 || compararVersoes(NOVIDADES[i - 1].versao, n.versao) === 1), 'a mais nova no topo');
});

test('Novidades: a versão do package.json tem a sua entrada', async () => {
  const { readFile } = await import('node:fs/promises');
  const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(NOVIDADES.some((n) => n.versao === version), `falta a entrada de ${version} em src/novidades.js`);
});

test('Relatório de erro: limpa token, webhook, e-mail, usuário do PC, parâmetros e nicks', () => {
  const t = limparTexto('Treinador: entrou; token=abc.def {"token":"xyz"} senha: 123 Bearer eyJabc https://discord.com/api/webhooks/1/ab C:\\Users\\fulano\\AppData /home/ana/x a@b.com https://pokeidle.io/x?t=1 eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc segundaconta! Treinador2', ['Treinador', 'SegundaConta']);
  for (const fora of ['Treinador:', 'abc.def', 'xyz', '123', 'eyJabc', 'webhooks/1', 'fulano', '/ana/', 'a@b.com', 't=1', 'eyJhbGci', 'segundaconta']) assert.ok(!t.includes(fora), `${fora} ficou: ${t}`);
  assert.match(t, /^Conta 1: entrou/);
  assert.match(t, /Conta 2!/);
  assert.match(t, /Treinador2/, 'nick dentro de outra palavra não é trocado');
  assert.match(t, /https:\/\/pokeidle\.io\/x\?\[removido\]/);
  assert.equal(limparTexto('2026-12-08T04:23:10.123Z Mercado: preços lidos (12 itens)'), '2026-12-08T04:23:10.123Z Mercado: preços lidos (12 itens)', 'linha comum fica igual');
});

test('Relatório de erro: preferências sem campos secretos e o texto completo', () => {
  const p = prefsSemSegredos({ idioma: 'pt', avisos: { discord: { ligado: true, webhook: 'https://discord.com/api/webhooks/1/x' } }, sessaoToken: 'abc', lives: ['patopapao2'], obs: 'conta Treinador' }, ['Treinador']);
  assert.equal(p.avisos.discord.webhook, '[removido]');
  assert.equal(p.sessaoToken, '[removido]');
  assert.equal(p.obs, 'conta Conta 1');
  assert.deepEqual(p.lives, ['patopapao2']);
  const txt = montarRelatorio({ versao: '1.0.3', modo: 'instalado', sistema: 'Windows_NT 10 x64', contas: [{ nick: 'Treinador', status: 'online', nivel: 849 }], prefs: { idioma: 'pt' }, registros: ['2026-12-08T04:00:00.000Z Treinador: voltou à hunt'], agora: 0 });
  assert.ok(!txt.includes('Treinador'));
  assert.match(txt, /Hub: 1\.0\.3 \(instalado\)/);
  assert.match(txt, /Conta 1: online · nível 849/);
  assert.match(txt, /Conta 1: voltou à hunt/);
  assert.equal(nomeDoRelatorio(new Date(2026, 11, 8, 1, 5)), 'relatorio-pokeidle-hub-20261208-0105.txt');
});

test('relatório: tira também nicks que não estão conectados agora (outrosNicks)', async () => {
  const { montarRelatorio } = await import('../src/relatorio-erro.js');
  const t = montarRelatorio({ versao: '1', contas: [], outrosNicks: ['Treinador', 'x'], registros: ['Treinador: página do voto aberta na janela da conta'], agora: 0 });
  assert.ok(!t.includes('Treinador'));
  assert.ok(t.includes('Conta 1: página do voto aberta'));
});
