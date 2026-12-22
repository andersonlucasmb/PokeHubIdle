import assert from 'node:assert/strict';
import { test } from 'node:test';
import { armazemNaMemoria } from '../nucleo/armazem.js';
import { LivesDoApp, normalizarLives } from '../nucleo/app/lives.js';
import { Medidor, TEMPERATURA_ALTA } from '../nucleo/app/medidor.js';
import { normalizarPrefs } from '../nucleo/avisos.js';
import { urlDoJogo } from '../nucleo/app/icones-app.js';

test('2.2: o chat fecha entre as leituras por padrão, e a escolha vai para o lado nativo', async () => {
  assert.equal(normalizarLives({}).fecharChat, true);
  assert.equal(normalizarLives({ fecharChat: false }).fecharChat, false);
  let pedido = null;
  const ctl = { agora: () => 1_000_000, log: () => {}, armazem: armazemNaMemoria(), hub: { sessoes: new Map() } };
  const p = { abrir: async () => {}, fechar: async () => {}, ler: async () => null, entrar: async () => {}, fila: async (bau, fechar) => { pedido = { bau, fechar }; return []; } };
  const l = new LivesDoApp(ctl, { plataforma: p });
  await l.carregar();
  await l.rodada();
  assert.deepEqual(pedido, { bau: false, fechar: true });
  await l.mudar({ fecharChat: false });
  await l.rodada();
  assert.deepEqual(pedido, { bau: false, fechar: false });
});

test('2.2: a medição guarda a temperatura da bateria (agora e máxima)', async () => {
  const m = new Medidor({ armazem: armazemNaMemoria(), agora: () => 0 });
  await m.comecar({ em: 0, bateria: 90, carregando: false, bytes: 0, rede: 'wifi', quedas: {}, temperatura: 38 });
  await m.anotar({ em: 3_600_000, bateria: 85, carregando: false, bytes: 0, rede: 'wifi', quedas: {}, temperatura: 47 });
  await m.anotar({ em: 7_200_000, bateria: 80, carregando: false, bytes: 0, rede: 'wifi', quedas: {}, temperatura: 41 });
  assert.deepEqual(m.resumo().temperatura, { agora: 41, max: 47 });
  assert.equal(TEMPERATURA_ALTA, 45);
});

test('2.2: economia nas preferências (ULTRA e aviso ao servidor por padrão) e ícones só do pokeidle.io', () => {
  assert.deepEqual(normalizarPrefs({}).economia, { servidor: true, jogo: 'ultra' });
  assert.deepEqual(normalizarPrefs({ economia: { servidor: false, jogo: 'jogo' } }).economia, { servidor: false, jogo: 'jogo' });
  assert.equal(normalizarPrefs({ economia: { jogo: 'x' } }).economia.jogo, 'ultra');
  assert.equal(urlDoJogo('site/assets/items/bone.png'), 'https://pokeidle.io/assets/site/assets/items/bone.png');
  assert.equal(urlDoJogo('https://outro.site/x.png'), null);
  assert.equal(urlDoJogo('../../x.png'), null);
});
