import assert from 'node:assert/strict';
import { test } from 'node:test';
import { condicoesDoVoto, lerVoto, precisaConsultarVoto, situacaoDoVoto } from '../src/voto.js';
import { JanelasDoVoto, enderecoSeguro, mesmoSite, opcoesDaJanela, particaoDoVoto } from '../app/voto-janela.js';

const AGORA = 1_800_000_000_000;

test('lerVoto: guarda só https sem usuário/senha', () => {
  assert.equal(lerVoto({ url: 'https://idlehub.exemplo/votar/pokeidle', ativo: true }, AGORA).url, 'https://idlehub.exemplo/votar/pokeidle');
  for (const ruim of ['http://idlehub.exemplo/x', 'https://u:s@idlehub.exemplo/x', 'javascript:alert(1)', 'file:///c:/x', '', null])
    assert.equal(lerVoto({ url: ruim, ativo: true }, AGORA).url, null, String(ruim));
  assert.equal(lerVoto(null), null);
  assert.equal(lerVoto({ identificador: 'x'.repeat(60) }, AGORA).identificador.length, 40);
});

test('voto: consulta, situação e condições para o aviso', () => {
  const v = lerVoto({ ativo: true, esperaMs: 60_000, url: 'https://a.exemplo/v', votos: 3, votosPorDiamante: 2, noPar: 1 }, AGORA);
  assert.equal(precisaConsultarVoto(v, AGORA + 60_000), false); // menos de 5 min da última leitura
  assert.equal(precisaConsultarVoto(v, AGORA + 6 * 60_000), true); // a espera acabou
  assert.equal(situacaoDoVoto(v, AGORA).estado, 'esperando');
  assert.equal(situacaoDoVoto(v, AGORA + 60_000).estado, 'pronto');
  assert.equal(situacaoDoVoto(v, AGORA + 60_000).faltamVotos, 1);
  assert.deepEqual(condicoesDoVoto({ Treinador: v }, AGORA + 60_000).map((c) => [c.chave, c.ativo]), [['voto:Treinador', true]]);
});

test('janela do voto: endereço e site', () => {
  assert.ok(enderecoSeguro('https://idlehub.exemplo/x'));
  assert.equal(enderecoSeguro('https://a:b@idlehub.exemplo/x'), null);
  assert.equal(enderecoSeguro('http://idlehub.exemplo/x'), null);
  assert.ok(mesmoSite('https://www.idlehub.exemplo/y', 'https://idlehub.exemplo/x'));
  assert.equal(mesmoSite('https://api.idlehub.exemplo/y', 'https://www.idlehub.exemplo/x'), false); // irmão: vai para o navegador
  // sufixos públicos não liberam terceiros
  assert.equal(mesmoSite('https://evil.com.br/y', 'https://vote.idlehub.com.br/x'), false);
  assert.equal(mesmoSite('https://com.br/y', 'https://vote.idlehub.com.br/x'), false);
  assert.equal(mesmoSite('https://atacante.co.uk/y', 'https://idlehub.co.uk/x'), false);
  assert.equal(mesmoSite('https://outro.github.io/y', 'https://idlehub.github.io/x'), false);
  assert.equal(mesmoSite('https://outro.exemplo/y', 'https://idlehub.exemplo/x'), false);
  assert.equal(mesmoSite('https://idlehub.exemplo.mal.example/y', 'https://idlehub.exemplo/x'), false);
});

test('janela do voto: uma por conta, isolada, com a partição da conta', () => {
  assert.equal(particaoDoVoto('Treinador'), 'persist:voto-Treinador');
  assert.match(particaoDoVoto('../x y'), /^persist:voto-xy-[0-9a-z]+$/);
  assert.notEqual(particaoDoVoto('Conta1'), particaoDoVoto('Conta2'));
  // nicks parecidos não dividem a sessão (B2)
  assert.notEqual(particaoDoVoto('José'), particaoDoVoto('Jos'));
  assert.notEqual(particaoDoVoto('Ana.B'), particaoDoVoto('AnaB'));
  assert.notEqual(particaoDoVoto('Ñ'), particaoDoVoto('Ç'));
  assert.equal(particaoDoVoto('José'), particaoDoVoto('José')); // estável entre aberturas
  const o = opcoesDaJanela('Treinador');
  assert.equal(o.webPreferences.sandbox, true);
  assert.equal(o.webPreferences.contextIsolation, true);
  assert.equal(o.webPreferences.nodeIntegration, false);
  assert.equal(o.webPreferences.preload, undefined);
  assert.match(o.title, /Treinador/);
});

function janelaFalsa(opcoes) {
  const eventos = {}, wcEventos = {};
  const j = {
    opcoes, url: null, destruida: false, focada: 0,
    on: (n, f) => { eventos[n] = f; }, emitir: (n, ...a) => eventos[n]?.(...a),
    loadURL(u) { this.url = u; }, focus() { this.focada++; }, show() {}, setTitle(t) { this.titulo = t; },
    isDestroyed() { return this.destruida; }, close() { this.destruida = true; eventos.closed?.(); },
    webContents: {
      on: (n, f) => { wcEventos[n] = f; }, emitir: (n, ...a) => wcEventos[n]?.(...a),
      setWindowOpenHandler(f) { this.abrir = f; },
      session: { setPermissionRequestHandler(f) { this.permissao = f; }, setPermissionCheckHandler(f) { this.checagem = f; }, on(n, f) { this[n] = f; } },
    },
  };
  return j;
}

test('abrir o voto cria a janela da conta (não o navegador) e copia o nick', () => {
  const criadas = [], copiados = [], fora = [];
  const jv = new JanelasDoVoto({ criarJanela: (o) => { const j = janelaFalsa(o); criadas.push(j); return j; }, copiar: (t) => copiados.push(t), abrirFora: (u) => fora.push(u) });
  const r = jv.abrir({ nick: 'Treinador', url: 'https://idlehub.exemplo/votar', identificador: 'TreinadorBR' });
  assert.deepEqual(r, { ok: true, copiado: true, nova: true });
  assert.equal(criadas.length, 1);
  assert.equal(criadas[0].opcoes.webPreferences.partition, 'persist:voto-Treinador');
  assert.equal(criadas[0].url, 'https://idlehub.exemplo/votar');
  assert.deepEqual(copiados, ['TreinadorBR']);
  assert.deepEqual(fora, []); // nada vai para o navegador padrão
  // outra conta → outra janela e outra sessão
  jv.abrir({ nick: 'Reserva1', url: 'https://idlehub.exemplo/votar' });
  assert.equal(criadas.length, 2);
  assert.equal(criadas[1].opcoes.webPreferences.partition, 'persist:voto-Reserva1');
  assert.deepEqual(copiados, ['TreinadorBR', 'Reserva1']);
  // a mesma conta de novo → reaproveita a janela, sem recarregar (não perde um voto em andamento)
  criadas[0].url = 'https://idlehub.exemplo/votar/passo-2';
  const r2 = jv.abrir({ nick: 'Treinador', url: 'https://idlehub.exemplo/votar' });
  assert.equal(r2.nova, false);
  assert.equal(criadas.length, 2);
  assert.equal(criadas[0].focada, 1);
  assert.equal(criadas[0].url, 'https://idlehub.exemplo/votar/passo-2');
  // conta removida → a janela dela fecha
  jv.fechar('Reserva1');
  assert.equal(criadas[1].destruida, true);
  assert.equal(jv.aberta('Reserva1'), false);
  // fechou → abre de novo
  criadas[0].close();
  jv.abrir({ nick: 'Treinador', url: 'https://idlehub.exemplo/votar' });
  assert.equal(criadas.length, 3);
});

test('janela do voto: navegação, janelas novas e permissões', () => {
  const fora = [];
  let j;
  const jv = new JanelasDoVoto({ criarJanela: (o) => (j = janelaFalsa(o)), abrirFora: (u) => fora.push(u) });
  jv.abrir({ nick: 'Treinador', url: 'https://idlehub.exemplo/votar' });
  const navegar = (evento, destino) => { let b = false; j.webContents.emitir(evento, { preventDefault: () => { b = true; } }, destino); return b; };
  assert.equal(navegar('will-navigate', 'http://idlehub.exemplo/x'), true);
  assert.equal(navegar('will-navigate', 'https://idlehub.exemplo/obrigado'), false);
  // outro site https (anúncio, falso login) não abre dentro da janela com cara de hub (M1): vai para o navegador
  assert.equal(navegar('will-navigate', 'https://pokeidle-login.exemplo/entrar'), true);
  assert.deepEqual(fora, ['https://pokeidle-login.exemplo/entrar']);
  assert.equal(navegar('will-redirect', 'https://outro.exemplo/x'), true);
  assert.equal(fora.length, 2);
  fora.length = 0;
  const mesmo = j.webContents.abrir({ url: 'https://www.idlehub.exemplo/popup' });
  assert.equal(mesmo.action, 'allow');
  assert.equal(mesmo.overrideBrowserWindowOptions.webPreferences.partition, 'persist:voto-Treinador');
  assert.equal(j.webContents.abrir({ url: 'https://anuncio.exemplo/x' }).action, 'deny');
  assert.deepEqual(fora, ['https://anuncio.exemplo/x']);
  assert.equal(j.webContents.abrir({ url: 'javascript:alert(1)' }).action, 'deny');
  assert.equal(fora.length, 1);
  let resposta = null;
  j.webContents.session.permissao(null, 'notifications', (ok) => { resposta = ok; });
  assert.equal(resposta, false);
  assert.equal(j.webContents.session.checagem(), false);
  let baixou = true;
  j.webContents.session['will-download']({ preventDefault: () => { baixou = false; } });
  assert.equal(baixou, false);
  // janela filha do mesmo site recebe os mesmos ganchos (M2)
  const filha = janelaFalsa({});
  j.webContents.emitir('did-create-window', filha);
  let b = false;
  filha.webContents.emitir('will-navigate', { preventDefault: () => { b = true; } }, 'https://outro.exemplo/x');
  assert.equal(b, true);
  assert.equal(filha.webContents.abrir({ url: 'https://outro.exemplo/x' }).action, 'deny');
  assert.match(filha.titulo, /Treinador/);
});

test('janela do voto: recusa endereço inválido sem criar janela', () => {
  let criou = 0;
  const jv = new JanelasDoVoto({ criarJanela: () => { criou++; return janelaFalsa({}); } });
  for (const url of ['http://x.exemplo', 'https://u:p@x.exemplo', '', null]) assert.equal(jv.abrir({ nick: 'A', url }).ok, false);
  assert.equal(jv.abrir({ nick: '', url: 'https://x.exemplo' }).ok, false);
  assert.equal(criou, 0);
});
