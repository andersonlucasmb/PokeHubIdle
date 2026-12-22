// Cercado dos arquivos do jogo. As fórmulas que o jogo publica (shared/*.mjs) rodam aqui dentro, num
// motor JavaScript próprio (QuickJS em WebAssembly): sem arquivos, sem rede, sem Node, sem a página e sem a ponte do
// celular. O que entra e sai é só texto (JSON com umas marcas); nenhum objeto do hub fica ao alcance do jogo.
//
// Para o resto do hub nada muda: `mod.taxa.taxaOrbDaVenda(x)` continua sendo uma chamada comum, na hora.
// As espécies do catálogo vão por referência (o número delas), porque o catálogo foi montado lá dentro.

const MEMORIA_MAX = 256 * 1024 * 1024;
const PILHA_MAX = 256 * 1024;
const RESPOSTA_MAX = 16 * 1024 * 1024; // letras de uma resposta (o catálogo vem em partes bem menores)
const PRAZO_CARGA_MS = 20_000; // montar o catálogo inteiro
const PRAZO_CHAMADA_MS = 3_000;
const PARTE_DO_CATALOGO = 200; // espécies por vez
const GUARDADOS_MAX = 64; // resultados grandes (listas, conjuntos) que o hub devolve depois numa outra chamada
const MEMORIA_DE_CONTAS_MAX = 20_000;

// Contas sem data, sem sorteio e sem estado: mesma entrada, mesmo número. São as que o "Onde caçar" repete milhares
// de vezes, então o resultado fica guardado do lado de cá.
const REPETIVEIS = new Set([
  'tipos.efetividade', 'cooldown.cooldownGolpeComSpeed', 'recompensa.xpPorDerrota', 'recompensa.ouroPorDerrotaHunt',
  'capturaDegrau.fatorDeCaptura', 'capturaDegrau.capturaPeloDegrau', 'nota.notaDePokemon', 'nota.multDeNascenca',
  'mistico.ehLendarioOuMitico', 'outland.isOutlandPokeId', 'megas.isMegaPokeId', 'taxa.taxaOrbDaVenda',
]);

/**
 * Tradutor de valores ↔ JSON, igual dos dois lados (o texto desta função também roda dentro do cercado).
 * Listas viram ['a', ...]; as outras marcas são listas com outra letra. `refDe(objeto)` devolve a marca pronta de um
 * objeto que o outro lado já tem, e `daRef(marca)` faz o caminho de volta.
 */
function criarTradutor(refDe, daRef) {
  const ida = (v, fundo) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? v : ['n', Object.is(v, -0) ? '-0' : String(v)];
    if (v === undefined || typeof v === 'symbol') return ['u'];
    if (typeof v === 'bigint') return ['b', String(v)];
    if (typeof v === 'function') return ['f'];
    if (fundo > 60) throw new Error('dado fundo demais');
    const ref = refDe(v);
    if (ref) return ref;
    if (Array.isArray(v)) { const r = ['a']; for (let i = 0; i < v.length; i++) r.push(ida(v[i], fundo + 1)); return r; }
    if (v instanceof Map) return ['m', [...v].map(([k, x]) => [ida(k, fundo + 1), ida(x, fundo + 1)])];
    if (v instanceof Set) return ['s', [...v].map((x) => ida(x, fundo + 1))];
    if (v instanceof Date) return ['d', v.getTime()];
    if (v instanceof RegExp) return ['r', v.source, v.flags];
    const o = {};
    for (const k of Object.keys(v)) if (k !== '__proto__') o[k] = ida(v[k], fundo + 1);
    return o;
  };
  const volta = (j) => {
    if (j === null || typeof j !== 'object') return j;
    if (Array.isArray(j)) {
      switch (j[0]) {
        case 'a': { const r = []; for (let i = 1; i < j.length; i++) r.push(volta(j[i])); return r; }
        case 'n': return Number(j[1]);
        case 'u': return undefined;
        case 'b': return BigInt(j[1]);
        case 'm': return new Map(j[1].map(([k, x]) => [volta(k), volta(x)]));
        case 's': return new Set(j[1].map(volta));
        case 'd': return new Date(j[1]);
        default: return daRef(j);
      }
    }
    const o = {};
    for (const k of Object.keys(j)) if (k !== '__proto__') o[k] = volta(j[k]);
    return o;
  };
  return { ida: (v) => ida(v, 0), volta };
}

/** O catálogo de espécies na ordem em que o cliente do jogo monta (golpes, bases, megas). Roda dentro do cercado. */
export function montarCatalogo(mod, fontes) {
  const lista = [];
  for (const k of ['cr', 'novos', 'outlandNovos', 'formas']) lista.push(...(fontes[k]?.creatures ?? []));
  mod.outland?.aplicarRemapOutlandLista?.(lista);
  for (const o of fontes.overrides?.overrides ?? []) {
    const c = lista.find((x) => x.pokeId === o.pokeId);
    if (!c) continue;
    for (const k of ['baseHp', 'baseAtk', 'baseDef', 'baseSpAtk', 'baseSpDef', 'baseSpeed']) if (typeof o[k] === 'number') c[k] = o[k];
    if (Array.isArray(o.attacks)) c.attacks = o.attacks.map((a) => ({ ...a }));
  }
  const porId = (id) => lista.filter((c) => c.pokeId === id);
  mod.ajustes?.aplicarAjustesTipos?.(porId);
  mod.planilhas?.aplicarGolpesDasPlanilhas?.(porId);
  mod.baseOutland?.herdarBaseOutland?.(lista);
  mod.evolucoes?.aplicarCadeiasTruncadas?.(lista);
  mod.evolucoes?.normalizarEvolveLevel600?.(lista);
  mod.ajustes?.aplicarAjustesHuntLevel?.((id) => lista.find((c) => c.pokeId === id));
  const especies = new Map();
  for (const c of lista) {
    if (mod.outland?.isEspelhoFantasmaPokeId?.(c.pokeId)) continue;
    mod.especiais?.injetarGolpesEspeciais?.(c);
    especies.set(c.pokeId, c);
  }
  mod.golpesOrre?.herdarGolpesOrre?.(lista);
  // Depois dos golpes, como no cliente: níveis de evolução e, por último, o teto de captura de cada espécie.
  mod.evolucoes?.aplicarEvolucoesEntreGeracoes?.(lista);
  mod.ramificadas?.alinharNivelPadraoRamificado?.(lista);
  mod.evolucoes?.corrigirNiveisDeEvolucao?.(lista);
  mod.tetoCaptura?.aplicarTetoDeCaptura?.(lista, (id) => especies.get(id));
  for (const mega of mod.megas?.criarEspeciesMega?.(lista) ?? []) especies.set(mega.pokeId, mega);
  return especies;
}

// O que roda dentro do cercado antes de qualquer arquivo do jogo. Depois de pronto, as peças ficam só nesta função:
// o jogo não alcança nada além de `console` mudo.
function preparar(criarTradutor, montarCatalogo, GUARDADOS_MAX, RESPOSTA_MAX) {
  const mod = {};
  let fontes = {};
  let prontas = [];
  let especies = new Map();
  let idDe = new WeakMap();
  const guardados = new Map();
  let ultimo = 0;
  const buscar = (id) => especies.get(id) ?? especies.get(Number(id));
  const { parse, stringify } = JSON;
  const t = criarTradutor(
    (o) => (idDe.has(o) ? ['e', idDe.get(o)] : null),
    (j) => {
      if (j[0] === 'e') return especies.get(j[1]);
      if (j[0] === 'f') return buscar; // a única função que o hub passa é "ache a espécie pelo número"
      if (j[0] === 'c') return mod[j[1]]?.[j[2]];
      if (j[0] === 'r') return new RegExp(j[1], j[2]);
      if (j[0] === 'h' && guardados.has(j[1])) return guardados.get(j[1]);
      throw new Error('referência perdida');
    },
  );
  const puro = (v, fundo) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return true;
    if (typeof v === 'number') return Number.isFinite(v);
    if (typeof v !== 'object' || fundo > 20) return false;
    const base = Object.getPrototypeOf(v);
    if (Array.isArray(v) ? base !== Array.prototype : base !== Object.prototype) return false;
    for (const k of Object.keys(v)) if (!puro(v[k], fundo + 1)) return false;
    return true;
  };
  const responder = (fn) => {
    try {
      const texto = stringify(fn());
      if (texto.length > RESPOSTA_MAX) throw new Error('resposta grande demais');
      return texto;
    } catch (e) { return stringify({ erro: String(e?.message ?? e).slice(0, 300) }); }
  };
  return {
    registrar: (chave, ns) => { mod[chave] = ns; return stringify(Object.keys(ns).map((k) => [k, typeof ns[k] === 'function'])); },
    // Em partes, para o hub respirar entre uma e outra: cada catálogo, a montagem, e as espécies aos poucos.
    fonte: (k, texto) => responder(() => { fontes[k] = parse(texto); return { ok: true }; }),
    montar: () => responder(() => {
      prontas = [...montarCatalogo(mod, fontes)];
      fontes = {};
      return { ok: prontas.length };
    }),
    // Antes de virarem referência. Quase toda espécie é JSON puro: vai como texto pronto.
    parte: (de, ate) => responder(() => ({ ok: prontas.slice(Number(de), Number(ate)).map(([id, e]) => [t.ida(id), puro(e, 0) ? stringify(e) : t.ida(e)]) })),
    usar: () => responder(() => {
      especies = new Map(prontas);
      idDe = new WeakMap(prontas.map(([id, e]) => [e, id]));
      prontas = [];
      return { ok: true };
    }),
    ler: (chave, nome) => responder(() => ({ ok: t.ida(mod[chave]?.[nome]) })),
    testar: (chave, nome, texto) => responder(() => ({ ok: mod[chave][nome].test(texto) === true })),
    chamar: (chave, nome, args) => responder(() => {
      const f = mod[chave]?.[nome];
      if (typeof f !== 'function') throw new Error(`${chave}.${nome} não é função`);
      const r = f(...parse(args).map(t.volta));
      const ok = t.ida(r);
      if (r === null || typeof r !== 'object' || idDe.has(r)) return { ok };
      guardados.set(++ultimo, r);
      if (guardados.size > GUARDADOS_MAX) guardados.delete(guardados.keys().next().value);
      return { ok, h: ultimo };
    }),
  };
}

const semPonto = (p) => p.replace(/^\/+/, '');

/**
 * Monta o cercado.
 *  novoMotor: () => Promise<QuickJSWASMModule> (cada plataforma tem o seu jeito de carregar)
 *  textos: Map caminho no site → texto já conferido, com tudo que os módulos importam
 *  modulos: [[chave, caminho, opcional]]
 *  fontes: { cr: texto JSON, novos: … } (os catálogos)
 * Devolve { mod, especies, falhas: [{ chave, erro }], fechar() }.
 */
export async function criarCercado({ novoMotor, textos, modulos, fontes }) {
  const motor = await novoMotor();
  const rt = motor.newRuntime();
  rt.setMemoryLimit(MEMORIA_MAX);
  rt.setMaxStackSize(PILHA_MAX); // recursão sem fim vira erro comum, em vez de derrubar o motor
  let prazo = 0;
  rt.setInterruptHandler(() => Date.now() > prazo);
  rt.setModuleLoader(
    (nome) => textos.get(nome) ?? { error: new Error(`arquivo não carregado: ${nome}`) },
    (base, pedido) => {
      // Só caminho relativo ou da raiz do site; endereço de fora ou nome de pacote não existe aqui dentro.
      if (!/^\.{0,2}\//.test(pedido)) return { error: new Error(`importação recusada: ${pedido}`) };
      return semPonto(new URL(pedido, `https://jogo.invalid/${base}`).pathname);
    },
  );
  const vm = rt.newContext();
  const f = {};
  let fechado = false;
  const fechar = () => {
    if (fechado) return;
    fechado = true;
    // Um arquivo que estragou a carga pode deixar restos: o erro que importa é o da carga, não o da limpeza.
    try { for (const h of Object.values(f)) h.dispose(); vm.dispose(); rt.dispose(); } catch { /* fica para o coletor */ }
  };
  try { return await carregar(); } catch (e) { fechar(); throw e; }

  async function carregar() {
  const comPrazo = (ms, fn) => { prazo = Date.now() + ms; try { return fn(); } finally { prazo = 0; } };
  const erroDe = (h) => { const e = vm.dump(h); h.dispose(); return new Error(String(e?.message ?? e).slice(0, 300)); };
  const rodar = (codigo, arquivo, tipo) => { const r = vm.evalCode(codigo, arquivo, { type: tipo }); if (r.error) throw erroDe(r.error); return r.value; };
  const chamarFuncao = (h, args, ms = PRAZO_CHAMADA_MS) => comPrazo(ms, () => {
    const meus = [];
    try {
      const hs = args.map((x) => { if (typeof x !== 'string') return x; const n = vm.newString(x); meus.push(n); return n; });
      const r = vm.callFunction(h, vm.undefined, ...hs);
      if (r.error) throw erroDe(r.error);
      meus.push(r.value);
      return vm.getString(r.value);
    } finally { for (const x of meus) x.dispose(); }
  });

  const pecas = comPrazo(PRAZO_CARGA_MS, () => {
    rodar("globalThis.console = Object.freeze({ log() {}, info() {}, warn() {}, error() {}, debug() {} });", 'cercado.js', 'global').dispose();
    return rodar(`(${preparar.toString()})(${criarTradutor.toString()}, ${montarCatalogo.toString()}, ${GUARDADOS_MAX}, ${RESPOSTA_MAX})`, 'cercado.js', 'global');
  });
  for (const n of ['registrar', 'fonte', 'montar', 'parte', 'usar', 'ler', 'testar', 'chamar']) f[n] = vm.getProp(pecas, n);
  pecas.dispose();

  // Carrega cada módulo e anota o que ele exporta.
  const exportados = new Map();
  const falhas = [];
  for (const [chave, caminho] of modulos) {
    if (!textos.has(caminho)) continue;
    const meus = [];
    const meu = (h) => { meus.push(h); return h; };
    try {
      const ns = comPrazo(PRAZO_CARGA_MS, () => {
        const h = meu(rodar(`import * as tudo from ${JSON.stringify(`/${caminho}`)}; export const cercadoTudo = tudo;`, `entrada-${chave}.mjs`, 'module'));
        const estado = vm.getPromiseState(h);
        if (estado.type === 'rejected') throw erroDe(estado.error);
        if (estado.type === 'pending') throw new Error('o módulo espera algo que não existe aqui');
        return meu(vm.getProp(estado.notAPromise ? h : meu(estado.value), 'cercadoTudo'));
      });
      const lista = JSON.parse(chamarFuncao(f.registrar, [chave, ns]));
      if (!Array.isArray(lista) || !lista.every((x) => Array.isArray(x) && typeof x[0] === 'string')) throw new Error('lista de funções num formato inesperado');
      exportados.set(chave, lista);
    } catch (e) {
      falhas.push({ chave, erro: e.message });
    } finally { for (const h of meus) h.dispose(); }
  }

  // ---------- o lado de cá ----------
  const especies = new Map();
  const marcaDe = new WeakMap(); // objeto do lado de cá → marca do que o cercado já tem
  const t = criarTradutor(
    (o) => { const m = marcaDe.get(o); return m && (m[0] !== 'h' || m[1] > ultimoGuardado - GUARDADOS_MAX) ? m : null; },
    (j) => (j[0] === 'e' ? especies.get(j[1]) : undefined), // função ou marca desconhecida: nada
  );
  let ultimoGuardado = 0;
  const abrir = (texto) => { const r = JSON.parse(texto); if (r.erro !== undefined) throw new Error(r.erro); return r; };
  const contas = new Map();
  const chamar = (chave, nome, args) => {
    if (fechado) throw new Error('os dados do jogo foram trocados');
    const texto = JSON.stringify(args.map(t.ida));
    const repetivel = REPETIVEIS.has(`${chave}.${nome}`);
    const k = repetivel ? `${chave}.${nome}${texto}` : null;
    if (k !== null && contas.has(k)) return contas.get(k);
    const r = abrir(chamarFuncao(f.chamar, [chave, nome, texto]));
    const v = t.volta(r.ok);
    if (r.h) { ultimoGuardado = r.h; if (v && typeof v === 'object') marcaDe.set(v, ['h', r.h]); }
    if (k !== null && (v === null || typeof v !== 'object')) { if (contas.size >= MEMORIA_DE_CONTAS_MAX) contas.clear(); contas.set(k, v); }
    return v;
  };
  const mod = {};
  for (const [chave, lista] of exportados) {
    const m = {};
    for (const [nome, ehFuncao] of lista) {
      if (ehFuncao) { m[nome] = (...args) => chamar(chave, nome, args); continue; }
      // Constante: lida só quando alguém usa (há tabelas grandes que o hub nunca olha).
      let lido = false;
      let valor;
      Object.defineProperty(m, nome, {
        enumerable: true,
        get() {
          if (!lido) {
            const lida = abrir(chamarFuncao(f.ler, [chave, nome])).ok;
            // Expressão regular do jogo é testada lá dentro, com prazo: aqui ela poderia prender o hub.
            valor = Array.isArray(lida) && lida[0] === 'r'
              ? Object.freeze({ test: (x) => abrir(chamarFuncao(f.testar, [chave, nome, String(x)])).ok === true })
              : t.volta(lida);
            if (valor && typeof valor === 'object' && !marcaDe.has(valor)) marcaDe.set(valor, ['c', chave, nome]);
            lido = true;
          }
          return valor;
        },
      });
    }
    mod[chave] = Object.freeze(m);
  }
  const respirar = () => new Promise((ok) => setTimeout(ok, 0));
  try {
    for (const [k, texto] of Object.entries(fontes)) {
      if (texto == null) continue;
      abrir(chamarFuncao(f.fonte, [k, texto], PRAZO_CARGA_MS));
      await respirar();
    }
    const total = abrir(chamarFuncao(f.montar, [], PRAZO_CARGA_MS)).ok;
    if (!Number.isInteger(total)) throw new Error('veio num formato inesperado');
    for (let de = 0; de < total; de += PARTE_DO_CATALOGO) {
      await respirar();
      const parte = abrir(chamarFuncao(f.parte, [String(de), String(de + PARTE_DO_CATALOGO)], PRAZO_CARGA_MS)).ok;
      if (!Array.isArray(parte)) throw new Error('veio num formato inesperado');
      for (const [id, e] of parte) {
        const objeto = typeof e === 'string' ? JSON.parse(e) : t.volta(e);
        const chaveDaEspecie = t.volta(id);
        especies.set(chaveDaEspecie, objeto);
        marcaDe.set(objeto, ['e', chaveDaEspecie]);
      }
    }
    abrir(chamarFuncao(f.usar, []));
  } catch (e) { throw new Error(`catálogo do jogo: ${e.message}`); }
  return { mod, especies, falhas, fechar };
  }
}
