// Cálculos conferidos com a Wiki do jogo (26/11): ritmo das lives, custos da caça, limite do reabastecer,
// lembretes do dia e bônus de XP que o hub ainda não lia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RITMO_KICK_TEORICO, RITMO_TWITCH_TEORICO, previsaoDeResgate, ritmoBaixo, ritmoEsperado } from '../src/recompensas.js';
import { pontosPorHora, ritmoDaLive } from '../app/pontos.js';
import { bonusDeXp, bonusDoJogo, bonusDoServidor, bonusNaoIdentificado, custosDaSessao } from '../src/conta-extras.js';
import { projecaoDoDia } from '../src/reabastecer.js';
import { emBrasilia, lembretesDoDia, numeroDoDia, proximaMeiaNoite } from '../src/lembretes.js';
import { TIPOS_AVISO, Vigia, condicoesDoHub, normalizarPrefs } from '../src/avisos.js';

const H = 3_600_000;
const MIN = 60_000;

test('Wiki: ritmo esperado das lives (Twitch 120 + 200 de baú, Kick 120)', () => {
  assert.equal(RITMO_TWITCH_TEORICO, 320);
  assert.equal(RITMO_KICK_TEORICO, 120);
  assert.equal(ritmoEsperado('twitch'), 320);
  assert.equal(ritmoEsperado('twitch', { comBau: false }), 120);
  assert.equal(ritmoEsperado('kick'), 120);
  // Medido na noite de 25/11: Kick ~98/h (82%) fica abaixo; Twitch 325/h não.
  assert.deepEqual(ritmoBaixo({ plataforma: 'kick', pontosH: 98, horas: 1 }), { esperado: 120, pct: 98 / 120 });
  assert.equal(ritmoBaixo({ plataforma: 'twitch', pontosH: 325, horas: 1 }), null);
  assert.equal(ritmoBaixo({ plataforma: 'kick', pontosH: 98, horas: 0.5 }), null, 'meia hora ainda não basta');
  assert.equal(ritmoBaixo({ plataforma: 'kick', pontosH: 110, horas: 1 }), null, '92% está dentro');
  assert.ok(ritmoBaixo({ plataforma: 'twitch', pontosH: 200, horas: 1 }), 'Twitch sem baú contando');
  assert.equal(ritmoBaixo({ plataforma: 'twitch', pontosH: 118, horas: 1, comBau: false }), null, 'sem o baú automático, 120 é o esperado');
});

test('Wiki: previsão de resgate da Kick usa 120/h enquanto não há medida', () => {
  const [xp] = previsaoDeResgate({ recompensas: [{ tipo: 'xp', custo: 200 }], saldo: 80, pontosH: null, plataforma: 'kick' });
  assert.equal(xp.estimado, true);
  assert.equal(xp.horas, 1);
  const [t] = previsaoDeResgate({ recompensas: [{ tipo: 'xp', custo: 300 }], saldo: 0, pontosH: null, plataforma: 'twitch', comBau: false });
  assert.equal(t.horas, 2.5);
});

test('Ritmo da live com o tamanho da janela medida', () => {
  const a = Array.from({ length: 13 }, (_, i) => ({ em: i * 5 * MIN, saldo: 100 + i * 10 }));
  assert.deepEqual(ritmoDaLive(a), { pontosH: 120, horas: 1 });
  assert.equal(pontosPorHora(a), 120);
  assert.equal(ritmoDaLive([{ em: 0, saldo: 1 }]), null);
});

const CAT = {
  catalogoBolas: [{ id: 4, nome: 'Ultra Ball', priceGold: 130, compravel: true }, { id: 5, nome: 'Beast Ball', compravel: false }],
  itens: { itensDoJogo: [{ id: 200, name: 'Small Potion', npcPrice: 50 }, { id: 201, name: 'Golden Potion', npcPrice: 2500 }, { id: 205, name: 'Revive', npcPrice: 600 }] },
};

test('Custos da caça e lucro líquido (preço da loja, como o painel Sessão)', () => {
  // A noite de 25/11: 3.911 Ultra Balls e 27.532 Small Potions em 7,43 h, 8,13 mi de ouro.
  const c = custosDaSessao({ metricas: { ouro: 8_128_272, bolas: { 4: 3911, 5: 2 }, pocoes: { 200: 27532 }, revives: { 205: 1 } }, catalogos: CAT, horas: 7.43 });
  assert.equal(c.custo, 3911 * 130 + 27532 * 50 + 600);
  assert.equal(c.lucro, 8_128_272 - c.custo);
  assert.deepEqual(c.semPreco, ['Beast Ball']);
  assert.equal(c.linhas[0].nome, 'Small Potion', 'o maior custo primeiro');
  assert.ok(Math.abs(c.custoH - 254_000) < 2_000);
  assert.ok(Math.abs(c.lucroH - 840_000) < 5_000);
  assert.equal(custosDaSessao({ metricas: {}, catalogos: CAT, horas: 0 }).lucroH, null);
});

test('Reabastecer: o gasto do dia contra o limite', () => {
  const config = { ouroMaxPorDia: 4_000_000, regras: [
    { kind: 'item', id: 200, nome: 'Small Potion', ligado: true }, { kind: 'ball', id: 4, nome: 'Ultra Ball', ligado: true },
    { kind: 'item', id: 201, nome: 'Golden Potion', ligado: false },
  ] };
  const p = projecaoDoDia({ config, metricas: { bolas: { 4: 3911 }, pocoes: { 200: 27532 } }, horas: 7.43, catalogos: CAT, gastoHoje: 0 });
  assert.ok(Math.abs(p.porDia - 6_090_000) < 20_000, `por dia ${p.porDia}`);
  assert.equal(p.passa, true);
  assert.equal(p.itens.length, 2);
  // Com Golden Potion (a mesma cura em HP: 222 mil por hora para um Charizard de 20.772 de vida), cabe.
  const golden = { ...config, regras: [{ kind: 'item', id: 201, nome: 'Golden Potion', ligado: true }, config.regras[1]] };
  const g = projecaoDoDia({ config: golden, metricas: { bolas: { 4: 3911 }, pocoes: { 201: 159 } }, horas: 7.43, catalogos: CAT });
  assert.equal(g.passa, false);
  assert.equal(projecaoDoDia({ config, metricas: { pocoes: { 200: 10 } }, horas: 0.2, catalogos: CAT }), null, 'menos de 30 min de medida');
});

test('Lembretes do dia em horário de Brasília (Prey às 18:00, Passe às 20:00 e última chamada às 23:00)', () => {
  const t = (iso) => Date.parse(iso);
  assert.deepEqual(emBrasilia(t('2026-11-26T21:30:00Z')), { dia: '2026-11-26', hora: 18.5 });
  assert.deepEqual(emBrasilia(t('2026-11-27T02:00:00Z')), { dia: '2026-11-26', hora: 23 });
  assert.equal(proximaMeiaNoite(t('2026-11-26T12:00:00Z')), t('2026-11-27T03:00:00Z'));
  const contas = [{ nick: 'A', nivel: 849, tipoDoDia: 'BUG' }];
  const de = (iso) => Object.fromEntries(lembretesDoDia({ contas, agora: t(iso) }).map((c) => [c.chave.split(':')[0], c]));
  assert.equal(de('2026-11-26T20:59:00Z').prey.ativo, false, '17:59');
  assert.equal(de('2026-11-26T21:00:00Z').prey.ativo, true, '18:00');
  assert.match(de('2026-11-26T21:00:00Z').prey.texto, /Tipo do dia: BUG/);
  assert.equal(de('2026-11-26T22:59:00Z').passe.ativo, false, '19:59');
  assert.equal(de('2026-11-26T23:00:00Z').passe.ativo, true, '20:00');
  assert.equal(de('2026-11-27T03:30:00Z').passe.ativo, false, 'virou o dia');
  assert.equal(de('2026-11-27T01:59:00Z')['passe-ultima'].ativo, false, '22:59: ainda não é a última chamada');
  assert.equal(de('2026-11-27T02:00:00Z')['passe-ultima'].ativo, true, '23:00: última chamada');
  assert.equal(de('2026-11-27T02:00:00Z').passe.ativo, false, 'às 23:00 sai só a última chamada, não as duas');
  assert.equal(de('2026-11-27T02:00:00Z')['passe-ultima'].tipo, 'passe', 'mesmo interruptor do aviso do Passe');
  assert.equal(de('2026-11-27T03:30:00Z')['passe-ultima'].ativo, false, 'virou o dia: some');
  const jaPegou = lembretesDoDia({ contas: [{ nick: 'A', nivel: 849, passeUltimo: 20783 }], agora: t('2026-11-27T02:00:00Z') });
  assert.equal(jaPegou.some((c) => c.tipo === 'passe'), false, 'quem já resgatou não recebe a última chamada');
  const naSequencia = lembretesDoDia({ contas: [{ nick: 'A', nivel: 849, passeDegrau: 12 }], agora: t('2026-11-27T02:00:00Z') }).find((c) => c.chave.startsWith('passe-ultima'));
  assert.match(naSequencia.texto, /volta ao Dia 1/);
  assert.notEqual(de('2026-11-26T23:00:00Z').passe.chave, de('2026-11-27T23:00:00Z').passe.chave, 'um por dia');
  assert.equal(lembretesDoDia({ contas: [], agora: t('2026-11-26T23:00:00Z') }).length, 0, 'sem conta online, sem lembrete');
  assert.equal(lembretesDoDia({ contas: [{ nick: 'B', nivel: 5 }], agora: t('2026-11-26T23:00:00Z') }).some((c) => c.tipo === 'passe'), false, 'Passe só a partir do nível 10');
  // Um aviso por dia, mesmo com o hub verificando a cada 30 s.
  const v = new Vigia();
  const saidas = [0, 30_000, 60_000].flatMap((d) => v.verificar(lembretesDoDia({ contas, agora: t('2026-11-26T23:00:00Z') + d }), t('2026-11-26T23:00:00Z') + d));
  assert.equal(saidas.filter((s) => s.tipo === 'passe').length, 1);
});

test('Avisos novos: live abaixo do ritmo e reabastecer que não cobre o dia', () => {
  for (const t of ['ritmo', 'prey', 'passe']) assert.ok(TIPOS_AVISO.some(([x]) => x === t));
  assert.equal(normalizarPrefs({}).avisos.tipos.prey, true);
  const lives = [{ plataforma: 'kick', canal: 'surskity', escolha: { canal: 'auto' }, pontosH: 98, abaixo: { esperado: 120, pct: 0.82 } }];
  const extras = { A: { projecaoReab: { porDia: 6_090_000, limite: 4_000_000, passa: true, dia: '2026-11-26' } } };
  const c = condicoesDoHub({ lives, extras });
  const ritmo = c.find((x) => x.tipo === 'ritmo');
  assert.equal(ritmo.ativo, true);
  assert.equal(ritmo.esperarMs, 30 * MIN);
  assert.match(ritmo.texto, /98\/h.*120\/h \(82%\)/);
  const reab = c.find((x) => x.chave.startsWith('reab-limite'));
  assert.equal(reab.ativo, true);
  assert.match(reab.texto, /6,1 mi.*4 mi/);
  // Avisa uma vez só, depois de 30 min abaixo.
  const v = new Vigia();
  assert.equal(v.verificar(c, 0).filter((s) => s.tipo === 'ritmo').length, 0);
  assert.equal(v.verificar(c, 31 * MIN).filter((s) => s.tipo === 'ritmo').length, 1);
  assert.equal(v.verificar(c, 40 * MIN).filter((s) => s.tipo === 'ritmo').length, 0);
});

test('Bônus que o jogo manda em bonusXp e o que o hub não identificou', () => {
  const agora = 1_000_000;
  assert.deepEqual(bonusDoJogo(null), []);
  assert.deepEqual(bonusDoJogo(3.2), [], 'número solto não é lido como bônus');
  assert.deepEqual(bonusDoJogo({ sacrificio: { pct: 20, ate: agora + H } }, agora), [{ nome: 'Boost do Sacrifício', mult: 1.2, quem: 'ambos', ate: agora + H }]);
  assert.deepEqual(bonusDoJogo([{ chave: 'raid', mult: 1.16, fim: agora + H }], agora).map((b) => b.nome), ['Raid Gigantamax']);
  assert.deepEqual(bonusDoJogo({ sacrificio: { pct: 20, ate: agora - 1 } }, agora), [], 'vencido não entra');
  assert.deepEqual(bonusDoJogo({ x: { ate: agora + H } }, agora), [], 'sem multiplicador não entra');
  // Na lista de bônus: entra o Sacrifício, e o que o hub já soma por conta própria não entra duas vezes.
  const b = bonusDeXp({ bonusXp: { sacrificio: { pct: 20, ate: agora + H }, twitch: { pct: 15, ate: agora + H } } }, { analyser: null }, agora);
  assert.deepEqual(b.itens.map((i) => i.nome), ['Boost do Sacrifício']);
  assert.equal(b.treinador, 1.2);
  // Medido 20% acima do esperado em 200 abates: vira um item da lista.
  const extra = bonusNaoIdentificado({ medido: { abates: 200, xpTreinador: 200 * 60_804 * 1.32 * 1.2 }, xpBase: 60_804, bonusTreinador: 1.32 });
  assert.equal(extra.mult, 1.2);
  assert.equal(bonusNaoIdentificado({ medido: { abates: 100, xpTreinador: 100 * 2e5 }, xpBase: 60_804, bonusTreinador: 1.32 }), null, 'poucos abates');
  assert.equal(bonusNaoIdentificado({ medido: { abates: 200, xpTreinador: 200 * 60_804 * 1.33 }, xpBase: 60_804, bonusTreinador: 1.32 }), null, 'dentro de 5%');
});

test('XP dos últimos abates é por hunt: trocar de hunt zera a janela', async () => {
  const { Sessao } = await import('../src/sessao.js');
  const s = new Sessao({ nick: 'T', token: 'tok-1234567890abcdef', dispositivo: 'disp-12345678', url: 'ws://127.0.0.1:1' });
  s.conta = { huntSlug: 'silcoon' };
  for (let i = 0; i < 250; i++) s.anotarXpDaHunt({ xpTreinador: 100 });
  assert.deepEqual(s.xpDaHuntAtual(), { abates: 200, xpTreinador: 20_000 }, 'guarda só os últimos 200');
  s.conta = { huntSlug: 'larvitar' };
  assert.equal(s.xpDaHuntAtual(), null, 'a janela era de outra hunt');
  s.anotarXpDaHunt({ xp: 7 });
  assert.deepEqual(s.xpDaHuntAtual(), { abates: 1, xpTreinador: 7 });
});

test('Bônus de XP pelas partes que o servidor manda (formato real de 26/11)', () => {
  const agora = 1795710972337;
  const bonusXp = { tr: 1.70775, pk: 1.70775, partes: [
    { id: 'vip', tr: 1.5, pk: 1.5, ate: 1797429993600 }, { id: 'guild', tr: 1.035, pk: 1.035, rank: 3 }, { id: 'guildBoost', tr: 1.1, pk: 1.1, ate: 1797596089194 },
  ] };
  const s = bonusDoServidor(bonusXp, agora);
  assert.deepEqual(s.itens.map((i) => i.nome), ['VIP', 'Ranking da guild', 'Boost da Guild']);
  assert.equal(s.tr, 1.70775);
  // Na conta: o total é o do servidor; o bônus Twitch ativo entra porque não está nas partes.
  const b = bonusDeXp({ bonusXp, twitch: { pct: 15, bonusAte: { xp: agora + H } }, loja: { vipAte: 1797429993600 } }, { analyser: { VIP_MULT_XP: 1.5, multXpTreinador: () => 99 } }, agora);
  assert.equal(b.doServidor, true);
  assert.ok(Math.abs(b.treinador - 1.70775 * 1.15) < 1e-9, 'não usa o analyser nem conta o VIP duas vezes');
  assert.deepEqual(b.itens.map((i) => i.nome), ['VIP', 'Ranking da guild', 'Boost da Guild', 'Bônus Twitch']);
  // Quando o servidor já lista a live, não soma de novo; XP Boost só do treinador vira item do treinador.
  const c = bonusDeXp({ bonusXp: { tr: 1.725, pk: 1.15, partes: [{ id: 'twitch', tr: 1.15, pk: 1.15, ate: agora + H }, { id: 'xp', tr: 1.5, pk: 1 }, { id: 'sacrificio', tr: 1.2, pk: 1.2, ate: agora - 1 }] }, twitch: { pct: 15, bonusAte: { xp: agora + H } } }, { analyser: null }, agora);
  assert.equal(c.treinador, 1.725);
  assert.equal(c.pokemon, 1.15);
  assert.deepEqual(c.itens.map((i) => [i.nome, i.quem]), [['Bônus Twitch', 'ambos'], ['XP Boost', 'treinador']], 'parte vencida não entra');
  assert.equal(bonusDoServidor({ tr: 2 }), null, 'sem partes: formato antigo');
});

test('Passe: o lembrete só sai para quem ainda não resgatou hoje', () => {
  const agora = Date.parse('2026-11-26T23:30:00Z'); // 20:30 em Brasília
  assert.equal(numeroDoDia(Date.parse('2026-11-26T16:36:12Z')), 20783, 'o mesmo número do passe.ultimo de hoje');
  assert.equal(numeroDoDia(Date.parse('2026-11-27T02:59:00Z')), 20783, '23:59 em Brasília ainda é o dia 26');
  const passe = (ultimo, degrau = 12) => lembretesDoDia({ contas: [{ nick: 'A', nivel: 849, passeUltimo: ultimo, passeDegrau: degrau }], agora }).find((c) => c.tipo === 'passe');
  assert.equal(passe(20783), undefined, 'já resgatou hoje');
  assert.match(passe(20782).texto, /Ainda não resgatou hoje.*Dia 12 da trilha/);
  assert.ok(passe(undefined), 'sem o campo, lembra assim mesmo');
  const duas = lembretesDoDia({ contas: [{ nick: 'A', nivel: 849, passeUltimo: 20783 }, { nick: 'B', nivel: 50, passeUltimo: 20780 }], agora }).find((c) => c.tipo === 'passe');
  assert.doesNotMatch(duas.texto, /\(A/, 'só a conta que falta');
});

test('Reabastecer: escolher a poção e a bola na loja de ouro', async () => {
  const { opcoesDeCompra, precoDe, validarRegras, normalizarConfig, LOJA_WIKI } = await import('../src/reabastecer.js');
  const catalogos = {
    catalogoBolas: [{ id: 1, nome: 'Poke Ball', catchRate: 1, priceGold: 5, compravel: true }, { id: 4, nome: 'Ultra Ball', catchRate: 4, priceGold: 130, compravel: true }, { id: 5, nome: 'Beast Ball', catchRate: 8, compravel: false }],
    itens: {
      itensDoJogo: [
        { id: 200, name: 'Small Potion', category: 'heal', npcPrice: 50 }, { id: 204, name: 'Ultimate Potion', category: 'heal', npcPrice: 1500 },
        { id: 206, name: 'Max Revive', category: 'revive', npcPrice: 2500 }, { id: 207, name: 'Medicine', category: 'heal', npcPrice: 0 },
        { id: 31, name: 'Pele de Cobra', category: 'loot', npcPrice: 90 },
      ],
      itensNossos: [{ id: 70300, name: 'Golden Potion', category: 'item' }],
    },
  };
  const op = opcoesDeCompra({}, catalogos);
  assert.deepEqual(op.bolas.map((b) => b.nome), ['Poke Ball', 'Ultra Ball'], 'Beast Ball é de diamante');
  assert.deepEqual(op.pocoes.map((p) => [p.nome, p.preco]), [['Small Potion', 50], ['Ultimate Potion', 1500], ['Golden Potion', 2500]], 'loot e item sem preço ficam fora; Golden pela Wiki');
  assert.deepEqual(op.revives.map((p) => [p.nome, p.preco]), [['Max Revive', 5000]], 'Max Revive: o maior preço (Wiki 5.000, catálogo 2.500)');
  assert.equal(op.pocoes.at(-1).efeito, 'cura 50% do HP máximo');
  assert.equal(precoDe({ kind: 'item', id: 70300, nome: 'Golden Potion' }, catalogos), 2500);
  assert.equal(LOJA_WIKI['Small Potion'].preco, 50);
  // Da tela só ficam itens da loja, com o nome do catálogo; sem catálogo, ficam os que já existiam.
  const regras = [{ kind: 'item', id: 70300, nome: 'qualquer', ligado: true }, { kind: 'item', id: 31, nome: 'Pele', ligado: true }, { kind: 'ball', id: 5, nome: 'Beast', ligado: true }];
  assert.deepEqual(validarRegras(regras, op).map((r) => r.nome), ['Golden Potion']);
  assert.deepEqual(validarRegras([{ kind: 'item', id: 200, nome: 'Small Potion' }], { bolas: [], pocoes: [], revives: [] }, [{ kind: 'item', id: 200 }]).length, 1);
  assert.equal(normalizarConfig({ regras: [{ kind: 'item', id: 200, nome: 'a' }, { kind: 'item', id: 200, nome: 'b' }] }).regras.length, 1, 'sem duas regras do mesmo item');
});

test('Nota N= das capturas pela fórmula do jogo', async () => {
  const { notaDaCaptura } = await import('../src/conta-extras.js');
  const visto = [];
  const mod = {
    nota: { notaDePokemon: (pk, esp) => { visto.push([pk, esp]); return 4.25; } },
    mistico: { ehLendarioOuMitico: (id) => id === 381 },
  };
  const especies = new Map([[290, { pokeId: 290, baseHp: 31 }], [381, { pokeId: 381 }]]);
  const ivs = { hp: 20, atk: 18, def: 30, spAtk: 12, spDef: 25, speed: 31 };
  assert.equal(notaDaCaptura({ speciesId: 290, ivs, qualidade: 1.3, potencia: 2, shiny: true }, { mod, especies }), 4.25);
  assert.deepEqual(visto[0][0], { ivs, quality: 1.3, potencia: 2, shiny: true });
  assert.equal(visto[0][1].pokeId, 290);
  assert.equal(notaDaCaptura({ speciesId: 381, ivs }, { mod, especies }), 'glitch', 'lendário não tem nota');
  assert.equal(notaDaCaptura({ speciesId: 290, nota: 6.1 }, { mod, especies }), 6.1, 'a do jogo vale primeiro');
  assert.equal(notaDaCaptura({ speciesId: 290, ivs: null }, { mod, especies }), null, 'sem IVs, sem nota');
  assert.equal(notaDaCaptura({ speciesId: 999, ivs }, { mod, especies }), null, 'espécie fora do catálogo');
  assert.equal(notaDaCaptura({ speciesId: 290, ivs }, {}), null, 'sem o módulo do jogo');
});
