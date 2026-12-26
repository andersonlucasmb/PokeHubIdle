import { listaDeEspecies, simular } from '../src/simulador.js';
import { nomeDaRegra, normalizarConfig as normalizarCompraAuto } from '../src/compra-automatica.js';
import { readFileSync } from 'node:fs';
import { ordenarVitrine } from '../src/mercado-potencial.js';
import { LivroCaixa } from '../src/livro-caixa.js';
import { Galeria } from '../src/galeria.js';
import { avaliarPokemon } from '../src/avaliacao.js';
import { sugestaoDeAnuncio, tendenciaDaEspecie, valorDosExtras } from '../src/precificador.js';
// Dados de demonstração, só para revisar o visual (HUB_DEMO=1). Nunca usados com conta de verdade.
const inicio = Date.now() - 47 * 60_000;
let abates = 0;

const especies = ['Pidgey', 'Rattata', 'Caterpie', 'Weedle', 'Spearow', 'Oddish'];

const removidasDemo = new Set();
const INICIO_DEMO = Date.now();
export function removerDemo(nick, principal) {
  if (nick === principal) return { ok: false, motivo: 'Esta é a conta principal. Torne outra conta a principal antes de remover esta.' };
  removidasDemo.add(nick);
  return { ok: true };
}
export function estadoDemo() {
  const agora = Date.now();
  if (process.env.HUB_DEMO_VAZIO === '1') return { minutos: 0, parado: false, versaoProtocolo: '1.488.1', contas: [], guardiao: [], lives: [] };
  const base = estadoDemoUma(agora);
  // HUB_DEMO_CONTAS=N: mais contas (secundárias) para conferir a tela com várias.
  const extras = ['Reserva1', 'Reserva2', 'Reserva3'].slice(0, Math.max(0, Number(process.env.HUB_DEMO_CONTAS ?? 1) - 1))
    .map((nick, i) => ({ ...base.contas[0], nick, status: i === 1 ? 'reconectando' : 'online', rotulo: i === 1 ? 'reconectando' : 'online', lives: {}, vip: { ativo: false, ate: null, permanente: false, passe: null }, termosPendentes: i === 0, avisoGuerra: null, ritmo: { xpTreinadorH: 410000, xpPokemonH: 420000, ouroH: 51000, abatesH: 610 } }));
  // HUB_DEMO_4LIVES=1: as quatro telinhas cheias (o caso que mais ocupa a coluna das lives).
  if (process.env.HUB_DEMO_4LIVES === '1') {
    const [a, , k] = base.lives;
    base.lives = [a, { ...a, canal: 'guaxilol1' }, { ...k, resgate: a.resgate }, { ...k, canal: 'axt', resgate: a.resgate }];
  }
  return { ...base, contas: [...base.contas, ...extras].filter((c) => !removidasDemo.has(c.nick)) };
}

function estadoDemoUma(agora) {
  return {
    minutos: 47,
    parado: false,
    versaoProtocolo: '1.488.1',
    contas: [{
      nick: 'Treinador', status: 'online', rotulo: 'online', motivo: '',
      mapa: 'viridian-forest', ouro: 182340, gemas: 0, pokemonsNaConta: 37,
      nivel: 1234, nivelPct: 0.62, ativo: { nome: 'Nincada', nivel: 150, pct: 0.31, looktypes: [], shiny: false, inicial: false },
      msOnline: 2.4 * 3_600_000,
      equipe: [['Nincada', 150, 0], ['Spearow', 88, 0], ['Oddish', 92, 1], ['Caterpie', 1_265, 0], ['Rattata', 61, 0]].map(([nome, nivel, shiny], k) => ({ nome, nivel, looktypes: [], shiny: !!shiny, desmaiado: k === 1, ativo: k === 0 })),
      teto: { depot: 4810, colecao: 1220, maxDepot: 5000, maxColecao: 5000, nivelDepot: 'perto', nivelColecao: null },
      captcha: process.env.HUB_DEMO_CAPTCHA ? { desde: agora - 60_000 } : null,
      diamantes: 41, moedasInicio: { ouro: 182340 - 74_500, gemas: 0, diamantes: 41 },
      lives: {
        twitch: { vinculado: true, conta: 'treinador_tw', aoVivo: [], bonusAte: { xp: agora + 38 * 60_000, captura: 0, shiny: 0 }, pct: 15 },
        kick: { vinculado: true, conta: 'treinador_kk', aoVivo: [], bonusAte: { xp: 0, captura: agora + 12 * 60_000, shiny: 0 }, pct: 15 },
      },
      vipAte: null,
      vip: { ativo: true, ate: agora + 12 * 86_400_000, permanente: false, passe: null },
      extras: {
        estoque: { pocoes: { qtd: 3120, gastoH: 2540, horasRestantes: 1.23 }, bolas: { qtd: 1588, gastoH: 650, horasRestantes: 2.44 }, revives: { qtd: 12, gastoH: null, horasRestantes: null }, bolaPrincipal: { id: 4, nome: 'Ultra Ball', qtd: 1588 }, pocaoPrincipal: { id: 200, nome: 'Small Potion' }, temEstoque: true, autoPocao: true, autoBola: false },
        online: { sessaoMs: 2.4 * 3_600_000, hojeMs: 5.1 * 3_600_000, semanaMs: 31 * 3_600_000, totalMs: 64 * 3_600_000 },
        custos: { custoH: 211_500, lucroH: 884_920, custo: 507_600, lucro: 2_123_808 },
        cartao: {
          drops: [{ id: 70000, nome: 'Boss Token', n: 15 }, { id: 70011, nome: 'Chave', n: 2 }, { id: 70012, nome: 'Shiny', n: 0 }, { id: 70013, nome: 'Bicicleta', n: 0 }, { id: 70018, nome: 'Osso', n: 1 }],
          mochila: [{ id: 4, nome: 'Ultra Ball', qtd: 1588, tipo: 'ball', baixo: false }, { id: 3, nome: 'Great Ball', qtd: 35, tipo: 'ball', baixo: true }, { id: 200, nome: 'Small Potion', qtd: 3120, tipo: 'item', baixo: true }],
          treinador: { bonusPct: 125, selos: [{ nome: 'VIP', pct: 50 }, { nome: 'Evento', pct: 50 }], xp: 3_442_013, xpH: 1_430_000, ouro: 2_631_408, ouroH: 1_096_420, abates: 1_294, abatesH: 539 },
          tempoMs: 2.4 * 3_600_000, lucro: 2_123_808, lucroH: 884_920,
        },
        bonusXp: { treinador: 107.9, pokemon: 107.9, itens: [{ nome: 'VIP', pct: 50, quem: 'ambos' }, { nome: 'Ranking da guild', pct: 5, quem: 'ambos' }, { nome: 'Boost da Guild', pct: 10, quem: 'ambos' }, { nome: 'Evento', pct: 20, quem: 'ambos' }] },
        ritmoConta: { treinador: 0.73, pokemon: 1.65, nomePokemon: 'Nincada', nivelPokemon: 181, proximaHunt: { nome: 'Mothim', nivel: 1250, horas: 532 } },
        huntMelhor: process.env.HUB_DEMO_HUNT_MELHOR ? { slug: 'ilex', nome: 'Ilex Forest', nivel: 1240, ganho: 14, atual: 'Viridian Forest' } : null,
        semAbatesMin: 0,
        relogios: [
          { grupo: 'Chocadeira', nome: 'Mystery Egg P3', ate: Date.now() - 1000, pronto: true, detalhe: 'slot 1' },
          { grupo: 'Torre', nome: 'Torre: entrada disponível', ate: null, pronto: true, detalhe: '12 Boss Tokens · recorde da semana: andar 34' },
          { grupo: 'Guild', nome: 'Boost da Guild', ate: Date.now() + 47 * 60_000, pronto: false },
          { grupo: 'Dia sazonal', nome: 'Tipo do dia: ELECTRIC', ate: Date.now() + 3.2 * 3_600_000, pronto: false },
        ],
      },
      metricas: { capturas: 41, shiniesVistos: 1, shinies: 1, desmaios: 2, abates: 768 + abates },
      ritmo: { xpTreinadorH: 1284600, xpPokemonH: 1311200, ouroH: 96420, abatesH: 981 },
      conexoes: 1, quedas: 0, camposDoEstado: [],
    }],
    guardiao: [],
    oficiais: {
      twitch: [{ canal: 'rodil', nome: 'Rodil' }, { canal: 'techzz', nome: 'Techzz' }, { canal: 'guaxilol1', nome: 'Guaxilol1' }],
      kick: [{ canal: 'yetz', nome: 'yetz' }, { canal: 'axt', nome: 'AxT' }, { canal: 'biscoitao', nome: 'Biscoitao' }],
    },
    lives: [
      { plataforma: 'twitch', canal: 'rodil', resgate: [{ tipo: 'xp', custo: 3000, pronto: true, horas: 0, ativoAte: null, pacotes: [{ vezes: 3, custo: 9000, pronto: true }, { vezes: 5, custo: 15000, pronto: false }, { vezes: 10, custo: 30000, pronto: false }], maiorPronto: { vezes: 3, custo: 9000, pronto: true } }, { tipo: 'captura', custo: 5000, pronto: true, horas: 0, ativoAte: Date.now() + 1_500_000 }, { tipo: 'shiny', custo: 20000, pronto: false, horas: 22.4, estimado: false }], minutosDoBonus: 60, pctDoBonus: 15, escolha: { canal: 'auto', qualidade: '160p' }, saldo: 12843, saldoExato: true, pontosH: 318, esperadoH: 320, comBau: true, abaixo: null, farmado: 1240, farmadoSessao: 180, baus: 14, bausSessao: 2, logado: true, problema: null, lido: true, assistindo: false, proximosPontosEm: Date.now() + 161_000, proximoBauEm: Date.now() + 552_000, proximaLeituraEm: Date.now() + 200_000 },
      { plataforma: 'twitch', canal: 'guaxilol1', escolha: { canal: 'guaxilol1', qualidade: '360p' }, saldo: null, pontosH: null, farmado: 0, farmadoSessao: 0, baus: 0, bausSessao: 0, logado: null, problema: null, lido: false, assistindo: true, proximosPontosEm: Date.now() + 40_000, proximoBauEm: null, proximaLeituraEm: null },
      { plataforma: 'kick', canal: 'yetz', resgate: [{ tipo: 'xp', custo: 2500, pronto: false, horas: 1.2, estimado: false }, { tipo: 'shiny', custo: 8000, pronto: false, horas: 24.1, estimado: false }], escolha: { canal: 'yetz', qualidade: '160p' }, leve: !!process.env.HUB_DEMO_LEVE, saldo: 2210, saldoExato: true, pontosH: 98, esperadoH: 120, comBau: false, abaixo: { esperado: 120, pct: 0.82 }, farmado: 410, farmadoSessao: 60, baus: 0, bausSessao: 0, logado: true, problema: null, lido: true, assistindo: false, proximaLeituraEm: Date.now() + 95_000 },
      { plataforma: 'kick', canal: null, escolha: { canal: 'auto', qualidade: '160p' }, espera: { canal: 'axt', emS: 90 - (Math.floor((Date.now() - INICIO_DEMO) / 1000) % 60) }, saldo: null, pontosH: null, farmado: 0, farmadoSessao: 0, baus: 0, bausSessao: 0, logado: null, problema: null, lido: false },
    ],
  };
}

export function eventosDemo() {
  if (process.env.HUB_DEMO_VAZIO === '1') return [];
  abates++;
  const nome = especies[abates % especies.length];
  const lista = [{ tipo: 'spawn', nome }, { tipo: 'abate', nome, xp: 1310, ouro: 98, raro: false }];
  if (abates % 4 === 0) lista.push({ tipo: 'captura', nome, nivel: 14, qualidade: 1.23, shiny: false });
  if (abates === 6) lista.push({ tipo: 'captura', nome: 'Caterpie', nivel: 12, qualidade: 1.41, shiny: true });
  return lista.map((e) => ({ nick: 'Treinador', em: Date.now(), ...e }));
}

// Demonstração do "Onde caçar?" (só para conferir a tela; números inventados).
export function cacaDemo(ordem = 'xp') {
  const l = (slug, nome, especie, nivel, abatesH, lutaS, golpe, tipo, ef, extra = {}) => {
    const xpAbate = Math.floor((6 * nivel * nivel) / 10) + 8;
    const ouroAbate = Math.round(36 * nivel ** 0.6);
    return { slug, nome, especie, nivel, abatesH, lutaS, golpe: { nome: golpe, tipo }, efetividade: ef, xpH: abatesH * xpAbate, ouroH: abatesH * ouroAbate, umHit: false, mortesH: 0, riscoPct: 0.2, liberada: true, ...extra };
  };
  let linhas = [
    l('kadabra', 'Kadabra', 'Kadabra', 118, 902, 0.4, 'Shadow Ball', 'GHOST', 2.5, { multTipo: 2 }),
    l('haunter', 'Haunter', 'Haunter', 120, 860, 0.6, 'Shadow Ball', 'GHOST', 2.5),
    l('slowpoke', 'Slowpoke', 'Slowpoke', 115, 845, 0.7, 'Bug Buzz', 'BUG', 2.5),
    l('grumpig', 'Grumpig', 'Grumpig', 112, 880, 0.5, 'Bug Buzz', 'BUG', 2.5),
    l('nincada_hoenn', 'Nincada', 'Nincada', 110, 870, 0.4, 'Bug Bite', 'BUG', 1, { prey: [{ pokeId: 290, nome: 'Nincada', bonus: 'captura', valor: 6 }, { pokeId: 291, nome: 'Ninjask', bonus: 'spawn', valor: 2 }] }),
    l('graveler', 'Graveler', 'Graveler', 119, 520, 3.6, 'Scratch', 'NORMAL', 0.17, { riscoPct: 0.62, multTipo: 0.25 }),
    l('machoke', 'Machoke', 'Machoke', 120, 300, 4.1, 'Fury Cutter', 'BUG', 0.67, { multTipo: 0.5, umHit: true, mortesH: 14, riscoPct: 1.3 }),
  ];
  const campo = ordem === 'ouro' ? 'ouroH' : ordem === 'outland' ? 'abatesH' : 'xpH';
  const outland = ordem === 'outland' ? {
    nivel: 992, hunts: 2, podeSubir: true, loot: null, mult: 1.1, multMax: 1.15,
    escolhido: { tier: 102, numero: 2, rotulo: 'Outland 2', nivel: 500, mult: 1.1 },
    maximo: { tier: 103, numero: 3, rotulo: 'Outland 3', nivel: 750, mult: 1.15 },
    proximo: { tier: 104, numero: 4, rotulo: 'Outland 4', nivel: 1000, mult: 1.25 },
    base: { bossToken: 0.0001, fragChave: 0.000004, fragShiny: 0.000004, fragBicicleta: 0.000004, osso: 0.000004 },
    chances: { bossToken: 0.00011, fragChave: 0.0000044, fragShiny: 0.0000044, fragBicicleta: 0.0000044, osso: 0.0000044 },
  } : null;
  if (outland) {
    const raros = (abatesH) => ({ bossH: abatesH * 0.00011, fragmentoH: abatesH * 0.0000044, raroH: abatesH * 0.0000176 });
    linhas = [
      l('brave_blastoise', 'Brave Blastoise', 'Brave Blastoise', 150, 1200, 0.3, 'Bug Buzz', 'BUG', 1),
      l('brave_tyranitar', 'Brave Tyranitar', 'Brave Tyranitar', 150, 760, 1.1, 'Bug Bite', 'BUG', 1, { riscoPct: 0.55 }),
    ].map((x) => ({ ...x, outland: true, raros: raros(x.abatesH) }));
  }
  linhas = linhas.sort((a, b) => b[campo] - a[campo]);
  const atual = linhas.find((x) => x.slug === 'nincada_hoenn') ?? l('nincada_hoenn', 'Nincada', 'Nincada', 110, 870, 0.4, 'Bug Bite', 'BUG', 1);
  return {
    pokemons: [{ id: 1, nome: 'Nincada', especie: 'Nincada', nivel: 150, shiny: false, ativo: true }, { id: 2, nome: 'Spearow', especie: 'Spearow', nivel: 88, shiny: true, ativo: false }],
    resultado: {
      ok: true, ordem, nivelTreinador: 120, total: 1043, liberadas: 146,
      pokemon: { nome: 'Nincada', level: 150, tipos: ['BUG', 'GROUND'] },
      linhas, bloqueadas: [l('alakazam', 'Alakazam', 'Alakazam', 160, 840, 0.5, 'Shadow Ball', 'GHOST', 2.5, { liberada: false })],
      atual: { ...atual, posicao: linhas.indexOf(atual) + 1 },
      medidoAgora: { abatesH: 812 }, avisos: [], outland, outlandConta: { rotulo: 'Outland 2', mult: 1.1 },
      sazonal: { tipo: 'ELECTRIC', escudo: false },
      prey: [{ pokeId: 290, nome: 'Nincada', bonus: 'captura', est: 3, valor: 6 }, { pokeId: 291, nome: 'Ninjask', bonus: 'spawn', est: 2, valor: 2 }],
    },
  };
}

// Demonstração dos detalhes da conta (números inventados, só para conferir a tela).
export function detalhesDemo() {
  const agora = Date.now();
  return {
    ok: true, nick: 'Treinador', visorAberto: false,
    xp: {
      medido: { horas: 2.4, abates: 1570, xpTreinador: 268_000_000, xpPokemon: 268_000_000, xpTreinadorH: 111_600_000, xpPokemonH: 111_600_000, porAbateTreinador: 170_700, porAbatePokemon: 170_700 },
      xpBase: 60_800,
      bonus: { treinador: 2.81, pokemon: 2.81, itens: [
        { nome: 'VIP', mult: 1.5, quem: 'ambos', ate: agora + 9 * 86_400_000 },
        { nome: 'XP Boost', mult: 1.5, quem: 'treinador', ate: agora + 40 * 60_000 },
        { nome: 'Ranking da guild', mult: 1.08, quem: 'ambos', ate: null },
        { nome: 'Bônus Twitch', mult: 1.15, quem: 'ambos', ate: agora + 38 * 60_000 },
      ] },
      esperado: null, multMedido: { treinador: 2.81, pokemon: 2.81 }, nivelTreinador: 761,
      hunt: { nome: 'Nincada', nivel: 500, xp: 60_800 },
    },
    capturas: [
      { em: agora - 120_000, nome: 'Nincada', nivel: 500, qualidade: 1.42, potencia: 2, ivMedio: 18.5, nota: 2.9, shiny: false },
      { em: agora - 900_000, nome: 'Nincada', nivel: 500, qualidade: 1.71, potencia: 3, ivMedio: 24.2, nota: 3.6, shiny: true, valor: { pendente: true } },
      { em: agora - 1_900_000, nome: 'Nincada', nivel: 500, qualidade: 0.98, potencia: 1, ivMedio: 12.1, nota: 1.8, shiny: false },
      { em: agora - 2_500_000, nome: 'Shedinja', nivel: 500, qualidade: 1.05, potencia: 1, ivMedio: 15.3, nota: 2.2, shiny: false },
      { em: agora - 3_100_000, nome: 'Nincada', nivel: 500, qualidade: 1.88, potencia: 5, ivMedio: 29.4, nota: 7.4, shiny: false, valor: {
        gold: { valor: 182_000, liquido: 154_700, faixa: [150_000, 240_000], parecidas: 7, poucas: false },
        orb: { valor: 90, liquido: 79, faixa: [70, 120], parecidas: 3, poucas: true },
        raridade: { topPct: 4, vendas: 88 }, vendas: 88,
        evolucoes: [{ speciesId: 291, nome: 'Ninjask', tipo: 'evolucao', nivel: 20, nivelOk: true, pedra: 'Cocoon Stone', custoPedra: 3200, lucro: 41_300 }],
      } },
      { em: agora - 3_700_000, nome: 'Wurmple', nivel: 480, qualidade: 1.2, potencia: 2, ivMedio: 20.1, nota: 3.1, shiny: false },
      { em: agora - 3_900_000, nome: 'Silcoon', nivel: 480, qualidade: 1.5, potencia: 3, ivMedio: 25, nota: 4.2, shiny: false, valor: {
        gold: { valor: 9_000, liquido: 7_650, faixa: [8_000, 12_000], parecidas: 3, poucas: true }, orb: null,
        raridade: null, vendas: 6,
        evolucoes: [{ speciesId: 267, nome: 'Beautifly', tipo: 'evolucao', nivel: 10, nivelOk: true, pedra: 'Cocoon Stone', custoPedra: null, lucro: null, semPreco: 'sem preço da Cocoon Stone' }],
      } },
      { em: agora - 4_300_000, nome: 'Latios', nivel: 500, qualidade: 1.3, potencia: 2, ivMedio: 22, nota: 'glitch', shiny: false },
      { em: agora - 4_900_000, nome: 'Nincada', nivel: 500, qualidade: 0.9, potencia: 1, ivMedio: 9.8, nota: null, shiny: false },
    ],
    contagem: { capturas: 41, shinies: 1, shiniesVistos: 1, horas: 2.4 },
    mercadoLigado: true, mercadoLidoEm: agora - 4 * 60_000,
    chances: {
      hunt: {
        slug: 'nincada', nome: 'Nincada', teto: 0.1,
        captura: 0.01449, capturaSemBoost: 0.0126, shiny: 0.8 / 20870, shinySemBoost: 0.8 / 24000, shinyCapturado: (0.8 * 0.0161) / 20870,
        linhas: [
          { pokeId: 290, nome: 'Nincada', peso: 0.8, captura: 0.0161, capturaSemBoost: 0.014, preyCaptura: 1.06, noTeto: false, temShiny: true, shiny: 1 / 20870, shinyCapturado: 1 / 1_296_000 },
          { pokeId: 291, nome: 'Ninjask', peso: 0.2, captura: 0.0081, capturaSemBoost: 0.007, noTeto: false, temShiny: false, shiny: 0, shinyCapturado: 0 },
        ],
      },
      bola: { id: 4, nome: 'Ultra Ball' }, catchRate: 4, multCaptura: 1.15, multShiny: 1.15, chanceShinyBase: 1 / 24000,
      boosts: { captura: [{ nome: 'Twitch +15%', mult: 1.15, ate: agora + 40 * 60_000, origem: 'twitch' }], shiny: [{ nome: 'Kick +15%', mult: 1.15, ate: agora + 90 * 60_000, origem: 'kick' }] },
      prey: [{ pokeId: 290, nome: 'Nincada', bonus: 'captura', est: 3, valor: 6 }, { pokeId: 291, nome: 'Ninjask', bonus: 'spawn', est: 2, valor: 2 }],
      medido: { bolas: 3480, capturas: 41, shiniesVistos: 1, captura: 41 / 3480 },
    },
    cura: {
      hpH: 734_131, maxHp: 21_189, limiar: 0.9, limiarSugerido: 0.5, atualH: 611_792,
      linhas: [
        { id: 204, nome: 'Ultimate Potion', preco: 1500, cura: 3000, efetiva: 2119, usosH: 346, custoH: 519_660, custoHSugerido: 367_066 },
        { id: 203, nome: 'Hyper Potion', preco: 800, cura: 1000, efetiva: 1000, usosH: 734, custoH: 587_305, custoHSugerido: 587_305 },
        { id: 200, nome: 'Small Potion', preco: 50, cura: 60, efetiva: 60, usosH: 12_236, custoH: 611_776, custoHSugerido: 611_776 },
        { id: 70070, nome: 'Golden Potion', preco: 2500, cura: 10_594, efetiva: 2119, usosH: 346, custoH: 866_100, custoHSugerido: 173_240 },
      ],
      melhor: { nome: 'Ultimate Potion', custoH: 519_660 }, melhorSugerido: { nome: 'Golden Potion', custoHSugerido: 173_240 },
    },
    bolsa: {
      itens: [
        { itemId: 23, nome: 'Cocoon Stone', qtd: 12, npc: 900, mercadoOuro: 5_185, mercadoGemas: 30, melhor: 'mercado', ganhoMercado: 4_285, total: 62_220, totalGemas: 360, precos: { ouro: { rapido: 3_199, mercado: 6_100, esperar: 7_015 }, gemas: null } },
        { itemId: 31, nome: 'Bug Antenna', qtd: 38, npc: 450, mercadoOuro: 340, mercadoGemas: null, melhor: 'npc', ganhoMercado: -110, total: 17_100, totalGemas: null, precos: { ouro: { rapido: 399, mercado: 400, esperar: 460 }, gemas: null } },
      ],
      total: 79_320, totalGemas: 360, noNpc: 27_900,
    },
    loot: { itens: [{ itemId: 31, nome: 'Bug Antenna', qtd: 96, porHora: 40, melhor: 'npc', total: 43_200, totalH: 18_000 }], total: 43_200, totalH: 18_000, totalGemas: 0, totalGemasH: 0 },
    pvp: [
      { nome: 'Charizard', nivel: 799, shiny: false, ranqueado: 319, guerra: 205, showdown: 150, forcaRanqueado: 2.13, forcaGuerra: 1.37, mais100: { ranqueado: 18, guerra: 5 } },
      { nome: 'Nincada', nivel: 500, shiny: false, ranqueado: 258, guerra: 191, showdown: 150, forcaRanqueado: 1.72, forcaGuerra: 1.27, mais100: { ranqueado: 22, guerra: 7 } },
    ],
    estoque: {
      bolas: [{ id: 4, nome: 'Ultra Ball', qtd: 1588, marcada: true, gastoH: 650 }, { id: 2, nome: 'Great Ball', qtd: 220, marcada: false, gastoH: null }],
      pocoes: [{ id: 200, nome: 'Hyper Potion', qtd: 3120, gastoH: 2540 }], revives: [{ id: 210, nome: 'Revive', qtd: 12, gastoH: null }],
      resumo: {}, temEstoque: true,
    },
    online: { sessaoMs: 2.4 * 3_600_000, hojeMs: 5.1 * 3_600_000, semanaMs: 31 * 3_600_000, totalMs: 64 * 3_600_000 },
    custos: {
      linhas: [
        { kind: 'item', id: 200, nome: 'Small Potion', qtd: 6096, preco: 50, custo: 304_800 },
        { kind: 'ball', id: 4, nome: 'Ultra Ball', qtd: 1560, preco: 130, custo: 202_800 },
        { kind: 'ball', id: 5, nome: 'Beast Ball', qtd: 10, preco: null, custo: 0 },
      ],
      semPreco: ['Beast Ball'], custo: 507_600, ouro: 2_631_408, lucro: 2_123_808, custoH: 211_500, ouroH: 1_096_420, lucroH: 884_920, horas: 2.4,
    },
    painel: {
      treinador: { nivel: 120, progresso: { xp: 1_840_000, xpNivel: 1_500_000, xpProximo: 2_100_000, pct: 0.567, falta: 260_000, horas: 0.2 } },
      moedas: { ouro: 182340, gemas: 12, diamantes: 340 },
      pokemonsNaConta: 37,
      guild: { bonusPct: 3.5, rank: null },
      outlandTier: null,
      hunt: { slug: 'nincada', nome: 'Nincada', nivel: 110, xpPorAbate: 60800 },
      ritmo: { xpTreinadorH: 1_284_600, xpPokemonH: 1_311_200, ouroH: 96420 },
      pokemon: {
        nome: 'Nincada', tipos: ['BUG', 'GROUND'], nivel: 150, shiny: false, looktypes: [60007],
        progresso: { xp: 9_100_000, xpNivel: 8_900_000, xpProximo: 9_600_000, pct: 0.286, falta: 500_000, horas: 0.38 },
        hp: 1840, maxHp: 2100, poder: 412, nota: 2.9, qualidade: 1.42, potencia: 2, ivMedio: 18.5,
        stats: [
          { nome: 'HP', valor: 210, iv: 20, refino: 0 }, { nome: 'Ataque', valor: 180, iv: 18, refino: 2 },
          { nome: 'Defesa', valor: 260, iv: 22, refino: 0 }, { nome: 'At. especial', valor: 90, iv: 14, refino: 0 },
          { nome: 'Def. especial', valor: 95, iv: 17, refino: 0 }, { nome: 'Velocidade', valor: 130, iv: 20, refino: null },
        ],
        refinoTotal: 2, item: null, tmElemental: null, tmAoe: false, inicial: false, capturadoEm: agora - 9 * 86_400_000,
      },
      inicial: {
        id: 7, nome: 'Charmander', looktypes: [], abates: 87_430, temCampo: true, ativo: false, fracao: 87_430 / 300_000, liberados: 0, horas: null,
        marcos: [{ chave: 'aoe', nome: 'Ao2', abates: 150_000, ok: false, falta: 62_570 }, { chave: 'zmove', nome: 'TM', abates: 300_000, ok: false, falta: 212_570 }],
        proximo: { chave: 'aoe', nome: 'Ao2', abates: 150_000, ok: false, falta: 62_570 },
      },
    },
    relogios: [
      { grupo: 'Chocadeira', nome: 'Mystery Egg P3', ate: agora - 1000, pronto: true, detalhe: 'slot 1' },
      { grupo: 'Torre', nome: 'Torre: entrada disponível', ate: null, pronto: true, detalhe: '12 Boss Tokens · recorde da semana: andar 34' },
      { grupo: 'Boosts', nome: 'XP Boost', ate: agora + 40 * 60_000, pronto: false },
      { grupo: 'Guild', nome: 'Boost da Guild', ate: agora + 47 * 60_000, pronto: false },
      { grupo: 'Dia sazonal', nome: 'Tipo do dia: ELECTRIC', ate: agora + 3.2 * 3_600_000, pronto: false },
      { grupo: 'Chocadeira', nome: 'Mystery Egg P4', ate: agora + 9 * 3_600_000, pronto: false, detalhe: 'slot 2, com luz' },
      { grupo: 'Boosts', nome: 'VIP', ate: agora + 9 * 86_400_000, pronto: false },
      { grupo: 'Chocadeira', nome: '1 slot livre', ate: null, pronto: false, detalhe: 'de 3' },
      { grupo: 'Boss', nome: 'Vitórias', ate: null, pronto: false, detalhe: 'mewtwo 3' },
    ],
  };
}

let limitesDemo = {}; // o que foi salvo nesta demonstração
export function reabDemo(salvo) {
  const agora = Date.now();
  if (salvo) limitesDemo = { ouroMaxPorDia: salvo.ouroMaxPorDia, reservaOuro: salvo.reservaOuro, regras: salvo.regras };
  const exemplo = [
    { kind: 'item', id: 200, nome: 'Small Potion', ligado: true, abaixoDe: 3000, comprar: 5000, preco: 50, estoque: 3120, pendente: false },
    { kind: 'ball', id: 4, nome: 'Ultra Ball', ligado: false, abaixoDe: 1000, comprar: 2000, preco: 130, estoque: 1588, pendente: false },
  ];
  const regras = limitesDemo.regras ?? exemplo;
  return {
    ok: true,
    config: { ativo: true, ouroMaxPorDia: limitesDemo.ouroMaxPorDia ?? 2_000_000, reservaOuro: limitesDemo.reservaOuro ?? 1_000_000, regras },
    regras: regras.map((r) => ({ preco: 100, estoque: 0, pendente: false, ...exemplo.find((x) => x.kind === r.kind && x.id === r.id), ...r })),
    opcoes: {
      pocoes: [{ kind: 'item', id: 200, nome: 'Small Potion', preco: 50, efeito: '+60 HP' }, { kind: 'item', id: 203, nome: 'Hyper Potion', preco: 800, efeito: '+1.000 HP' }, { kind: 'item', id: 208, nome: 'Golden Potion', preco: 2500, efeito: 'cura 50% do HP máximo' }],
      revives: [{ kind: 'item', id: 205, nome: 'Revive', preco: 600, efeito: 'levanta com 10% do HP' }],
      bolas: [{ kind: 'ball', id: 1, nome: 'Poke Ball', preco: 5, efeito: '×1 na captura' }, { kind: 'ball', id: 4, nome: 'Ultra Ball', preco: 130, efeito: '×4 na captura' }],
    },
    ouro: 62_975_590, gastoHoje: 250_000,
    historico: [{ em: agora - 3_600_000, nome: 'Small Potion', qtd: 5000, custo: 250_000, confirmado: true }],
    avisos: [], online: true, parado: false,
    projecao: { porDia: 7_308_000, porHora: 304_500, itens: [{ nome: 'Small Potion', porHora: 304_500, porDia: 7_308_000 }], limite: 2_000_000, gastoHoje: 250_000, passa: true, dia: '2026-11-26' },
  };
}

let mercadoDemoEstado = null;
export function mercadoDemo() {
  const agora = Date.now();
  mercadoDemoEstado ??= {
    ok: true,
    config: { ativo: true, aCadaMin: 10, observados: [] },
    lidoEm: agora - 4 * 60_000, pedidoEm: agora - 4 * 60_000,
    observados: [
      { itemId: 70012, nome: 'Shiny Stone Fragment', alvoGold: 900000, alvoOrb: null, linha: { anuncios: 12, minGold: 850000, mediaGold: 1100000, minOrb: 40, mediaOrb: 52 }, abaixo: true, revenda: { ouro: 85000, gemas: 4 } },
      { itemId: 70011, nome: 'Key Fragment', alvoGold: 200000, alvoOrb: null, linha: { anuncios: 7, minGold: 240000, mediaGold: 230000, minOrb: null, mediaOrb: null }, abaixo: false, revenda: { ouro: -44500, gemas: null } },
    ],
    descontos: [{ itemId: 23, nome: 'Cocoon Stone', moeda: 'ouro', min: 3200, media: 6100, razao: 0.52, vendidos: 44 }],
    avaliados: [
      { itemId: 23, nome: 'Cocoon Stone', moeda: 'gold', nomeMoeda: 'ouro', min: 3200, media: 6100, razao: 0.52, vendidos: 44, veredito: { id: 'excepcional', nome: 'EXCEPCIONAL', pct: -48, poucas: false }, lucroUn: 1985 },
      { itemId: 70011, nome: 'Key Fragment', moeda: 'gold', nomeMoeda: 'ouro', min: 190000, media: 230000, razao: 0.83, vendidos: 6, veredito: { id: 'bom', nome: 'BOM', pct: -17, poucas: true }, lucroUn: -4500 },
      { itemId: 109, nome: 'Rock Stone', moeda: 'gold', nomeMoeda: 'ouro', min: 30000, media: 57386, razao: 0.52, vendidos: 2517018, veredito: { id: 'bom', nome: 'BOM', pct: -48, poucas: false }, lucroUn: 18778, deSempre: true, medianaRecente: 30000 },
    ],
    precosPk: { especies: 3, fila: 1 },
    potencial: {
      lidos: 1843, total: 2210, emAndamento: false, pagina: null, paginas: 93,
      ultimaCompleta: { em: agora - 6 * 60_000, anuncios: 1843, paginas: 93, total: 2210, cortada: false }, proximaEm: agora + 14 * 60_000,
      filtro: { moeda: '', soShiny: false, notaMin: '', outland: '' },
      precos: { fila: 3, lendo: 'Pidgey', motivo: null, intervaloS: 5, contas: 2 },
      todos: [
        { id: 901, speciesId: 147, nome: 'Dratini', lt: null, shiny: false, nivel: 62, potencia: 4, preco: 2_400_000, moeda: 'gold', vendedor: 'TreinadorA', notaAtual: 8.71, final: { speciesId: 149, nome: 'Dragonite', nota: 9.42, lt: 99777 }, mega: null, jaFinal: false, mercado: { valor: 3_100_000, liquido: 2_635_000, parecidas: 14, poucas: false }, ganho: 235_000, precoLido: true },
        { id: 902, speciesId: 448, nome: 'Lucario', lt: null, shiny: true, nivel: 80, potencia: 3, preco: 950, moeda: 'orb', vendedor: 'TreinadorB', notaAtual: 9.05, final: { speciesId: 448, nome: 'Lucario', nota: 9.05 }, mega: { speciesId: 3448, nome: 'Mega Lucario', nota: 9.31, lt: 99001 }, jaFinal: true, mercado: { valor: 1400, liquido: 1250, parecidas: 3, poucas: true }, ganho: 300, precoLido: true },
        { id: 903, speciesId: 133, nome: 'Eevee', lt: null, shiny: false, nivel: 55, potencia: 2, preco: 380_000, moeda: 'gold', vendedor: 'TreinadorC', compravelEm: agora + 95_000, notaAtual: 6.2, final: { speciesId: 197, nome: 'Umbreon', nota: 7.88, lt: 99002 }, mega: null, jaFinal: false, mercado: { valor: 300_000, liquido: 255_000, parecidas: 22, poucas: false }, ganho: -125_000, precoLido: true },
        { id: 904, speciesId: 2005, nome: 'Charmander', lt: null, shiny: false, nivel: 70, potencia: 2, preco: 900_000, moeda: 'gold', vendedor: 'Reserva1', notaAtual: 7.1, final: { speciesId: 2007, nome: 'Charizard', nota: 7.6 }, mega: null, jaFinal: false, outland: true, mercado: null, ganho: null, precoLido: false, filaPos: 2 },
      ],
    },
    catalogo: [{ itemId: 23, nome: 'Cocoon Stone' }, { itemId: 70011, nome: 'Key Fragment' }, { itemId: 70012, nome: 'Shiny Stone Fragment' }, { itemId: 200, nome: 'Small Potion' }],
  };
  const d = mercadoDemoEstado;
  const f = d.potencial.filtro;
  const passa = (x) => (!f.moeda || x.moeda === f.moeda) && (!f.soShiny || x.shiny) && (f.outland !== 'sem' || !x.outland) && (f.outland !== 'so' || x.outland);
  d.potencial.ordem = d.config.ordemPk ?? 'nota';
  d.potencial.melhores = ordenarVitrine(d.potencial.todos.filter(passa), d.potencial.ordem);
  return d;
}

// Compras pelo hub na demonstração: nada sai para o jogo; só para conferir as telas.
const contasDemo = () => ['Treinador', 'Reserva1', 'Reserva2', 'Reserva3'].slice(0, Math.max(1, Number(process.env.HUB_DEMO_CONTAS ?? 1)));
export function comprasDemo() {
  const agora = Date.now();
  return {
    ok: true, principal: 'Treinador', gemas: false, parado: false,
    contas: contasDemo().map((nick, i) => ({ nick, online: i !== 2, status: i !== 2 ? 'online' : 'pausada', ouro: 62_975_590 - i * 9_000_000, gemas: 1_240 - i * 300, pedeCodigo: false })),
    historico: [
      { n: 2, em: agora - 9 * 60_000, nick: 'Treinador', tipo: 'lote', descricao: '40× Cocoon Stone', moeda: 'gold', valor: 131_200, qtd: 40, estado: 'comprada', estadoTexto: 'comprada', detalhe: null, daCasa: false },
      { n: 1, em: agora - 50 * 60_000, nick: 'Treinador', tipo: 'anuncio', descricao: 'Dratini nível 61', moeda: 'gold', valor: 2_100_000, qtd: 1, estado: 'perdeu', estadoTexto: 'perdeu no sorteio', detalhe: 'outro jogador levou no sorteio', daCasa: false },
    ],
  };
}
export function compraDemo(tipo) {
  return { ok: true, registro: { n: 3, em: Date.now(), nick: 'Treinador', tipo, descricao: tipo === 'lote' ? '25× Cocoon Stone' : 'Dratini nível 62', moeda: 'gold', valor: tipo === 'lote' ? 82_000 : 2_400_000, qtd: 1, estado: 'enviada', estadoTexto: 'enviada, esperando o jogo' }, contexto: comprasDemo() };
}
export function cotacaoDemo(pedido = {}) {
  const qtd = Math.max(1, Math.floor(Number(pedido.qtd) || 1));
  const faixas = [{ qtd: Math.min(qtd, 12), preco: 3200, anuncios: 2 }, { qtd: Math.min(Math.max(0, qtd - 12), 30), preco: 3300, anuncios: 4 }, { qtd: Math.max(0, qtd - 42), preco: 3500, anuncios: 9 }].filter((f) => f.qtd > 0);
  const total = faixas.reduce((t, f) => t + f.qtd * f.preco, 0);
  return { ok: true, cotacao: { itemId: Number(pedido.itemId) || 23, nome: pedido.itemId === 70011 ? 'Key Fragment' : 'Cocoon Stone', moeda: pedido.moeda === 'orb' ? 'orb' : 'gold', seq: 7, qtd, pedido: qtd, total, precoMax: faixas.at(-1)?.preco ?? 0, anuncios: 15, disponivel: 4944, noTeto: false, faixas, vendedores: [{ vendedor: 'TreinadorX', qtd: 12, preco: 3200 }, { vendedor: 'Reserva1', qtd: 8, preco: 3300 }], daCasa: contasDemo().includes('Reserva1') ? ['Reserva1'] : [], saldo: 62_975_590, recebidaEm: Date.now() } };
}
let resgateDemoEm = null;
export function resgatesDemo(nick = 'Treinador', enviar = false) {
  const agora = Date.now();
  if (enviar) resgateDemoEm = agora;
  const enviado = resgateDemoEm != null;
  const registros = [
    ...(enviado ? [{ em: resgateDemoEm, nick, tipo: 'resgate', codigo: 'K7Q•••••••', estado: 'enviado', texto: 'Código enviado ao jogo, esperando a resposta.', diamantes: 0 }] : []),
    { em: agora - 2 * 3_600_000, nick, tipo: 'aviso', codigo: '', estado: 'aviso', texto: 'Diamantes da tag IDLE na conta. (+5 diamantes, 10 dias)', diamantes: 5 },
    { em: agora - 11 * 86_400_000, nick, tipo: 'resgate', codigo: 'H2M•••••••', estado: 'resgatado', texto: 'Discord vinculado, diamantes na conta e a tag contando para os próximos.', diamantes: 5 },
  ];
  return { ok: true, nick, online: true, diamantes: 412, situacao: { situacao: 'contando', texto: 'tag IDLE contando', em: agora - 2 * 3_600_000 }, registros, diamantes30d: 10, pendente: enviado };
}

// Finanças e galeria na demonstração: os mesmos cálculos de verdade, com lançamentos de mentira.
let livroDemo = null;
function montarLivroDemo() {
  if (livroDemo) return livroDemo;
  const agora = Date.now();
  const h = 3_600_000;
  livroDemo = new LivroCaixa({});
  const l = (horasAtras, x) => livroDemo.lancar({ ...x, em: agora - horasAtras * h });
  l(70, { nick: 'Treinador', moeda: 'ouro', valor: -2_100_000, cat: 'compraMercado', desc: 'Dratini nível 61', ref: 'c1', qtd: 1 });
  l(50, { nick: 'Treinador', moeda: 'ouro', valor: 2_650_000, cat: 'vendaMercado', desc: 'Dratini Nv63' });
  l(30, { nick: 'Treinador', moeda: 'ouro', valor: -250_000, cat: 'lojaOuro', desc: '5.000 Small Potion (reabastecer)' });
  l(26, { nick: 'Treinador', moeda: 'gemas', valor: -950, cat: 'compraMercado', desc: 'Shiny Lucario nível 80', ref: 'c2', qtd: 1 });
  l(20, { nick: 'Treinador', moeda: 'gemas', valor: 870, cat: 'vendaMercado', desc: 'Shiny Lucario Nv80' });
  l(18, { nick: 'Treinador', moeda: 'gemas', valor: 410, cat: 'vendaMercado', desc: 'Key Fragment ×3' });
  l(12, { nick: 'Treinador', moeda: 'ouro', valor: 38_400, cat: 'vendaNpc', desc: 'Rattata' });
  l(8, { nick: 'Treinador', moeda: 'diamantes', valor: 5, cat: 'diamantesDiscord', desc: 'Tag IDLE do Discord' });
  l(6, { nick: 'Treinador', moeda: 'diamantes', valor: 3, cat: 'diamantesVoto', desc: 'Voto no IdleHub' });
  l(4, { nick: 'Treinador', moeda: 'ouro', valor: -900_000, cat: 'compraMercado', desc: 'Charmander nível 70', ref: 'c3', qtd: 1 });
  l(3, { nick: 'Treinador', moeda: 'ouro', valor: 1_020_000, cat: 'vendaMercado', desc: 'Eevee Nv55' });
  return livroDemo;
}
const ouroDaCacaDemo = () => {
  const r = {};
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.now() - i * 86_400_000);
    const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (i % 4 === 3) continue;
    r[dia] = Object.fromEntries(contasDemo().map((n, j) => [n, 3_000_000 + ((i * 7 + j * 3) % 9) * 450_000]));
  }
  return r;
};
export function extratoDemo(nick = null, dias = 30) {
  const n = contasDemo().includes(nick) ? nick : null;
  return { ok: true, contas: contasDemo(), nick: n, ...montarLivroDemo().extrato({ nick: n, dias, ouroDaCaca: ouroDaCacaDemo() }) };
}
export function comparativoDemo(dias = 30) {
  return {
    ok: true, dias,
    contas: contasDemo().map((nick, i) => ({
      nick, principal: i === 0, horas: 180 - i * 40, xpH: 1_900_000 - i * 300_000, ouroH: 520_000 - i * 60_000, diasAtivos: 28 - i * 3, quedas: i,
      totais: { xpTr: (1_900_000 - i * 300_000) * (180 - i * 40), ouro: (520_000 - i * 60_000) * (180 - i * 40), capturas: 410 - i * 70, shinies: 3 - Math.min(i, 3), abates: 90_000 - i * 9000, ms: (180 - i * 40) * 3_600_000, xpPk: 0 },
      vendasOuro: 3_708_400 - i * 400_000, gastoOuro: 3_250_000 - i * 200_000, resultadoOuro: 94_000_000 - i * 9_000_000, gemas: 330 - i * 100, diamantes: 8,
    })),
  };
}
let galeriaDemoObj = null;
export function galeriaDemo(filtro = {}) {
  if (!galeriaDemoObj) {
    const agora = Date.now();
    let t = agora - 9 * 86_400_000;
    galeriaDemoObj = new Galeria([], { agora: () => t });
    const ev = (nick, e, hunt) => { galeriaDemoObj.aoEvento(nick, e, { hunt: { nome: hunt }, nomeDoItem: (id) => ({ 70011: 'Key Fragment', 70012: 'Shiny Stone Fragment' })[id] }); t += 26 * 3_600_000; };
    ev('Treinador', { k: 'capturado', pokemon: { shiny: true, nome: 'Rattata', level: 18, quality: 3.1, potencia: 2 } }, 'Viridian Forest');
    ev('Treinador', { k: 'morte', quem: 'selvagem', nome: 'Graveler', drops: [{ itemId: 70011, qtd: 1 }] }, 'Mt. Moon');
    ev(contasDemo().at(-1), { k: 'ovoChocou', pokemon: { shiny: true, nome: 'Eevee', level: 1, quality: 4.2, potencia: 3 } }, null);
    ev('Treinador', { k: 'morte', quem: 'selvagem', nome: 'Haunter', drops: [{ itemId: 70012, qtd: 2 }] }, 'Lavender Tower');
    ev('Treinador', { k: 'capturado', pokemon: { shiny: true, nome: 'Pidgey', level: 22, quality: 2.4, potencia: 1 } }, 'Viridian Forest');
    galeriaDemoObj.agora = () => agora;
  }
  return { ok: true, contas: contasDemo(), ...galeriaDemoObj.lista({ nick: filtro.nick || null, tipo: filtro.tipo || null, dias: Number(filtro.dias) || null, busca: filtro.busca ?? '' }) };
}

// Planejador na demonstração: mesma conta do planejador de verdade, com números de mentira.
export function planejarDemo({ alvoTreinador, alvoPokemon, alvoOuro } = {}) {
  const agora = Date.now();
  const um = (nivel, alvo, falta, horas, semFim) => ({
    nivel, alvo: alvo || nivel + 10, xpFalta: falta, horasRitmoAtual: semFim, horas, chegaEm: agora + horas * 3_600_000,
    trechos: horas !== semFim ? [{ nome: 'Bônus Twitch', ate: agora + 38 * 60_000 }] : [],
  });
  return {
    ok: true, fonte: 'abates', nomePokemon: 'Nincada',
    treinador: um(120, alvoTreinador, 2_150_000, 1.9, 1.7),
    pokemon: um(150, alvoPokemon, 1_900_000, 1.6, 1.6),
    ouro: (() => {
      const agora = 62_975_590;
      const o = { agora, ouroH: 884_920, custoH: 304_500 };
      if (!(Number(alvoOuro) > 0)) return { ...o, falta: null, motivo: 'digite quanto ouro quer ter' };
      const falta = Math.max(0, Math.round(alvoOuro - agora));
      const lucroH = 580_420;
      return { ...o, falta, lucroH, horas: falta / lucroH, chegaEm: Date.now() + (falta / lucroH) * 3_600_000 };
    })(),
    equipe: [
      { id: 2, nome: 'Pidgey', looktypes: [], nivel: 40, fatia: 0.05, item: false, naCasa: false, xpH: 65_560, plano: { horas: 0.7 } },
      { id: 3, nome: 'Oddish', looktypes: [], nivel: 33, fatia: 0.1, item: true, naCasa: false, xpH: 131_120, plano: { horas: 0.2 } },
      { id: 4, nome: 'Rattata', looktypes: [], nivel: 61, fatia: null, item: false, naCasa: true },
    ],
  };
}

// Ícones na demonstração: imagens de mentira (círculos), só para conferir encaixe e tamanho na tela.
// Retrato fora da folha (Megas): no modo demonstração, só o looktype 99001 tem desenho.
export function retratoDemo(lt) {
  return Number(lt) === 99001 ? { imagem: 'demo-icones/atlas.png', x: 64, y: 0, w: 64, h: 64 } : null;
}
// Reserva no demo: um desenho da folha de teste no lugar do sprite do PokeAPI (o demo nunca baixa nada).
export function reservaDemo(lt) {
  return Number(lt) === 99002 ? { imagem: 'demo-icones/atlas.png', x: 128, y: 0, w: 64, h: 64, reserva: true } : null;
}
export function iconesDemo() {
  // Teste local do recorte com a folha de verdade já guardada (HUB_DEMO_ATLAS=<versão>); nunca baixa nada.
  if (process.env.HUB_DEMO_ATLAS) {
    const j = JSON.parse(readFileSync(process.env.HUB_DEMO_ATLAS_JSON, 'utf8'));
    const chaves = Object.keys(j.slots).filter((k) => Number(k) > 60000).slice(0, 40);
    const nomes = ['pidgey', 'weedle', 'caterpie', 'oddish', 'spearow', 'rattata', 'nincada', 'kadabra', 'haunter', 'slowpoke', 'grumpig', 'graveler', 'machoke', 'charizard', 'pikachu', 'eevee'];
    return {
      atlas: { imagem: `hubimg://jogo/assets/site/assets/maps/marker-atlas.webp?v=${process.env.HUB_DEMO_ATLAS}`, cell: j.cell, cols: j.cols, rows: j.rows, slots: j.slots },
      itens: {}, bolas: {}, nomes: Object.fromEntries(nomes.map((n, i) => [n, Number(chaves[i * 2])])),
    };
  }
  const nomes = ['pidgey', 'weedle', 'caterpie', 'oddish', 'spearow', 'rattata', 'nincada', 'kadabra', 'haunter', 'slowpoke', 'grumpig', 'graveler', 'machoke', 'charizard', 'pikachu', 'eevee'];
  const slots = {};
  const porNome = {};
  nomes.forEach((n, i) => { const lt = 60000 + i + 1; slots[String(lt)] = [i % 8, Math.floor(i / 8)]; porNome[n] = lt; });
  porNome['cocoon stone'] = null;
  return {
    atlas: { imagem: 'demo-icones/atlas.png', cell: 64, cols: 8, rows: 2, slots },
    itens: { 200: 'demo-icones/pocao.png', 23: 'demo-icones/pedra.png', 70011: 'demo-icones/pedra.png', 70012: 'demo-icones/pedra.png' },
    bolas: { 1: 'demo-icones/poke.png', 2: 'demo-icones/great.png', 4: 'demo-icones/ultra.png' },
    moedas: { ouro: 'demo-icones/poke.png', diamantes: 'demo-icones/great.png', gemas: 'demo-icones/ultra.png' },
    nomes: porNome,
  };
}

// Automações do jogo no modo demonstração: guarda as mudanças em memória.
let autoDemo = null;
function estadoAutoDemo() {
  autoDemo ??= {
    vip: { ativo: true, ate: Date.now() + 12 * 86_400_000, permanente: false, passe: null },
    bola: { modo: 'semParar', salvaSemVip: false },
    bolas: [{ id: 1, nome: 'Poke Ball', eficiencia: 1, qtd: 1200, marcado: false }, { id: 2, nome: 'Great Ball', eficiencia: 1.5, qtd: 300, marcado: true }, { id: 4, nome: 'Ultra Ball', eficiencia: 2, qtd: 0, marcado: true }],
    pocao: { ligada: true, limiarPct: 30, itens: [{ id: 200, nome: 'Small Potion', qtd: 850, marcado: true }, { id: 201, nome: 'Great Potion', qtd: 0, marcado: false }] },
    revive: { ligado: false, itens: [{ id: 300, nome: 'Revive', qtd: 12, marcado: false }] },
    voltarHunt: true,
  };
  return autoDemo;
}
export function automacoesDemo() { return { ok: true, online: true, ...structuredClone(estadoAutoDemo()) }; }
export function mudarAutomacoesDemo(p = {}) {
  const a = estadoAutoDemo();
  if ((p.autoBallSemParar || p.autoBallAteCapturar) && !a.vip.ativo) return { ok: false, motivo: 'a bola automática é do VIP: o jogo só liga com VIP ativo' };
  if ('autoBallSemParar' in p || 'autoBallAteCapturar' in p) a.bola.modo = p.autoBallAteCapturar ? 'ateCapturar' : p.autoBallSemParar ? 'semParar' : 'desligada';
  if (p.ballIds) for (const b of a.bolas) b.marcado = p.ballIds.includes(b.id);
  if ('autoPotion' in p) a.pocao.ligada = p.autoPotion;
  if (p.potionIds) for (const i of a.pocao.itens) i.marcado = p.potionIds.includes(i.id);
  if ('hpLimiar' in p) a.pocao.limiarPct = Math.round(p.hpLimiar * 100);
  if ('autoRevive' in p) a.revive.ligado = p.autoRevive;
  if (p.reviveIds) for (const i of a.revive.itens) i.marcado = p.reviveIds.includes(i.id);
  if ('autoVoltarHunt' in p) a.voltarHunt = p.autoVoltarHunt;
  return automacoesDemo();
}


// Pontos das lives, Atividade e voto da demonstração (para os prints e os testes da tela).
export function pontosDemo(dias = 30, plataforma = 'todas') {
  const hoje = new Date('2026-12-06T12:00:00');
  const lista = [];
  const porCanal = { 'twitch:rodil': [0, 0], 'twitch:guaxilol1': [0, 0], 'kick:yetz': [0, 0] };
  for (let i = dias - 1; i >= 0; i--) {
    const d = new Date(hoje.getTime() - i * 86_400_000);
    const dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const tw = i % 7 === 3 ? 0 : 3200 + ((i * 397) % 1900);
    const kk = i % 5 === 1 ? 0 : 700 + ((i * 131) % 600);
    porCanal['twitch:rodil'][0] += Math.round(tw * 0.6); porCanal['twitch:rodil'][1] += tw ? 6 : 0;
    porCanal['twitch:guaxilol1'][0] += Math.round(tw * 0.4); porCanal['twitch:guaxilol1'][1] += tw ? 4 : 0;
    porCanal['kick:yetz'][0] += kk;
    lista.push({ dia, pts: plataforma === 'twitch' ? tw : plataforma === 'kick' ? kk : tw + kk });
  }
  const total = lista.reduce((s, d) => s + d.pts, 0);
  const com = lista.filter((d) => d.pts > 0);
  const saldos = { 'twitch:rodil': 12843, 'twitch:guaxilol1': 4210, 'kick:yetz': 2210 };
  const canais = Object.entries(porCanal).filter(([k]) => plataforma === 'todas' || k.startsWith(plataforma)).map(([k, [pts, baus]]) => ({ canal: k, plataforma: k.split(':')[0], nome: k.split(':')[1], pts, baus, saldo: saldos[k] ?? null })).sort((a, b) => b.pts - a.pts);
  return { dias: lista, total, media: com.length ? Math.round(total / com.length) : 0, diasComPontos: com.length, melhor: com.reduce((m, d) => (!m || d.pts > m.pts ? d : m), null), porCanal: canais };
}

export function atividadeDemo() {
  const agora = Date.now();
  return [
    { em: agora - 4 * 60_000, tipo: 'shiny', titulo: 'Treinador: shiny capturado!', texto: 'Rattata shiny, nível 18, qualidade 3,1.', alvo: 'conta:capturas', nick: 'Treinador' },
    { em: agora - 38 * 60_000, tipo: 'venda', titulo: 'Treinador: venda no mercado', texto: 'Ultra Ball ×50 vendido por 120 gemas.', alvo: 'hub' },
    { em: agora - 2 * 3_600_000, tipo: 'lives', titulo: 'Kick desconectada', texto: 'Entre de novo na Kick pelo ⚙ Opções.', alvo: 'hub' },
    ...(Number(process.env.HUB_DEMO_CONTAS ?? 1) >= 3 ? AVISOS_DEMO_POR_CONTA.map((a) => ({ ...a, tipo: 'voto', texto: '', alvo: a.nick })) : []),
  ];
}

// Avisos por conta na demonstração (com HUB_DEMO_CONTAS ≥ 3): Reserva1 com 2 e Reserva2 com 12 avisos novos.
const AVISOS_DEMO_POR_CONTA = [
  ...[0, 1].map((i) => ({ em: INICIO_DEMO - (5 + i) * 60_000, nick: 'Reserva1', titulo: 'Reserva1: voto liberado' })),
  ...Array.from({ length: 12 }, (_, i) => ({ em: INICIO_DEMO - (10 + i) * 60_000, nick: 'Reserva2', titulo: 'Reserva2: ficou no Centro Pokémon' })),
];
export function atividadePorContaDemo(at) {
  const r = {};
  for (const a of AVISOS_DEMO_POR_CONTA) if (a.em > Math.max(at.vistoEm ?? 0, at.vistoPorConta?.[a.nick] ?? 0) && Number(process.env.HUB_DEMO_CONTAS ?? 1) >= 3) r[a.nick] = (r[a.nick] ?? 0) + 1;
  return r;
}

export function votoDemo() {
  return [
    { nick: 'Treinador', estado: 'pronto', ativo: true, faltaMs: 0, url: 'https://exemplo.invalid/voto', identificador: 'Treinador', votos: 41, diamantes: 20, votosPorDiamante: 2, noPar: 1, faltamVotos: 1 },
  ];
}

// Passe de Batalha da demonstração (prêmios genéricos, só para a tela).
export function passeDemo(ligado = false) {
  const virada = new Date();
  virada.setHours(24, 0, 0, 0);
  return {
    ligado,
    contas: [
      { nick: 'Treinador', online: true, nivelOk: true, nivelMin: 10, degrau: 6, dias: 30, jaPegouHoje: false, quebrou: false, vipAtivo: false, vipPendenteHoje: false, pendente: true,
        viradaEm: virada.getTime(), total: 35, ciclos: 1, hoje: { free: ['Beast Ball ×10'], vip: ['Beast Ball ×25'], bau: false, tier: 'incomum' },
        baus: [{ dia: 7, emDias: 1 }, { dia: 14, emDias: 8 }, { dia: 21, emDias: 15 }], premium: false, premiumAte: null, premiumVenceuEm: virada.getTime() - 9 * 86_400_000, premiumAteDia: null },
      { nick: 'Segunda', online: true, nivelOk: true, nivelMin: 10, degrau: 13, dias: 30, jaPegouHoje: true, quebrou: false, vipAtivo: true, vipPendenteHoje: false, pendente: false,
        viradaEm: virada.getTime(), total: 13, ciclos: 0, hoje: { free: ['Capture Boost 1 h'], vip: ['Capture Boost 3 h', 'Shiny Boost 3 h'], bau: false, tier: 'rara' },
        baus: [{ dia: 14, emDias: 1 }, { dia: 21, emDias: 8 }, { dia: 28, emDias: 15 }], premium: true, premiumAte: virada.getTime() + 11 * 86_400_000, premiumVenceuEm: null, premiumAteDia: 25 },
    ],
  };
}

// Histórico da demonstração: números que mudam de um dia para o outro, só para a tela.
export function historicoDemo(dias = 30) {
  const hoje = new Date();
  const lista = [];
  for (let i = dias - 1; i >= 0; i--) {
    const d = new Date(hoje.getTime() - i * 86_400_000);
    const ativo = i % 7 !== 3;
    const f = ativo ? 0.6 + ((i * 37) % 11) / 10 : 0;
    lista.push({ dia: d.toISOString().slice(0, 10), xpTr: Math.round(9_800_000 * f), xpPk: Math.round(9_900_000 * f), ouro: Math.round(740_000 * f), abates: Math.round(7_400 * f), capturas: Math.round(310 * f), shinies: i === 2 ? 1 : 0, ms: Math.round(7.5 * 3_600_000 * f) });
  }
  const soma = (k) => lista.reduce((s, d) => s + d[k], 0);
  const totais = Object.fromEntries(['xpTr', 'xpPk', 'ouro', 'abates', 'capturas', 'shinies', 'ms'].map((k) => [k, soma(k)]));
  const ativos = lista.filter((d) => d.ms > 0).length;
  const agora = Date.now();
  return {
    ok: true, periodo: dias, dias: lista, totais, diasAtivos: ativos,
    mediaPorDia: Object.fromEntries(Object.entries(totais).map(([k, v]) => [k, v / ativos])),
    hunts: [
      { slug: 'viridian-forest', nome: 'Viridian Forest', ms: 41 * 3_600_000, abates: 40_180, xp: 52_700_000, ouro: 3_960_000, dias: 12, abatesH: 980, xpH: 1_285_000, ouroH: 96_600 },
      { slug: 'mt-moon', nome: 'Mt. Moon', ms: 9 * 3_600_000, abates: 7_830, xp: 9_100_000, ouro: 780_000, dias: 4, abatesH: 870, xpH: 1_011_000, ouroH: 86_700 },
    ],
    quedas: [
      { em: agora - 3 * 3_600_000 + 4_000, tipo: 'voltou', ms: 4_000 },
      { em: agora - 3 * 3_600_000, tipo: 'caiu', motivo: 'conexão fechada (1006)' },
      { em: agora - 26 * 3_600_000, tipo: 'aberta-em-outro-lugar', motivo: 'a conta foi aberta no navegador ou em outro aparelho' },
    ],
  };
}

// Ranking dos pokémons da conta na demonstração.
export function rankingDemo() {
  const l = (id, nome, nivel, tipos, hx, xpH, abatesH, ho, ouroH, extra = {}) => ({ id, nome, especie: nome, nivel, shiny: false, tipos, looktypes: [], ativo: false, equipe: false, inicial: false, melhorXp: { slug: hx.toLowerCase().replace(/ /g, '-'), nome: hx, xpH, abatesH, ouroH: ouroH * 0.9, umHit: false }, melhorOuro: { slug: ho.toLowerCase().replace(/ /g, '-'), nome: ho, ouroH }, agora: null, ...extra });
  return {
    ok: true, total: 37, limite: 20,
    linhas: [
      l(1, 'Charizard', 160, ['FIRE', 'FLYING'], 'Kadabra', 9_120_000, 1_180, 'Haunter', 702_000, { equipe: true }),
      l(2, 'Nincada', 150, ['BUG', 'GROUND'], 'Kadabra', 7_542_524, 982, 'Kadabra', 568_260, { ativo: true, equipe: true, agora: { nome: 'Nincada', xpH: 6_323_160 } }),
      l(3, 'Haunter', 140, ['GHOST', 'POISON'], 'Slowpoke', 6_410_000, 905, 'Slowpoke', 498_000, { equipe: true }),
      l(4, 'Machoke', 120, ['FIGHTING'], 'Graveler', 3_980_000, 640, 'Graveler', 330_000),
      l(5, 'Oddish', 40, ['GRASS', 'POISON'], 'Spearow', 610_000, 410, 'Spearow', 58_000, { inicial: true }),
    ],
  };
}

// ---------- Simulador de pokémon (demonstração): fórmulas simples e inventadas, só para ver a tela ----------
const TIME_PODER = [
  { id: 1, nome: 'Nincada', speciesId: 290, level: 150, slot: 0 }, { id: 2, nome: 'Spearow', speciesId: 21, level: 88, slot: 1 },
  { id: 3, nome: 'Oddish', speciesId: 43, level: 1_265, slot: 2, shiny: true }, { id: 4, nome: 'Caterpie', speciesId: 10, level: 320 }, { id: 5, nome: 'Weedle', speciesId: 13, level: 61 },
].map((p) => ({ ...p, quality: 1.42, potencia: 3, ivs: { hp: 20, atk: 18, def: 22, spAtk: 14, spDef: 17, speed: 20 }, refino: { atk: 2 } }));
const especieDemo = (pokeId, name, b, type1, type2 = null) => [pokeId, { pokeId, name, type1, type2, baseHp: b[0], baseAtk: b[1], baseDef: b[2], baseSpAtk: b[3], baseSpDef: b[4], baseSpeed: b[5], attacks: [['Arranhão', 40, 1], ['Golpe médio', 80, 30], ['Golpe forte', 150, 100], ['Golpe final', 600, 600]].map(([n, power, learnLevel], i) => ({ name: n, power, learnLevel, type: i % 2 ? type1 : 'NORMAL', category: i % 2 ? 'SPECIAL' : 'PHYSICAL', cooldownMs: 8_000 + power * 90 })) }];
const ESPECIES_PODER = new Map([
  especieDemo(290, 'Nincada', [31, 45, 90, 30, 30, 40], 'BUG', 'GROUND'), especieDemo(291, 'Ninjask', [61, 90, 45, 50, 50, 160], 'BUG', 'FLYING'),
  especieDemo(21, 'Spearow', [40, 60, 30, 31, 31, 70], 'NORMAL', 'FLYING'), especieDemo(43, 'Oddish', [45, 50, 55, 75, 65, 30], 'GRASS', 'POISON'),
  especieDemo(10, 'Caterpie', [45, 30, 35, 20, 20, 45], 'BUG'), especieDemo(13, 'Weedle', [40, 35, 30, 20, 20, 50], 'BUG', 'POISON'),
]);
const nivelDemo = (n, e) => (n <= 150 ? n : Math.round(150 * (n / 150) ** e));
const modPoderDemo = {
  nota: { notaDePokemon: (p) => Math.min(10, p.quality * 2 + p.potencia * 0.4 + (p.shiny ? 1.5 : 0)), poderDePokemon: (p) => Math.round(p.level * (2 + p.quality + p.potencia / 5)) },
  ginasios: {
    statsNoNivel: (p, e, n) => Object.fromEntries(['hp', 'atk', 'def', 'spAtk', 'spDef', 'speed'].map((k) => [k, Math.round((e[`base${k[0].toUpperCase()}${k.slice(1)}`] + 2 * p.ivs[k] + (p.refino[k] ?? 0)) * (n / 100) * p.quality * (p.shiny ? 2 : 1))])),
    hpDeCombateGinasio: (hp) => hp * 12, nivelNoGinasio: (n) => nivelDemo(n, 0.45), nivelNaGuerra: (n) => nivelDemo(n, 0.2),
    melhorGolpeDoGinasio: (e, n, s, tm) => (tm ? { name: `Z-Move ${tm}`, power: 1800, type: tm, category: 'SPECIAL', cooldownMs: 60_000, tmElemental: true } : e.attacks.filter((a) => a.learnLevel <= n).at(-1)),
    poderNoNivel(p, e, n) { const s = this.statsNoNivel(p, e, n); return Math.max(1, Math.round((n * Math.max(s.atk, s.spAtk) * s.hp * (s.def + s.spDef) * (p.tmElemental ? 3 : 1)) / 1e6)); },
    compararDuelo1v1(a, ea, b, eb) { const [na, nb] = [this.nivelNoGinasio(a.level), this.nivelNoGinasio(b.level)]; const [pa, pb] = [this.poderNoNivel(a, ea, na), this.poderNoNivel(b, eb, nb)]; return { a: { nivel: na, golpe: this.melhorGolpeDoGinasio(ea, na, null, a.tmElemental), ef: 2 }, b: { nivel: nb, golpe: this.melhorGolpeDoGinasio(eb, nb, null, b.tmElemental), ef: 1 }, poderA: pa, poderB: pb, pctA: pa / (pa + pb), pctB: pb / (pa + pb) }; },
  },
};
export const poderListaDemo = () => ({ ok: true, nick: 'Treinador', total: TIME_PODER.length, especies: listaDeEspecies(ESPECIES_PODER), pokemons: TIME_PODER.map((p) => ({ id: p.id, nome: p.nome, nivel: p.level, shiny: !!p.shiny, papel: p.slot === 0 ? 'ativo' : p.slot != null ? 'equipe' : null })) });
export function poderDemo(q = {}) {
  const de = (id) => TIME_PODER.find((p) => String(p.id) === String(id)) ?? null;
  return simular({ bruto: q.id != null ? de(q.id) : null, speciesId: Number(q.speciesId) || null, mudancas: q.mudancas ?? {}, rival: q.rival ? de(q.rival.id) : null, especies: ESPECIES_PODER, mod: modPoderDemo, tabelaTipos: { BUG: {} }, proximas: (id) => (Number(id) === 290 ? [{ speciesId: 291, tipo: 'evolucao' }] : []) });
}

// ---------- Precificador (demonstração): vendas inventadas, contas de verdade ----------
const DIA_DEMO = 86_400_000;
function amostrasDemo(base, { n = 30, notaMedia = 6, inclinacao = 0.35, tendencia = 0, moeda = 'gold', agora = Date.now(), semente = 1, dias = 29 } = {}) {
  let x = semente;
  const r = () => { x = (x * 9301 + 49297) % 233280; return x / 233280; };
  const saida = [];
  for (let i = 0; i < n; i++) {
    const d = r() * dias;
    const nota = Math.round((notaMedia + (r() - 0.5) * 3) * 100) / 100;
    const preco = Math.max(2, Math.round(base * Math.exp(inclinacao * (nota - notaMedia)) * (1 + tendencia * (1 - d / dias)) * (0.85 + r() * 0.3)));
    saida.push({ em: agora - d * DIA_DEMO, preco, moeda, nota, nivel: 80 + Math.round(r() * 120), potencia: 2 });
  }
  return saida;
}
const ESPECIES_DEMO = [
  { speciesId: 149, nome: 'Dragonite', shiny: false, lt: 60149, ouro: [3_000_000, 0.25, 7.5], gemas: [1500, 0.2, 7.5] },
  { speciesId: 448, nome: 'Lucario', shiny: true, lt: 99001, ouro: null, gemas: [900, 0.05, 8] },
  { speciesId: 133, nome: 'Eevee', shiny: false, lt: 60133, ouro: [300_000, -0.2, 5.5], gemas: [40, -0.1, 5.5] },
  { speciesId: 94, nome: 'Gengar', shiny: false, lt: 60094, ouro: [1_400_000, 0, 6.5], gemas: [220, 0.1, 6.5] },
  { speciesId: 291, nome: 'Ninjask', shiny: false, lt: 60291, ouro: [800_000, -0.05, 5], gemas: null, poucas: true },
];
function amostrasDaEspecieDemo(e, agora) {
  const lista = [];
  if (e.ouro) lista.push(...amostrasDemo(e.ouro[0], { tendencia: e.ouro[1], notaMedia: e.ouro[2], moeda: 'gold', agora, semente: e.speciesId, n: e.poucas ? 4 : 34 }));
  if (e.gemas) lista.push(...amostrasDemo(e.gemas[0], { tendencia: e.gemas[1], notaMedia: e.gemas[2], moeda: 'orb', agora, semente: e.speciesId + 7, n: 22 }));
  return lista;
}
export function tendenciasDemo(moeda = 'gold') {
  const m = moeda === 'orb' ? 'orb' : 'gold';
  const agora = Date.now();
  const linhas = ESPECIES_DEMO.map((e) => ({ k: `${e.speciesId}:${e.shiny ? 1 : 0}`, speciesId: e.speciesId, shiny: e.shiny, nome: e.nome, looktypes: [e.lt], lidoEm: agora - 20 * 60_000, cortada: false, ...tendenciaDaEspecie(amostrasDaEspecieDemo(e, agora), { moeda: m, agora }) }))
    .filter((x) => x.vendas > 0).sort((a, b) => b.vendas - a.vendas);
  return { ok: true, moeda: m, linhas, especiesLidas: ESPECIES_DEMO.length, monitor: true };
}
const DISCOS_DEMO = { 'Dragon-Type TM Disk': { gold: 2_500_000, orb: 300 }, 'AoE TM Disk': { gold: 4_000_000, orb: 500 } };
export function precificarDemo(nick = null) {
  const agora = Date.now();
  const meus = [
    { id: 11, especie: 0, nivel: 120, nota: 8.4, potencia: 4, qualidade: 1.42, papel: 'equipe', extras: { zmove: 'Dragon', aoe: true } },
    { id: 12, especie: 1, nivel: 80, nota: 9.05, potencia: 3, qualidade: 1.51, papel: 'ativo', extras: { zmove: null, aoe: false } },
    { id: 13, especie: 2, nivel: 55, nota: 6.2, potencia: 2, qualidade: 1.2, papel: null, extras: { zmove: null, aoe: false }, evolucao: { nome: 'Umbreon', tipo: 'evolucao', lucro: 125_000, pedra: null } },
    { id: 14, especie: 3, nivel: 140, nota: 6.9, potencia: 3, qualidade: 1.3, papel: null, extras: { zmove: null, aoe: true } },
    { id: 15, especie: 4, nivel: 200, nota: 5.5, potencia: 5, qualidade: 1.58, papel: null, extras: { zmove: null, aoe: false }, semPreco: true },
  ];
  const linhas = meus.map((m) => {
    const e = ESPECIES_DEMO[m.especie];
    const extrasValor = valorDosExtras(m.extras, (nome) => DISCOS_DEMO[nome] ?? null);
    const av = m.semPreco ? null : avaliarPokemon({ nota: m.nota, nivel: m.nivel, shiny: e.shiny, extras: m.extras }, amostrasDaEspecieDemo(e, agora));
    const bloco = (b, moeda) => (b ? { ...b, sugestao: sugestaoDeAnuncio(b, moeda), comExtras: extrasValor?.[moeda] != null ? b.valor + extrasValor[moeda] : null } : null);
    return {
      id: m.id, nome: e.nome, speciesId: e.speciesId, shiny: e.shiny, looktypes: [e.lt], nivel: m.nivel, nota: m.nota, potencia: m.potencia, qualidade: m.qualidade,
      extras: m.extras, papel: m.papel, precoLido: !m.semPreco, filaPos: m.semPreco ? 2 : null,
      gold: bloco(av?.gold, 'gold'), orb: bloco(av?.orb, 'orb'), raridade: av?.raridade ?? null, vendas: av?.vendas ?? 0,
      extrasValor, extrasNasVendas: false, evolucao: m.evolucao ?? null,
    };
  });
  linhas.sort((a, b) => (b.gold?.valor ?? -1) - (a.gold?.valor ?? -1) || (b.orb?.valor ?? -1) - (a.orb?.valor ?? -1) || b.nota - a.nota);
  return { ok: true, nick: nick ?? 'Treinador', linhas, total: linhas.length, mostrados: linhas.length, fora: { lendario: 1, inicial: 1, nivel: 14, nota: 22 }, monitor: true, fila: 3 };
}

let compraAutoDemoConfig = null;
export function compraAutoDemo(config = null) {
  const agora = Date.now();
  compraAutoDemoConfig ??= {
    ativo: true, ouroMaxPorDia: 5_000_000, reservaOuro: 2_000_000,
    regras: [
      { id: 'r1', tipo: 'item', itemId: 23, nome: 'Cocoon Stone', nick: 'Treinador', teto: 3500, qtd: 200, ligada: true },
      { id: 'r2', tipo: 'pokemon', shiny: true, p5: false, notaMin: 5, semOutland: true, nick: 'Treinador', teto: 900_000, qtd: 2, ligada: true },
    ],
  };
  if (config) compraAutoDemoConfig = normalizarCompraAuto(config);
  const { catalogo } = mercadoDemo();
  const estados = ['agendada', 'procurando', 'procurando'];
  return {
    ok: true, config: compraAutoDemoConfig, principal: 'Treinador', catalogo,
    regras: compraAutoDemoConfig.regras.map((r, i) => ({ ...r, rotulo: nomeDaRegra(r), comprados: r.id === 'r1' ? 64 : 0, emVoo: 0, preso: r.id === 'r1', contaFora: false, preco: 3200, estado: !r.ligada ? 'pausada' : compraAutoDemoConfig.ativo ? estados[i] ?? 'procurando' : 'desligada' })),
    contas: [{ nick: 'Treinador', ouro: 169_800_000, gastoHoje: 204_800, pedeCodigo: false }, { nick: 'Segunda', ouro: 4_200_000, gastoHoje: 0, pedeCodigo: false }],
    historico: [
      { n: 9, em: agora - 6 * 60_000, nick: 'Treinador', descricao: '64× Cocoon Stone', valor: 204_800, estadoTexto: 'comprada' },
      { n: 8, em: agora - 21 * 60_000, nick: 'Treinador', descricao: 'Shiny Eevee nível 55', valor: 850_000, estadoTexto: 'perdeu no sorteio' },
    ],
  };
}

// Tela do jogo da demonstração (HUB_DEMO_JOGO=1): uma página de mentira no lugar do pokeidle.io, só nas partições dos
// jogos da demonstração. Nada sai para a internet.
const jogosDemo = new WeakSet();
export function jogoDemo(sessao, nick) {
  if (jogosDemo.has(sessao)) return;
  jogosDemo.add(sessao);
  const cor = ['#2f6b46', '#6b4a2f', '#2f4a6b', '#5b2f6b'][['Treinador', 'Reserva1', 'Reserva2', 'Reserva3'].indexOf(nick)] ?? '#444444';
  const pagina = `<!doctype html><meta charset="utf-8"><title>Jogo de mentira</title><style>body{margin:0;font:16px sans-serif;color:#fff;background:repeating-conic-gradient(${cor} 0 25%,#0003 0 50%) 0 0/80px 80px ${cor};height:100vh}header{background:#0008;padding:10px 16px;display:flex;justify-content:space-between}#b{position:absolute;top:45%;width:64px;height:64px;border-radius:50%;background:#ffcb5c}</style><header><b>${nick}</b><span id="w"></span></header><div id="b"></div><script>let x=0;setInterval(()=>{x=(x+7)%(innerWidth-64);b.style.left=x+'px';w.textContent=innerWidth+' x '+innerHeight+' · '+(localStorage.getItem('cfg-ultra')==='1'?'ULTRA':'cena')},50)</script>`;
  sessao.protocol.handle('https', (pedido) => (new URL(pedido.url).host === 'pokeidle.io'
    ? new Response(pagina, { headers: { 'content-type': 'text/html; charset=utf-8' } })
    : new Response('', { status: 404 })));
}
