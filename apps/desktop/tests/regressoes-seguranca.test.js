import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { connect } from 'node:net';
import { motivoParaRecusar, veioDoJogo } from '../src/hunt/modulo-confiavel.js';
import { ipcConferido, negarPermissoes, tokenDaConta } from '../app/ipc-seguro.js';
import { criarPainel } from '../src/painel.js';

// Regressões de segurança.

test('módulo do jogo com acesso ao Node, a endereço de fora ou à ponte nativa não roda', () => {
  const ruins = [
    "import { exec } from 'node:child_process';", "import fs from 'fs'; export const a = 1;", "const m = await import('os');",
    "import 'data:text/javascript,1';", "export * from 'https://exemplo.invalid/x.mjs';", "import e from 'electron';",
    "globalThis.process.getBuiltinModule('fs')", 'process.binding("fs")', 'window.Capacitor.Plugins', 'const x = await import(`node:os`)',
  ];
  for (const r of ruins) assert.ok(motivoParaRecusar(r), r);
  const bons = [
    "import { a } from './nota-pokemon.mjs'; export const b = (x) => x / a;",
    "// vem de from 'golpes' do cliente\nexport const TAXA = 0.05;", "import '../shared/x.mjs';",
    "/**\n * @see import x from 'node:fs'\n */\nexport const dev = typeof process !== 'undefined' && process.env.NODE_ENV === 'test'; export const nome = 'Capacitor';",
    "export const processar = (p) => p.path ?? p.url; // o processo de captura",
  ];
  for (const b of bons) assert.equal(motivoParaRecusar(b), null, b);
  assert.equal(veioDoJogo({ url: 'https://pokeidle.io/shared/x.mjs' }), true);
  assert.equal(veioDoJogo({ url: 'https://pokeidle.io.exemplo.invalid/x.mjs' }), false);
  assert.equal(veioDoJogo({ url: 'http://pokeidle.io/x.mjs' }), false);
});

test('o IPC só atende a janela dona do canal', () => {
  const canais = {};
  const recusados = [];
  const ipc = ipcConferido({ handle: (c, f) => { canais[c] = f; }, on: (c, f) => { canais[c] = f; } }, (_c, e) => e.sender === 'janela', (c) => recusados.push(c));
  let vezes = 0;
  ipc.handle('a', (_e, x) => x + 1);
  ipc.on('b', () => { vezes++; });
  assert.equal(canais.a({ sender: 'janela' }, 1), 2);
  assert.throws(() => canais.a({ sender: 'fora' }, 1), /recusado/);
  canais.b({ sender: 'fora' });
  canais.b({ sender: 'janela' });
  assert.equal(vezes, 1);
  assert.deepEqual(recusados, ['a', 'b']);
});

test('partição nova nega câmera, microfone, localização e notificação', () => {
  const s = {};
  negarPermissoes({ setPermissionRequestHandler: (f) => { s.pedir = f; }, setPermissionCheckHandler: (f) => { s.checar = f; } });
  for (const p of ['media', 'geolocation', 'notifications', 'openExternal', 'clipboard-read', 'usb']) {
    s.pedir(null, p, (ok) => assert.equal(ok, false, p));
    assert.equal(s.checar(null, p), false, p);
  }
  s.pedir(null, 'fullscreen', (ok) => assert.equal(ok, true));
});

test('pedido malformado ao painel responde erro e não derruba o hub', async () => {
  const hub = { estadoParaPainel: () => ({}), acaoConta: () => true, pararTudo() {}, liberar() {} };
  const { servidor } = criarPainel(hub, { porta: 0, host: '127.0.0.1' });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const { port } = servidor.address();
  const pedir = (texto) => new Promise((ok) => { const c = connect(port, '127.0.0.1', () => c.end(texto)); let r = ''; c.on('data', (d) => { r += d; }); c.on('close', () => ok(r.split('\r\n')[0])); });
  assert.match(await pedir('GET // HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'), /403/);
  assert.match(await pedir('GET // HTTP/1.1\r\nHost: 127.0.0.1:0\r\nConnection: close\r\n\r\n'), /40[04]/);
  servidor.close();
});

test('outra conta na tela do jogo não troca o token; nick de terceiros fora do registro', () => {
  assert.equal(tokenDaConta({ nick: 'ANA', token: 't' }, 'Ana'), 't');
  assert.equal(tokenDaConta({ nick: 'Bia', token: 't' }, 'Ana'), null);
  assert.equal(tokenDaConta(null, 'Ana'), null);
  const p = readFileSync(new URL('../app/principal.js', import.meta.url), 'utf8');
  assert.ok(!/log\([^\n]*vendedor \$\{/.test(p));
});
