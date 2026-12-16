import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Guardiao } from '../src/guardiao.js';
import { pacotesDoBonus, previsaoDeResgate } from '../src/recompensas.js';
import { relogiosDaConta } from '../src/relogios.js';
import { Sessao } from '../src/sessao.js';
import {
  avisoDaGuerra, ehTorre, limparTorre, precisaLerTermos, precisaPedirGuerra, precisaPedirTorre, relogioDaTorre, resumoDaGuerra, termosPendentes,
} from '../src/torre-guerra.js';
import { VoltaAposDesmaio as VoltaHunt } from '../src/volta-hunt.js';

const agora = 1_800_000_000_000;

test('Torre: slug dos andares', () => {
  assert.equal(ehTorre('torre_001'), true);
  assert.equal(ehTorre('torre_100'), true);
  assert.equal(ehTorre('viridian-forest'), false);
  assert.equal(ehTorre('torre_1'), false);
  assert.equal(ehTorre(null), false);
});

test('Torre: resposta limpa e relógio da entrada do dia', () => {
  const t = limparTorre({ t: 'torre', info: { rotacao: 2, ligada: true, usadaHoje: false, ativa: false, proximaVirada: agora + 3_600_000, tokens: 12, recordeSemana: { andar: 34, posicao: 210 } } }, agora);
  assert.equal(t.tokens, 12);
  const r = relogioDaTorre(t, agora);
  assert.equal(r.nome, 'Torre: entrada disponível');
  assert.equal(r.pronto, true);
  assert.match(r.detalhe, /12 Boss Tokens/);
  assert.match(r.detalhe, /andar 34/);
  const usada = relogioDaTorre({ ...t, usadaHoje: true, hoje: { alvo: 30, andarMax: 27 } }, agora);
  assert.equal(usada.nome, 'Torre: entrada de hoje usada');
  assert.equal(usada.ate, agora + 3_600_000);
  assert.match(usada.detalhe, /andar 27/);
  assert.equal(relogioDaTorre({ ...t, usadaHoje: true }, agora + 3_600_001).nome, 'Torre: entrada disponível', 'depois da virada, volta a ficar disponível');
  assert.equal(relogioDaTorre({ ...t, ligada: false }, agora), null, 'Torre fechada: sem relógio');
  assert.equal(relogioDaTorre({ ...t, ativa: true }, agora).nome, 'Torre: subindo agora');
  assert.equal(limparTorre({ t: 'torre' }), null);
});

test('Torre: quando pedir de novo (10 min, ou logo após a virada)', () => {
  assert.equal(precisaPedirTorre(null, agora), true);
  const t = { em: agora, proximaVirada: agora + 3_600_000 };
  assert.equal(precisaPedirTorre(t, agora + 60_000), false);
  assert.equal(precisaPedirTorre(t, agora + 10 * 60_000), true);
  assert.equal(precisaPedirTorre({ em: agora, proximaVirada: agora + 1000 }, agora + 2000), true);
});

test('Torre entra no relógio da conta', () => {
  const torre = limparTorre({ info: { ligada: true, usadaHoje: false, tokens: 3, proximaVirada: agora + 1000 } }, agora);
  const r = relogiosDaConta({}, { torre }, agora);
  assert.equal(r[0].grupo, 'Torre');
  assert.equal(r[0].pronto, true);
});

test('Guerra: posição pela força, corte das 64 e a última guerra', () => {
  const registradas = Array.from({ length: 70 }, (_, i) => ({ id: i + 1, nome: `G${i + 1}`, gp: 100 - i, forca: 10_000 - i * 10 }));
  const pvp = { vagas: 64, registradas, minhaRegistrada: true, proximoEm: agora + 1000, ultima: { dia: '2026-12-04', placar: [{ id: 2, pos: 5 }], foraIds: [66] } };
  const dentro = resumoDaGuerra(pvp, 10, agora);
  assert.equal(dentro.posicao, 10);
  assert.equal(dentro.foraDoCorte, false);
  assert.equal(dentro.ultima.lutou, false);
  assert.equal(avisoDaGuerra(dentro), null);
  const fora = resumoDaGuerra(pvp, 66, agora);
  assert.equal(fora.posicao, 66);
  assert.equal(fora.foraDoCorte, true);
  assert.equal(fora.ultima.foraDoCorte, true);
  assert.match(avisoDaGuerra(fora), /66º de 70 inscritas, abaixo do corte das 64/);
  const lutou = resumoDaGuerra(pvp, 2, agora);
  assert.equal(lutou.ultima.lutou, true);
  assert.equal(lutou.ultima.pos, 5);
  // empate de força: mais GP primeiro, depois a guild mais antiga
  const empate = resumoDaGuerra({ vagas: 1, registradas: [{ id: 9, gp: 5, forca: 100 }, { id: 3, gp: 5, forca: 100 }, { id: 4, gp: 7, forca: 100 }] }, 3, agora);
  assert.equal(empate.posicao, 2);
  assert.equal(empate.foraDoCorte, true);
  assert.equal(resumoDaGuerra(pvp, null, agora), null, 'conta sem guild');
  assert.equal(precisaPedirGuerra(null, agora), true);
  assert.equal(precisaPedirGuerra({ em: agora }, agora + 60_000), false);
});

test('Termos: só avisa quando a versão aceita é diferente da atual', () => {
  assert.equal(termosPendentes('2026-10-12', '2026-12-03'), true);
  assert.equal(termosPendentes(null, '2026-12-03'), true, 'nunca aceitou');
  assert.equal(termosPendentes('2026-12-03', '2026-12-03'), false);
  assert.equal(termosPendentes(undefined, '2026-12-03'), false, 'ainda não lido');
  assert.equal(termosPendentes('2026-10-12', null), false, 'sem a versão do jogo');
  assert.equal(precisaLerTermos(null, agora), true);
  assert.equal(precisaLerTermos({ em: agora }, agora + 3_600_000), false);
});

test('Termos: lê /auth/conta só com o token e adota o token novo, como a tela oficial', async () => {
  const s = new Sessao({ nick: 'a', token: 'velho', criarSocket: () => ({ on() {}, close() {} }), agora: () => agora });
  const tokens = [];
  s.on('token', (e) => tokens.push(e.token));
  let pedido = null;
  const r = await s.lerTermos({ fetch: async (url, opcoes) => { pedido = { url, opcoes }; return { ok: true, json: async () => ({ termosVersao: '2026-10-12', tokenNovo: 'novo', nick: 'a' }) }; } });
  assert.equal(pedido.url, 'https://pokeidle.io/auth/conta');
  assert.equal(pedido.opcoes.method, 'POST');
  assert.deepEqual(JSON.parse(pedido.opcoes.body), { token: 'velho' });
  assert.equal(r.versao, '2026-10-12');
  assert.equal(s.token, 'novo');
  assert.deepEqual(tokens, ['novo']);
  assert.equal(s.resumo().termosVersao, '2026-10-12');
  assert.ok(!JSON.stringify(s.resumo()).includes('novo"'), 'o resumo nunca leva o token');
  const erro = await s.lerTermos({ fetch: async () => ({ ok: false, status: 401 }) });
  assert.equal(erro.versao, undefined);
  assert.equal(s.token, 'novo', 'erro não apaga o token');
});

test('Sessão: guarda a Torre e a Guerra das respostas e não mede ritmo na Torre', () => {
  const ws = { on() {}, close() {} };
  const s = new Sessao({ nick: 'a', token: 't', criarSocket: () => ws, agora: () => agora });
  s.ws = ws;
  s.conta = { huntSlug: 'torre_012', guild: { id: 7 } };
  s.aoMensagem(ws, JSON.stringify({ t: 'torre', info: { ligada: true, usadaHoje: true, tokens: 2, proximaVirada: agora + 5000 } }));
  assert.equal(s.resumo().torre.usadaHoje, true);
  s.aoMensagem(ws, JSON.stringify({ t: 'guild', pvp: { vagas: 64, registradas: [{ id: 7, forca: 10 }] } }));
  assert.equal(s.resumo().guerra.posicao, 1);
  s.aoMensagem(ws, JSON.stringify({ t: 'batalha', ev: [{ k: 'morte', quem: 'selvagem', xp: 100 }, { k: 'morte', quem: 'selvagem', xp: 100 }] }));
  assert.equal(s.porHunt.size, 0, 'abates na Torre não entram no ritmo das hunts');
  assert.equal(s.xpDaHuntAtual(), null);
});

test('Volta à hunt: nunca volta para a Torre e não mexe se a equipe cair lá dentro', () => {
  const v = new VoltaHunt();
  v.anotarEstado('a', { huntSlug: 'viridian-forest' });
  v.anotarEstado('a', { huntSlug: 'torre_005' });
  assert.equal(v.estado('a').ultimaHunt, 'viridian-forest', 'a Torre não vira a "última hunt"');
  v.anotarEvento('a', { k: 'centro', motivo: 'morte' }, agora);
  assert.equal(v.estado('a').fase, 'nada', 'caiu na Torre: o hub não volta');
  v.anotarEstado('a', { huntSlug: 'viridian-forest' });
  v.anotarEvento('a', { k: 'centro', motivo: 'morte' }, agora + 1000);
  assert.equal(v.estado('a').fase, 'esperandoJogo', 'fora da Torre continua igual');
});

test('Guardião: libera só as consultas da Torre e da Guerra', () => {
  const g = new Guardiao({ comandosPorMinuto: 100 });
  assert.equal(g.avaliar('a', { t: 'torre.info' }).ok, true);
  assert.equal(g.avaliar('a', { t: 'guild.pvp.info', forca: 1 }).ok, true);
  assert.equal(g.avaliar('a', { t: 'guild.pvp.info' }).ok, true);
  for (const m of [{ t: 'torre.entrar', alvo: 10 }, { t: 'torre.sair' }, { t: 'torre.escolher', opcao: 'cura' }, { t: 'torre.info', alvo: 10 }, { t: 'guild.pvp.registrar' }, { t: 'guild.pvp.info', forca: 2 }, { t: 'guild.escalacao.salvar' }]) {
    assert.equal(g.avaliar('a', m).ok, false, m.t);
  }
});

test('Pacotes de horas: custo vezes a quantidade e o maior que o saldo paga', () => {
  const p = pacotesDoBonus(3000, [1, 3, 5, 10, 3, 'x'], 16_000);
  assert.deepEqual(p.pacotes.map((x) => [x.vezes, x.custo, x.pronto]), [[3, 9000, true], [5, 15000, true], [10, 30000, false]]);
  assert.equal(p.maiorPronto.vezes, 5);
  assert.equal(pacotesDoBonus(3000, [], 99_999).maiorPronto, null);
  const r = previsaoDeResgate({ recompensas: [{ tipo: 'xp', custo: 3000 }], saldo: 10_000, pontosH: 300, pacotes: [3, 10] });
  assert.equal(r[0].pronto, true);
  assert.equal(r[0].maiorPronto.vezes, 3);
  assert.equal(r[0].pacotes.length, 2);
});

test('cofre fora do Windows: chaveiro do sistema, e recusa o chaveiro falso (basic_text)', async () => {
  const { cifrar, decifrar, usarChaveiroDoSistema } = await import('../src/cofre.js');
  if (process.platform === 'win32') return;
  const falso = { isEncryptionAvailable: () => true, getSelectedStorageBackend: () => 'gnome_libsecret', encryptString: (t) => Buffer.from(`x${t}`), decryptString: (b) => b.toString().slice(1) };
  usarChaveiroDoSistema(falso);
  const c = cifrar('segredo');
  assert.ok(c.startsWith('ss:'));
  assert.ok(!c.includes('segredo'));
  assert.equal(decifrar(c), 'segredo');
  usarChaveiroDoSistema({ ...falso, getSelectedStorageBackend: () => 'basic_text' });
  assert.throws(() => cifrar('segredo'), /chaveiro/);
  usarChaveiroDoSistema(null);
  assert.throws(() => cifrar('segredo'), /chaveiro/);
});

test('atualização: repositório do pacote e comparação de versões', async () => {
  const { repositorioDoGitHub, versaoMaior } = await import('../app/atualizacao.js').catch(() => ({}));
  if (!repositorioDoGitHub) return; // precisa do Electron para importar
  assert.equal(repositorioDoGitHub({ build: { publish: null } }), null);
  assert.equal(repositorioDoGitHub({ build: { publish: [{ provider: 'github', owner: 'a', repo: 'b' }] } }), 'a/b');
  assert.equal(versaoMaior('0.4.1', '0.4.0'), true);
  assert.equal(versaoMaior('0.10.0', '0.9.9'), true);
  assert.equal(versaoMaior('v0.4.0', '0.4.0'), false);
});

test('pasta de dados: .bat ao lado, portátil ao lado do .exe, instalado na pasta do usuário', async () => {
  const { pastaDeDados } = await import('../src/config.js');
  const { join } = await import('node:path');
  assert.equal(pastaDeDados({ env: {}, raiz: '/x/hub' }), join('/x/hub', 'dados'));
  assert.equal(pastaDeDados({ env: { HUB_DADOS: '/d' }, raiz: '/x' }), '/d');
  assert.equal(pastaDeDados({ env: { PORTABLE_EXECUTABLE_DIR: '/p' }, raiz: '/x' }), join('/p', 'PokeIdle Hub - dados'));
  assert.equal(pastaDeDados({ env: {}, raiz: '/opt/PokeIdle Hub/resources/app.asar', plataforma: 'linux', casa: '/home/a' }), join('/home/a', '.config', 'PokeIdle Hub', 'dados'));
  assert.equal(pastaDeDados({ env: { APPDATA: '/ad' }, raiz: 'C:\\Program Files\\PokeIdle Hub\\resources\\app.asar', plataforma: 'win32' }), join('/ad', 'PokeIdle Hub', 'dados'));
});

test('1.1.3: relógio da Guerra, posição da Torre no ranking e campos novos só pelo nome', async () => {
  const { camposNovos, CAMPOS_CONHECIDOS, relogioDaGuerra, relogioDaTorre } = await import('../src/torre-guerra.js');
  const agora = Date.UTC(2026, 11, 15, 12);
  const r = relogioDaGuerra({ inscrita: true, posicao: 12, inscritas: 80, vagas: 64, proximaEm: agora + 3_600_000, ultima: { lutou: true, pos: 3, total: 64 } }, agora);
  assert.equal(r.nome, 'Guerra de Guilds');
  assert.equal(r.detalhe, 'inscrita · 12º de 80 (corte: 64) · última: 3º de 64');
  assert.equal(relogioDaGuerra({ proximaEm: agora - 3_600_000 }, agora), null);
  const t = relogioDaTorre({ ligada: true, usadaHoje: false, ativa: false, tokens: 2, recordeSemana: { andar: 40, posicao: 7 }, em: agora }, agora);
  assert.match(t.detalhe, /andar 40 \(7º no ranking\)/);
  assert.match(t.detalhe, /nada cura/);
  assert.deepEqual(camposNovos({ vagas: 64, time: [1, 2], premios: {}, 'x-y': 1 }, CAMPOS_CONHECIDOS.pvp), ['premios', 'time']);
  assert.deepEqual(camposNovos(null), []);
});

test('1.1.4: prêmio da semana e próximo título da Torre (do módulo do jogo) e o time da guerra', async () => {
  const { limparTorre, relogioDaSemanaTorre, proximoMarcoDaTorre, resumoDaGuerra, relogioDoTimeDaGuerra, avisoDaGuerra, camposNovos, CAMPOS_CONHECIDOS } = await import('../src/torre-guerra.js');
  const agora = Date.UTC(2026, 11, 15, 12);
  // módulo de mentira com o mesmo formato do shared/torre.mjs (os números do jogo não ficam no repositório)
  const mod = {
    premioDaSemanaTorre: (p) => (p === 1 ? { diamantes: 9, selo: true } : p <= 10 ? { diamantes: 3, selo: false } : null),
    PREMIADOS_SEMANA_TORRE: 10,
    MARCOS_TORRE: { 20: { titulo: 'a' }, 60: { titulo: 'b' } },
    ANDARES_DE_MARCO: [20, 60],
    NOMES_TITULO_TORRE: { a: 'Título A', b: 'Título B' },
    fimDaSemanaTorre: () => agora + 5_000,
  };
  const t = limparTorre({ info: { ligada: true, tokens: 1, recordeSemana: { andar: 30, posicao: 4 }, semana: 51, fimDaSemana: Math.floor((agora + 86_400_000) / 1000), marcos: [20], rotacao: 2 } }, agora);
  assert.equal(t.fimDaSemana, agora + 86_400_000);
  assert.deepEqual(t.marcos, [20]);
  const s = relogioDaSemanaTorre(t, agora, mod);
  assert.equal(s.ate, agora + 86_400_000);
  assert.equal(s.detalhe, 'prêmio na posição de agora: 3 diamantes');
  assert.equal(relogioDaSemanaTorre({ ...t, recordeSemana: { andar: 30, posicao: 1 } }, agora, mod).detalhe, 'prêmio na posição de agora: 9 diamantes e o selo');
  assert.equal(relogioDaSemanaTorre({ ...t, recordeSemana: { andar: 3, posicao: 50 } }, agora, mod).detalhe, 'prêmio só até o 10º lugar');
  assert.equal(relogioDaSemanaTorre({ ...t, fimDaSemana: null }, agora, mod).ate, agora + 5_000);
  assert.equal(relogioDaSemanaTorre({ ...t, fimDaSemana: null }, agora, null), null);
  assert.equal(relogioDaSemanaTorre({ ...t, ligada: false }, agora, mod), null);
  assert.equal(proximoMarcoDaTorre(t, mod).detalhe, 'andar 60: Título B');
  assert.equal(proximoMarcoDaTorre({ ...t, marcos: [20, 60] }, mod), null);
  assert.equal(proximoMarcoDaTorre(t, null), null);
  assert.deepEqual(limparTorre({ info: { ligada: true, marcos: { 60: 1, 20: 1, 999: 1 } } }, agora).marcos, [20, 60]);
  assert.equal(limparTorre({ info: { ligada: true, marcos: 'x' } }, agora).marcos, null);
  // guerra: maxTime vira o tamanho do time
  const g = resumoDaGuerra({ vagas: 2, maxTime: 15, registradas: [{ id: 1, forca: 9 }, { id: 2, forca: 8 }, { id: 3, forca: 1 }] }, 3, agora);
  assert.equal(g.time, 15);
  assert.equal(relogioDoTimeDaGuerra(g).detalhe, 'até 15 no time');
  assert.match(avisoDaGuerra(g), /Escale os 15 mais fortes/);
  assert.equal(resumoDaGuerra({ vagas: 2 }, 3, agora).time, null);
  assert.deepEqual(camposNovos({ maxTime: 15, gpMaximo: 1, caiCom: 1 }, CAMPOS_CONHECIDOS.pvp), ['caiCom', 'gpMaximo']);
  assert.deepEqual(camposNovos({ marcos: [], rotacao: 1, semana: 1, fimDaSemana: 1 }, CAMPOS_CONHECIDOS.torre), ['rotacao']);
});

test('1.1.4: os relógios da conta trazem a semana da Torre e o time da guerra', () => {
  const agora = Date.UTC(2026, 11, 15, 12);
  const mod = { premioDaSemanaTorre: () => ({ diamantes: 3 }), MARCOS_TORRE: { 20: { titulo: 'a' } }, NOMES_TITULO_TORRE: { a: 'A' } };
  const lista = relogiosDaConta({}, { modTorre: mod, torre: { ligada: true, tokens: 0, fimDaSemana: agora + 1000, recordeSemana: { andar: 5, posicao: 9 }, marcos: [] }, guerra: { time: 15 } }, agora);
  const nomes = lista.map((r) => r.nome);
  assert.ok(nomes.includes('Torre: fecha o ranking da semana'));
  assert.ok(nomes.includes('Torre: próximo título'));
  assert.ok(nomes.includes('Guerra: time da guild'));
});
