// Simulador de status e poder: quanto um pokémon vale em qualquer nível, na caça (PvE), no ginásio e PvP ranqueado e na
// Guerra de Guildas, com os valores que você quiser. As contas são as do próprio jogo (shared/ginasios.mjs e
// shared/nota-pokemon.mjs), chamadas no cercado: aqui só se monta a pergunta e se organiza a resposta.
// Sem Electron e sem rede, para dar para testar. Só leitura: nada aqui manda comando para o jogo.

export const STATS = ['hp', 'atk', 'def', 'spAtk', 'spDef', 'speed'];
export const REFINAVEIS = ['hp', 'atk', 'def', 'spAtk', 'spDef']; // o jogo não refina Velocidade
export const LIMITES = Object.freeze({ nivel: [1, 20_000], iv: [1, 32], qualidade: [0.8, 1.8], potencia: [1, 5], refino: [0, 9_999] });
export const TIPOS = ['NORMAL', 'FIRE', 'WATER', 'GRASS', 'ELECTRIC', 'ICE', 'FIGHTING', 'POISON', 'GROUND', 'FLYING', 'PSYCHIC', 'BUG', 'ROCK', 'GHOST', 'DRAGON', 'DARK', 'STEEL', 'FAIRY'];
const MARCOS = [50, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000, 7500, 10_000];

const entre = (v, [min, max], padrao) => { const n = Number(v); return v == null || v === '' || !Number.isFinite(n) ? padrao : Math.min(max, Math.max(min, n)); };
const inteiro = (v, faixa, padrao) => Math.floor(entre(v, faixa, padrao));
const tiposDe = (esp) => [esp?.type1, esp?.type2].filter(Boolean);

/** Só os campos que entram na conta, sempre dentro dos limites do jogo. Serve para o pokémon da conta e para o simulado. */
export function fichaLimpa(p = {}, base = null) {
  const de = (k) => (p[k] !== undefined ? p[k] : base?.[k]);
  const ivs = {};
  for (const k of STATS) ivs[k] = inteiro(p.ivs?.[k] ?? base?.ivs?.[k], LIMITES.iv, 16);
  const refino = {};
  for (const k of REFINAVEIS) refino[k] = inteiro(p.refino?.[k] ?? base?.refino?.[k], LIMITES.refino, 0);
  const tm = String(de('tmElemental') ?? '').toUpperCase();
  return {
    speciesId: Number(de('speciesId')) || null,
    level: inteiro(de('level'), LIMITES.nivel, 1),
    ivs, refino,
    quality: Math.round(entre(de('quality'), LIMITES.qualidade, 1) * 1000) / 1000,
    potencia: Math.round(entre(de('potencia'), LIMITES.potencia, 1)),
    shiny: !!de('shiny'),
    tmElemental: TIPOS.includes(tm) ? tm : null,
    tmFisico: de('tmFisico') === true,
    zmoveInicial: de('zmoveInicial') === true,
    desmoralizado: de('desmoralizado') === true,
  };
}

/** As funções do jogo que a conta usa; sem elas (arquivo que não carregou), não dá para simular. */
export const temAsFormulas = (mod) => ['statsNoNivel', 'poderNoNivel', 'nivelNoGinasio', 'nivelNaGuerra', 'melhorGolpeDoGinasio', 'hpDeCombateGinasio'].every((f) => typeof mod?.ginasios?.[f] === 'function')
  && typeof mod?.nota?.poderDePokemon === 'function' && typeof mod?.nota?.notaDePokemon === 'function';

const golpeResumo = (g) => (g ? { nome: g.name ?? 'Investida', tipo: g.type ?? null, poder: Number(g.power) || 0, recargaS: (Number(g.cooldownMs) || 0) / 1000, categoria: g.category === 'SPECIAL' ? 'especial' : 'fisico', zmove: !!g.tmElemental } : null);

/** Um modo de jogo: o nível que conta, os status nesse nível, a vida em combate, o poder e o melhor golpe. */
function noModo(pk, esp, nivel, pvp, mod) {
  const g = mod.ginasios;
  const stats = g.statsNoNivel(pk, esp, nivel);
  if (!stats) return null;
  return {
    nivel, stats, vida: g.hpDeCombateGinasio(stats.hp),
    poder: g.poderNoNivel(pk, esp, nivel, { pvp }),
    golpe: golpeResumo(g.melhorGolpeDoGinasio(esp, nivel, stats, pk.tmElemental, pk.tmFisico, { pvp, inicial: pk.zmoveInicial })),
  };
}

/** Tudo de um pokémon no nível dele. */
export function calcular(pk, esp, mod) {
  const g = mod.ginasios;
  return {
    nome: esp.name, speciesId: Number(esp.pokeId), tipos: tiposDe(esp), nivel: pk.level,
    nota: mod.nota.notaDePokemon(pk, esp),
    poderDoCartao: mod.nota.poderDePokemon(pk, esp),
    pve: noModo(pk, esp, pk.level, false, mod),
    ginasio: noModo(pk, esp, g.nivelNoGinasio(pk.level), true, mod),
    guerra: noModo(pk, esp, g.nivelNaGuerra(pk.level), true, mod),
  };
}

/** Os níveis da tabela: os marcos em volta do nível simulado, com ele no meio. */
export function niveisDaTabela(nivel, quantos = 9) {
  const todos = [...new Set([...MARCOS, nivel])].sort((a, b) => a - b);
  const i = todos.indexOf(nivel);
  const de = Math.max(0, Math.min(i - Math.floor(quantos / 2), todos.length - quantos));
  return todos.slice(de, de + quantos);
}

/** Poder em cada nível (as três contas do jogo), para ver quanto rende subir. */
export function porNivel(pk, esp, mod, niveis = niveisDaTabela(pk.level)) {
  const g = mod.ginasios;
  return niveis.map((nivel) => {
    const p = { ...pk, level: nivel };
    const [ng, nw] = [g.nivelNoGinasio(nivel), g.nivelNaGuerra(nivel)];
    const s = g.statsNoNivel(p, esp, nivel);
    return {
      nivel, atual: nivel === pk.level, vida: g.hpDeCombateGinasio(s.hp), stats: s,
      poderDoCartao: mod.nota.poderDePokemon(p, esp),
      pve: g.poderNoNivel(p, esp, nivel, { pvp: false }),
      nivelGinasio: ng, ginasio: g.poderNoNivel(p, esp, ng, { pvp: true }),
      nivelGuerra: nw, guerra: g.poderNoNivel(p, esp, nw, { pvp: true }),
    };
  });
}

/** Os golpes da espécie: em que nível aprende, a força e a recarga já com a Velocidade. */
export function golpesDaEspecie(pk, esp, mod) {
  const recarga = (ms) => (typeof mod.cooldown?.cooldownGolpeComSpeed === 'function' ? mod.cooldown.cooldownGolpeComSpeed(ms, esp.baseSpeed, pk.ivs.speed) : Number(ms) || 0) / 1000;
  return (Array.isArray(esp.attacks) ? esp.attacks : [])
    .map((a) => ({ nome: a.name, tipo: a.type, poder: Number(a.power) || 0, recargaS: recarga(a.cooldownMs), categoria: a.category === 'SPECIAL' ? 'especial' : 'fisico', nivel: Number(a.learnLevel) || 1, tem: (Number(a.learnLevel) || 1) <= pk.level, mesmoTipo: tiposDe(esp).includes(a.type) }))
    .sort((a, b) => a.nivel - b.nivel || b.poder - a.poder);
}

const razao = (a, b) => (b > 0 ? a / b - 1 : null);
const tresPoderes = (pk, esp, mod) => {
  const g = mod.ginasios;
  return { pve: g.poderNoNivel(pk, esp, pk.level, { pvp: false }), ginasio: g.poderNoNivel(pk, esp, g.nivelNoGinasio(pk.level), { pvp: true }), guerra: g.poderNoNivel(pk, esp, g.nivelNaGuerra(pk.level), { pvp: true }) };
};

/**
 * O que dá para melhorar neste pokémon e quanto o poder sobe em cada modo: nível, refino, Z-Move e evoluir. IV,
 * qualidade, potência e shiny vêm de nascença, por isso não entram. `destinos`: [{ esp, tipo }] (evoluções e Megas).
 */
export function oQueRende(pk, esp, mod, destinos = []) {
  const antes = tresPoderes(pk, esp, mod);
  const ops = [];
  const por = (chave, dados, novo, espNova = esp) => {
    const d = tresPoderes(novo, espNova, mod);
    ops.push({ chave, ...dados, pve: razao(d.pve, antes.pve), ginasio: razao(d.ginasio, antes.ginasio), guerra: razao(d.guerra, antes.guerra) });
  };
  for (const n of [100, 500]) if (pk.level + n <= LIMITES.nivel[1]) por('nivel', { n }, { ...pk, level: pk.level + n });
  for (const k of REFINAVEIS) if (pk.refino[k] + 10 <= LIMITES.refino[1]) por('refino', { stat: k, n: 10 }, { ...pk, refino: { ...pk.refino, [k]: pk.refino[k] + 10 } });
  if (!pk.tmElemental) {
    const fisico = (esp.baseAtk ?? 0) + pk.refino.atk >= (esp.baseSpAtk ?? 0) + pk.refino.spAtk;
    por('zmove', { tipo: esp.type1, fisico }, { ...pk, tmElemental: esp.type1, tmFisico: fisico });
  }
  for (const d of destinos) if (d?.esp) por('forma', { nome: d.esp.name, tipo: d.tipo }, { ...pk, speciesId: Number(d.esp.pokeId) }, d.esp);
  const total = (o) => (o.pve ?? 0) + (o.ginasio ?? 0) + (o.guerra ?? 0);
  // Refinar um status que não muda o poder (o ataque que o golpe não usa) só ocuparia lugar.
  return ops.filter((o) => o.chave !== 'refino' || total(o) > 0.0005).sort((a, b) => total(b) - total(a));
}

/** A conta bate com o que o jogo mostra? Compara os status e o poder que o jogo mandou com os calculados. null = nada para comparar. */
export function confere(bruto, pk, esp, mod) {
  const doJogo = STATS.filter((k) => Number.isFinite(Number(bruto?.stats?.[k])));
  const temPoder = Number(bruto?.poder) > 0;
  if (!doJogo.length && !temPoder) return null;
  const s = mod.ginasios.statsNoNivel(pk, esp, pk.level);
  const perto = (a, b) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * 0.005);
  if (doJogo.some((k) => !perto(s[k], Number(bruto.stats[k])))) return false;
  return temPoder ? perto(mod.nota.poderDePokemon(pk, esp), Number(bruto.poder)) : true;
}

/** Duelo de 1 contra 1 no ginásio, pela conta do próprio jogo: chance de cada um e o golpe que cada um usaria. */
export function duelo(a, espA, b, espB, mod, tabelaTipos = null) {
  if (typeof mod?.ginasios?.compararDuelo1v1 !== 'function') return null;
  const r = mod.ginasios.compararDuelo1v1(a, espA, b, espB, { tabelaTipos });
  if (!r) return null;
  const lado = (m, poder, pct) => ({ poder, pct, nivel: m.nivel, golpe: golpeResumo(m.golpe), vantagem: Number.isFinite(m.ef) ? m.ef : null });
  return { voce: lado(r.a, r.poderA, r.pctA), rival: { nome: espB.name, ...lado(r.b, r.poderB, r.pctB) }, comTipos: !!(tabelaTipos && Object.keys(tabelaTipos).length) };
}

/** Evoluções e Megas a partir de uma espécie, em ordem, sem repetir. `proximas(id)`: [{ speciesId, tipo }] de um passo. */
export function formasSeguintes(speciesId, proximas, max = 24) {
  const vistas = new Set([Number(speciesId)]);
  const fila = [Number(speciesId)];
  const saida = [];
  while (fila.length && saida.length < max) {
    for (const d of proximas(fila.shift()) ?? []) {
      const id = Number(d.speciesId);
      if (!id || vistas.has(id)) continue;
      vistas.add(id);
      saida.push({ speciesId: id, tipo: d.tipo });
      if (d.tipo !== 'mega') fila.push(id);
    }
  }
  return saida;
}

/** Nome para a lista de espécies: as que repetem o nome (Outland, Orre) levam o que as diferencia. */
export function listaDeEspecies(especies) {
  const vezes = new Map();
  for (const e of especies.values()) vezes.set(e.name, (vezes.get(e.name) ?? 0) + 1);
  const sobra = (id) => ((id >= 2001 && id <= 2059) || (id >= 10501 && id <= 10548) ? 'Outland' : id >= 13000 && id < 14000 ? 'Orre' : `nº ${id}`);
  const usados = new Set();
  return [...especies.values()].filter((e) => e?.name && Number(e.pokeId) > 0).map((e) => {
    const id = Number(e.pokeId);
    let nome = vezes.get(e.name) > 1 && usados.has(e.name) ? `${e.name} (${sobra(id)})` : e.name;
    if (usados.has(nome)) nome = `${e.name} (nº ${id})`;
    usados.add(nome);
    return { id, nome };
  }).sort((a, b) => a.nome.localeCompare(b.nome));
}

/**
 * A resposta inteira da tela. `bruto`: o pokémon da conta como o jogo mandou (ou null, espécie livre). `mudancas`: o que a
 * pessoa mexeu. `rival`: outro pokémon bruto (ou null). `proximas`: ver formasSeguintes.
 */
export function simular({ bruto = null, speciesId = null, mudancas = {}, rival = null, especies, mod, proximas = () => [], tabelaTipos = null }) {
  if (!temAsFormulas(mod)) return { ok: false, erro: 'As fórmulas de poder do jogo não carregaram. Tente de novo em alguns minutos.' };
  const inicio = bruto ?? { speciesId, level: 100, quality: 1.2, potencia: 1 };
  const base = fichaLimpa(inicio);
  const espBase = especies.get(base.speciesId);
  if (!espBase) return { ok: false, erro: 'Essa espécie não está no catálogo do jogo.' };
  const formas = formasSeguintes(base.speciesId, proximas).filter((f) => especies.has(f.speciesId));
  const pk = fichaLimpa(mudancas ?? {}, base);
  // A forma simulada só pode ser a de agora ou uma das seguintes.
  if (pk.speciesId !== base.speciesId && !formas.some((f) => f.speciesId === pk.speciesId)) pk.speciesId = base.speciesId;
  const esp = especies.get(pk.speciesId);
  const seguintes = (proximas(pk.speciesId) ?? []).map((d) => ({ esp: especies.get(Number(d.speciesId)), tipo: d.tipo })).filter((d) => d.esp);
  let contra = null;
  if (rival) {
    const r = fichaLimpa(rival);
    const espR = especies.get(r.speciesId);
    if (espR) contra = duelo(pk, esp, r, espR, mod, tabelaTipos);
  }
  return {
    ok: true, base, ficha: pk,
    mudou: JSON.stringify(base) !== JSON.stringify(pk),
    confere: bruto ? confere(bruto, base, espBase, mod) : null,
    antes: calcular(base, espBase, mod), depois: calcular(pk, esp, mod),
    formas: [{ speciesId: base.speciesId, nome: espBase.name, tipo: 'agora' }, ...formas.map((f) => ({ ...f, nome: especies.get(f.speciesId).name }))],
    niveis: porNivel(pk, esp, mod), golpes: golpesDaEspecie(pk, esp, mod), rende: oQueRende(pk, esp, mod, seguintes), duelo: contra,
  };
}
