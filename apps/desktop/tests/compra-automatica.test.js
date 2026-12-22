// Compra automática por regra: limites, retenção, sorteio, Guardião e o que nunca pode sair.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { CompraAutomatica, LER_A_CADA_MS, normalizarConfig, normalizarRegra, pedidoDaRegra, quantasComprar } from '../src/compra-automatica.js';
import { RegistroDeCompras, pedidoDoAnuncio } from '../src/compras.js';
import { Guardiao } from '../src/guardiao.js';

const T0 = new Date(2026, 11, 22, 12, 0, 0).getTime();
const regraItem = (x = {}) => ({ tipo: 'item', itemId: 23, nome: 'Cocoon Stone', nick: 'Treinador', teto: 100, qtd: 10, ligada: true, ...x });
const anuncio = (x = {}) => ({ id: 1, preco: 90, moeda: 'gold', qtd: 5, vendedor: 'Outro', estado: 'aberto', compravelEm: 0, ...x });

function montar({ regras = [regraItem()], ativo = true, ouro = 1_000_000, dia = 1_000_000, reserva = 0, ...resto } = {}) {
  const m = { t: T0, enviados: [], conta: { ouro }, ...resto };
  m.registro = new RegistroDeCompras([], { agora: () => m.t });
  m.ca = new CompraAutomatica({ config: { ativo, ouroMaxPorDia: dia, reservaOuro: reserva, regras } }, { agora: () => m.t });
  m.disparar = () => m.ca.disparar({
    contaDe: () => m.conta,
    enviar: ({ nick, anuncio: a, qtd, regra }) => {
      const p = pedidoDoAnuncio(a, { saldo: m.conta.ouro ?? 0, qtd, agora: m.t - (m.desvio ?? 0) });
      if (!p.ok) return { ok: false, motivo: p.motivo, tentar: p.retencaoMs > 0 };
      m.enviados.push(p.msg);
      return { ok: true, n: m.registro.anotar({ nick, tipo: 'anuncio', descricao: 'x', valor: p.total, qtd: p.msg.qtd, anuncioId: a.id, regra: regra.id }).n };
    },
  });
  m.item = (linhas, ctx) => m.ca.receberItem({ itemId: 23, linhas }, { minhasContas: ['Treinador', 'Segunda'], ...ctx });
  return m;
}

test('Compra automática: vem desligada, e desligada não lê nem compra nada', () => {
  assert.equal(normalizarConfig().ativo, false);
  assert.equal(normalizarConfig({ ativo: 'sim' }).ativo, false, 'só true liga');
  const m = montar({ ativo: false });
  assert.equal(m.ca.proximaLeitura(), null);
  m.item([anuncio()]);
  m.disparar();
  assert.equal(m.enviados.length, 0);
});

test('Compra automática: regra incompleta não entra (sem preço, quantidade, conta ou filtro de pokémon)', () => {
  for (const r of [regraItem({ teto: 0 }), regraItem({ qtd: 0 }), regraItem({ nick: '' }), regraItem({ itemId: 0 }), { tipo: 'pokemon', nick: 'a', teto: 10, qtd: 1 }, { tipo: 'pokemon', nick: 'a', teto: 10, qtd: 1, semOutland: true }]) assert.equal(normalizarRegra(r), null, JSON.stringify(r));
  assert.equal(normalizarConfig({ regras: Array.from({ length: 40 }, () => regraItem()) }).regras.length, 15);
});

test('Compra automática: compra só até o preço máximo, só em ouro e nunca de conta sua', () => {
  const m = montar();
  m.item([anuncio({ id: 1, preco: 101 }), anuncio({ id: 2, moeda: 'orb', preco: 1 }), anuncio({ id: 3, vendedor: 'segunda' }), anuncio({ id: 4, vendedor: 'Treinador' }), anuncio({ id: 5, estado: 'vendido' }), anuncio({ id: 6, preco: 'abc' }), null, anuncio({ id: 7, preco: 100 })]);
  m.disparar();
  assert.deepEqual(m.enviados, [{ t: 'market.comprar', id: 7, qtd: 5, preco: 100, moeda: 'gold', sorteioUi: 1 }]);
});

test('Compra automática: espera a retenção pelo relógio do jogo e faz um pedido só', () => {
  const m = montar();
  m.desvio = 10_000; // PC 10 s adiantado
  const libera = T0 - 10_000 + 60_000; // na hora do jogo: daqui a 60 s
  m.item([anuncio({ compravelEm: libera })], { desvio: 10_000 });
  m.t = T0 + 59_900; m.disparar();
  assert.equal(m.enviados.length, 0, 'nunca antes da liberação');
  m.t = T0 + 60_200; m.disparar();
  assert.equal(m.enviados.length, 1);
  m.t += 1000; m.item([anuncio({ compravelEm: libera })], { desvio: 10_000 }); m.disparar();
  assert.equal(m.enviados.length, 1, 'não insiste enquanto o jogo não responde');
});

test('Compra automática: preço mudado na retenção é avaliado de novo', () => {
  const m = montar();
  m.item([anuncio({ compravelEm: T0 + 60_000 })]);
  m.item([anuncio({ compravelEm: T0 + 60_000, preco: 500 })]);
  m.t = T0 + 61_000; m.disparar();
  assert.equal(m.enviados.length, 0);
});

test('Compra automática: a quantidade da regra nunca é passada, nem com vários anúncios juntos', () => {
  const m = montar();
  m.item([1, 2, 3, 4].map((id) => anuncio({ id, qtd: 4 })));
  m.disparar();
  assert.deepEqual(m.enviados.map((x) => x.qtd), [4, 4, 2]);
  assert.equal(m.ca.proximaLeitura(), null, 'tudo em andamento: não procura mais');
});

test('Compra automática: reserva e limite do dia valem com pedidos ainda sem resposta', () => {
  assert.equal(quantasComprar({ preco: 10, disponivel: 9, falta: 9, ouro: 105, reservaOuro: 100, restanteDia: 999 }).ok, false);
  const m = montar({ ouro: 1000, reserva: 500, dia: 10_000, regras: [regraItem({ qtd: 100 })] });
  m.item([1, 2, 3].map((id) => anuncio({ id, preco: 100, qtd: 3 })));
  m.disparar();
  assert.equal(m.enviados.reduce((s, x) => s + x.qtd * x.preco, 0), 500, 'o saldo ainda não desceu, mas a reserva já conta');
  const d = montar({ dia: 250, regras: [regraItem({ qtd: 100 })] });
  d.item([1, 2].map((id) => anuncio({ id, preco: 100, qtd: 2 })));
  d.disparar();
  assert.equal(d.enviados.reduce((s, x) => s + x.qtd * x.preco, 0), 200);
  assert.match(d.ca.resumo()[0].motivo, /limite de ouro do dia/);
  d.t += 86_400_000;
  assert.equal(d.ca.gastoHoje('Treinador'), 0, 'dia novo');
});

test('Compra automática: só compra confirmada conta; sorteio perdido devolve; sem resposta segura o limite', () => {
  const m = montar({ regras: [regraItem({ qtd: 100 })] });
  m.item([1, 2, 3].map((id) => anuncio({ id, qtd: 1 })));
  m.disparar();
  const fechar = (e) => m.ca.aoFechar(m.registro.aoEvento('Treinador', e));
  fechar({ k: 'marketComprado', id: 1 });
  fechar({ k: 'mktSorteio', id: 2, fase: 'fim', ok: false, perdeu: true });
  assert.equal(m.ca.comprados.r1, 1);
  assert.equal(m.ca.gastoHoje('Treinador'), 180);
  m.t += 70_000;
  for (const r of m.registro.vencer()) m.ca.aoFechar(r);
  assert.equal(m.ca.gastoHoje('Treinador'), 180, 'na dúvida, continua contado');
  assert.equal(m.ca.falta(m.ca.regra('r1')), 98);
  fechar({ k: 'marketComprado', id: 3 }); // resposta atrasada
  assert.equal(m.ca.comprados.r1, 2);
});

test('Compra automática: contadores e gasto sobrevivem a fechar o hub, e regra apagada não herda contador', () => {
  const m = montar();
  m.item([anuncio()]); m.disparar();
  m.ca.aoFechar(m.registro.aoEvento('Treinador', { k: 'marketComprado', id: 1 }));
  const b = new CompraAutomatica(JSON.parse(JSON.stringify(m.ca.paraSalvar())), { agora: () => m.t });
  assert.equal(b.comprados.r1, 5);
  assert.equal(b.gastoHoje('Treinador'), 450);
  b.salvarConfig({ ...b.config, regras: [] });
  b.salvarConfig({ ...b.config, regras: [regraItem()] });
  assert.equal(b.config.regras[0].id, 'r2');
  assert.equal(b.comprados.r2, 0);
  assert.equal(b.gastoHoje('Treinador'), 450, 'apagar a regra não devolve o limite do dia');
});

test('Compra automática: desligar, pausar ou baixar o preço cancela o que estava agendado', () => {
  for (const mudar of [(c) => ({ ...c, ativo: false }), (c) => ({ ...c, regras: [{ ...c.regras[0], ligada: false }] }), (c) => ({ ...c, regras: [{ ...c.regras[0], teto: 50 }] }), (c) => ({ ...c, regras: [] })]) {
    const m = montar();
    m.item([anuncio({ compravelEm: T0 + 5000 })]);
    m.ca.salvarConfig(mudar(m.ca.config));
    m.t = T0 + 6000; m.disparar();
    assert.equal(m.enviados.length, 0);
  }
});

test('Compra automática: PC que dormiu não compra anúncio velho', () => {
  const m = montar();
  m.item([anuncio({ compravelEm: T0 + 5000 })]);
  m.t = T0 + 3_600_000; m.disparar();
  assert.equal(m.enviados.length, 0);
});

test('Compra automática: conta fora do ar ou com código de duas etapas não manda nada e diz por quê', () => {
  const m = montar();
  m.conta = { motivo: 'a conta não está online' };
  m.item([anuncio()]); m.disparar();
  assert.equal(m.enviados.length, 0);
  assert.equal(m.ca.resumo()[0].motivo, 'a conta não está online');
});

test('Compra automática: lê o resumo a cada 30 s e só abre o item com preço dentro da regra', () => {
  const m = montar({ regras: [regraItem(), regraItem({ itemId: 24, nome: 'Outra' })] });
  const l = m.ca.proximaLeitura();
  assert.deepEqual(l.msg, { t: 'market.itens' });
  m.ca.leituraEnviada(l, 'Treinador');
  assert.equal(m.ca.proximaLeitura(), null, 'espera a resposta');
  m.ca.receberResumo({ 23: { minGold: 80 }, 24: { minGold: 500 }, 25: { minGold: 1 } });
  const i = m.ca.proximaLeitura();
  assert.deepEqual(i.msg, { t: 'market.item', itemId: 23, moeda: 'gold' });
  m.ca.leituraEnviada(i, 'Treinador');
  m.item([]);
  assert.equal(m.ca.proximaLeitura(), null);
  m.t += LER_A_CADA_MS;
  assert.equal(m.ca.proximaLeitura().tipo, 'itens');
});

test('Compra automática: pokémon precisa caber em todos os filtros, mesmo se o jogo ignorar um', () => {
  const m = montar({ regras: [{ tipo: 'pokemon', shiny: true, p5: false, notaMin: 6, semOutland: true, nick: 'Treinador', teto: 1000, qtd: 5, ligada: true }] });
  const l = m.ca.proximaLeitura();
  assert.equal(l.tipo, 'vitrine');
  assert.equal(l.msg.precoMax, '1000');
  assert.equal(l.msg.moeda, 'gold');
  assert.equal(new Guardiao().avaliar('Treinador', l.msg).ok, true, 'é a consulta da tela oficial');
  m.ca.leituraEnviada(l, 'Treinador');
  const pk = (id, ficha) => anuncio({ id, tipo: 'pokemon', qtd: 1, preco: 900, ficha: { speciesId: 133, nome: 'Eevee', shiny: true, nota: 7, ...ficha } });
  m.ca.receberVitrine({ linhas: [pk(1), pk(2, { shiny: false }), pk(3, { nota: 5 }), pk(4, { nota: null }), pk(5, { speciesId: 2005 }), anuncio({ id: 6, tipo: 'item' })] }, { notaDe: (f) => f.nota });
  m.disparar();
  assert.deepEqual(m.enviados.map((x) => x.id), [1]);
});

test('Guardião: regra só passa o pedido exato, uma vez, em ouro e com a compra automática ligada', () => {
  let agora = 0;
  const g = new Guardiao({ agora: () => agora });
  const msg = { t: 'market.comprar', id: 7, qtd: 1, preco: 50, moeda: 'gold', sorteioUi: 1 };
  assert.equal(g.autorizarRegra('a', msg), false, 'desligada por padrão');
  assert.equal(g.avaliar('a', msg).ok, false);
  g.compraAutomatica = true;
  assert.equal(g.autorizarRegra('a', { ...msg, moeda: 'orb' }), false, 'Gemas nunca por regra');
  assert.equal(g.autorizarRegra('a', { t: 'market.comprarLote' }), false);
  assert.equal(g.autorizarRegra('a', msg), true);
  assert.equal(g.avaliar('a', { ...msg, preco: 51 }).ok, false, 'outro preço');
  assert.equal(g.avaliar('b', msg).ok, false, 'outra conta');
  assert.equal(g.avaliar('a', msg).ok, true);
  assert.equal(g.avaliar('a', msg).ok, false, 'vale uma vez');
  g.autorizarRegra('a', msg);
  agora += 6000;
  assert.equal(g.avaliar('a', msg).ok, false, 'venceu');
  g.autorizarRegra('a', msg);
  g.pararTudo();
  assert.equal(g.avaliar('a', msg).ok, false, 'Parar tudo vence');
});

test('Guardião: a leitura dos anúncios de um item tem o formato da tela', () => {
  const g = new Guardiao();
  assert.equal(g.avaliar('a', { t: 'market.item', itemId: 23, moeda: 'gold' }).ok, true);
  for (const m of [{ itemId: 0, moeda: 'gold' }, { itemId: 23 }, { itemId: 23, moeda: 'gold', x: 1 }, { itemId: 23, moeda: 'diamante' }]) assert.equal(g.avaliar('a', { t: 'market.item', ...m }).ok, false);
  assert.equal(pedidoDaRegra(normalizarRegra({ tipo: 'pokemon', p5: true, nick: 'a', teto: 5, qtd: 1 })).soP5, true);
});

// ---------- regressões da revisão independente ----------
const um = (x = {}) => montar({ regras: [regraItem({ teto: 1000, qtd: 1 })], dia: 1000, ...x });

test('Compra automática: aviso de recusa sem o anúncio não libera a compra que está no sorteio', () => {
  const m = um();
  m.item([anuncio({ id: 1, preco: 1000, qtd: 1 })]); m.disparar();
  m.registro.aoEvento('Treinador', { k: 'mktSorteio', id: 1, fase: 'entrou' });
  assert.equal(m.registro.aoAviso('Treinador', 'market.qualquer'), null, 'o sorteio avisa o próprio fim');
  m.item([anuncio({ id: 2, preco: 1000, qtd: 1 })]); m.disparar();
  assert.deepEqual(m.enviados.map((x) => x.id), [1]);
});

test('Compra automática: recusa sem o anúncio segura a quantidade até passar o sorteio, e a confirmação do jogo vale mais', () => {
  const m = um();
  m.item([anuncio({ id: 1, preco: 1000, qtd: 1 })]); m.disparar();
  assert.equal(m.ca.aoFechar(m.registro.aoAviso('Treinador', 'market.qualquer')), true);
  m.item([anuncio({ id: 2, preco: 1000, qtd: 1 })]); m.disparar();
  assert.equal(m.enviados.length, 1, 'ainda não libera');
  m.ca.aoFechar(m.registro.aoEvento('Treinador', { k: 'marketComprado', id: 1 }));
  assert.equal(m.ca.comprados.r1, 1);
  assert.equal(m.ca.gastoHoje('Treinador'), 1000);
  const b = um();
  b.item([anuncio({ id: 1, preco: 1000, qtd: 1 })]); b.disparar();
  b.ca.aoFechar(b.registro.aoAviso('Treinador', 'market.qualquer'));
  b.t += 201_000;
  b.item([anuncio({ id: 1, preco: 1000, qtd: 1 }), anuncio({ id: 2, preco: 1000, qtd: 1 })]); b.disparar();
  assert.deepEqual(b.enviados.map((x) => x.id), [1, 2], 'recusa de verdade: segue com outro anúncio');
});

test('Compra automática: o gasto do dia e os pedidos em dúvida sobrevivem a centenas de pedidos', () => {
  const m = montar({ regras: [regraItem({ teto: 900_000, qtd: 1_000_000 })], ouro: 1e12, dia: 1_000_000 });
  m.item([anuncio({ id: 1, preco: 900_000, qtd: 1 })]); m.disparar();
  m.ca.aoFechar(m.registro.aoEvento('Treinador', { k: 'marketComprado', id: 1 }));
  m.item([anuncio({ id: 2, preco: 1, qtd: 1 })]); m.disparar();
  m.t += 61_000; for (const r of m.registro.vencer()) m.ca.aoFechar(r);
  for (let i = 0; i < 700; i++) {
    m.t += 5000;
    m.item([anuncio({ id: 100 + i, preco: 10, qtd: 1 })]); m.disparar();
    m.ca.aoFechar(m.registro.aoEvento('Treinador', i % 2 ? { k: 'marketComprado', id: 100 + i } : { k: 'mktSorteio', id: 100 + i, fase: 'fim', ok: false, perdeu: true }));
  }
  const b = new CompraAutomatica(JSON.parse(JSON.stringify(m.ca.paraSalvar())), { agora: () => m.t });
  assert.ok(b.ordens.length <= 300);
  assert.equal(b.gastoHoje('Treinador'), 900_000 + 1 + 3500);
  assert.equal(b.emVoo('r1'), 1, 'o pedido em dúvida não some');
  m.t += 86_400_000;
  assert.equal(b.gastoHoje('Treinador'), 0);
});

test('Compra automática: anúncio perdido ou recusado não é pedido de novo pelo mesmo preço, nem ao reabrir', () => {
  const m = um();
  m.item([anuncio({ preco: 900, qtd: 1 })]); m.disparar();
  m.ca.aoFechar(m.registro.aoEvento('Treinador', { k: 'mktSorteio', id: 1, fase: 'fim', ok: false, perdeu: true }));
  m.ca = new CompraAutomatica(JSON.parse(JSON.stringify(m.ca.paraSalvar())), { agora: () => m.t });
  for (let i = 0; i < 20; i++) { m.t += 30_000; m.item([anuncio({ preco: 900, qtd: 1 })]); m.disparar(); }
  assert.equal(m.enviados.length, 1);
  m.item([anuncio({ preco: 800, qtd: 1 })]); m.disparar();
  assert.equal(m.enviados.length, 2, 'preço novo é outro negócio');
});

test('Compra automática: a reserva espera o saldo novo depois da confirmação', () => {
  const m = montar({ regras: [regraItem({ teto: 200_000, qtd: 5 })], reserva: 1_000_000, dia: 1e9 });
  m.conta = { ouro: 1_200_000, saldoEm: T0 };
  m.item([anuncio({ id: 1, preco: 200_000, qtd: 1 })]); m.disparar();
  m.t += 500; m.ca.aoFechar(m.registro.aoEvento('Treinador', { k: 'marketComprado', id: 1 }));
  m.item([anuncio({ id: 2, preco: 200_000, qtd: 1 })]); m.disparar();
  assert.equal(m.enviados.length, 1, 'o saldo ainda é o de antes');
  m.t += 5000; m.conta = { ouro: 1_300_000, saldoEm: m.t };
  m.item([anuncio({ id: 3, preco: 200_000, qtd: 1 })]); m.disparar();
  assert.equal(m.enviados.length, 2, 'com o saldo novo, a compra antiga não é descontada duas vezes');
});

test('Compra automática: anúncio sem vendedor, ou de conta que entrou no hub durante a retenção, não é comprado', () => {
  const m = montar();
  m.item([anuncio({ vendedor: undefined })]); m.disparar();
  assert.equal(m.enviados.length, 0);
  assert.match(m.ca.resumo()[0].motivo, /quem vende/);
  m.item([anuncio({ id: 2, vendedor: 'Nova', compravelEm: T0 + 5000 })]);
  m.t = T0 + 6000;
  m.ca.disparar({ contaDe: () => m.conta, enviar: () => assert.fail('não pode comprar'), minhasContas: ['Treinador', 'nova'] });
});

test('Compra automática: com a primeira conta fora do ar, a segunda regra do mesmo item compra', () => {
  const m = montar({ regras: [regraItem({ nick: 'Fora' }), regraItem()] });
  const contaDe = (nick) => (nick === 'Fora' ? { motivo: 'fora do ar' } : m.conta);
  const pedidos = [];
  m.item([anuncio()]);
  m.ca.disparar({ contaDe, enviar: (p) => { pedidos.push(p.nick); return { ok: true, n: 1 }; } });
  assert.deepEqual(pedidos, ['Treinador']);
  assert.equal(m.ca.resumo()[0].motivo, 'fora do ar');
});

test('Compra automática: pedido sem resposta que completa a regra pede conferência, e Recomeçar solta a quantidade', () => {
  const m = um();
  m.item([anuncio({ preco: 400, qtd: 1 })]); m.disparar();
  m.t += 61_000; for (const r of m.registro.vencer()) m.ca.aoFechar(r);
  assert.equal(m.ca.resumo()[0].estado, 'conferir');
  m.ca.zerarContador('r1');
  assert.equal(m.ca.falta(m.ca.regra('r1')), 1);
  assert.equal(m.ca.gastoHoje('Treinador'), 400, 'o ouro do dia continua contado');
});

test('Compra automática: leitura sem resposta não prende a vitrine do monitor', () => {
  const m = montar({ regras: [{ tipo: 'pokemon', shiny: true, nick: 'Treinador', teto: 10, qtd: 1, ligada: true }] });
  m.ca.leituraEnviada(m.ca.proximaLeitura(), 'Treinador');
  m.ca.salvarConfig({ ...m.ca.config, ativo: false });
  assert.equal(m.ca.espera('vitrine', 'Treinador'), true, 'a resposta lenta ainda é da regra');
  m.t += 31_000;
  assert.equal(m.ca.espera('vitrine', 'Treinador'), false);
});

test('Compra automática: recusa que não era dele, e o anúncio entra no sorteio depois', () => {
  const m = um();
  m.item([anuncio({ id: 1, preco: 1000, qtd: 1 })]); m.disparar();
  m.ca.aoFechar(m.registro.aoAviso('Treinador', 'market.qualquer'));
  m.t += 1000;
  m.ca.aoFechar(m.registro.aoEvento('Treinador', { k: 'mktSorteio', id: 1, fase: 'entrou' }));
  assert.equal(m.registro.lista[0].estado, 'sorteio');
  m.t += 170_000; for (const r of m.registro.vencer()) m.ca.aoFechar(r);
  m.item([anuncio({ id: 2, preco: 1000, qtd: 1 })]); m.disparar();
  assert.equal(m.enviados.length, 1);
  m.ca.aoFechar(m.registro.aoEvento('Treinador', { k: 'marketComprado', id: 1 }));
  assert.equal(m.ca.comprados.r1, 1);
});

test('Compra automática: pokémon que a primeira regra não pode comprar serve para a segunda', () => {
  const pk = (nick) => ({ tipo: 'pokemon', shiny: true, nick, teto: 1000, qtd: 1, ligada: true });
  const m = montar({ regras: [pk('Fora'), pk('Treinador')] });
  m.ca.leituraEnviada(m.ca.proximaLeitura(), 'Treinador');
  m.ca.receberVitrine({ linhas: [anuncio({ tipo: 'pokemon', qtd: 1, ficha: { speciesId: 1, shiny: true } })] });
  const pedidos = [];
  m.ca.disparar({ contaDe: (n) => (n === 'Fora' ? { motivo: 'fora do ar' } : m.conta), enviar: (p) => { pedidos.push(p.nick); return { ok: true, n: 1 }; } });
  assert.deepEqual(pedidos, ['Treinador']);
});

test('Compra automática: pedido em dúvida segura a reserva até passar o tempo do sorteio', () => {
  const m = montar({ regras: [regraItem({ teto: 200_000, qtd: 5 })], reserva: 1_000_000, dia: 1e9 });
  m.conta = { ouro: 1_200_000, saldoEm: T0 };
  m.item([anuncio({ id: 1, preco: 200_000, qtd: 1 })]); m.disparar();
  m.t += 61_000; for (const r of m.registro.vencer()) m.ca.aoFechar(r);
  m.conta.saldoEm = m.t;
  m.item([anuncio({ id: 2, preco: 200_000, qtd: 1 })]); m.disparar();
  assert.equal(m.enviados.length, 1);
});

test('Compra automática: arquivo estragado não derruba o hub nem afrouxa os limites', () => {
  for (const salvo of [null, 'x', { config: null }, { config: { regras: [null, 3, 'a'] } }, { config: { regras: {} }, ordens: {}, gastos: 'x', recusados: 5, comprados: null }]) assert.equal(new CompraAutomatica(salvo).config.ativo, false);
  const c = new CompraAutomatica({ config: { ativo: true, ouroMaxPorDia: 100, reservaOuro: 0, regras: [{ ...regraItem(), id: 'r1' }] }, ordens: [{ n: 1, regra: 'r1', nick: 'Treinador', em: T0, valor: -5000, qtd: 'x', estado: '?' }, { n: 2, regra: 'r1', nick: 'Treinador', em: T0, estado: 'ok' }] }, { agora: () => T0 });
  assert.equal(c.gastoHoje('Treinador'), 0);
  assert.equal(c.emVoo('r1'), 1);
  assert.equal(quantasComprar({ preco: 1, disponivel: 1, falta: 1, ouro: 10, reservaOuro: 0, restanteDia: NaN }).ok, false);
});

test('Tela: número digitado com ponto de milhar vale o que a pessoa escreveu, e o resto é recusado', () => {
  const window = {};
  vm.runInNewContext(readFileSync(new URL('../app/janela/numeros.js', import.meta.url), 'utf8'), { window });
  const ler = window.lerInteiroDigitado;
  for (const [t, n] of [['1000000', 1e6], ['1.000.000', 1e6], ['500.000', 5e5], ['1,000,000', 1e6], [' 7 ', 7], ['0', 0]]) assert.equal(ler(t), n, t);
  for (const t of ['', '1.5', '1000.000', '1.000000', '-5', '1e6', 'abc', '1.000,000', null, '9'.repeat(20)]) assert.equal(ler(t), null, String(t));
});
