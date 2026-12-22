// Venda automática ao NPC: pokémon parados no Depot (a lista do Market → Vender do jogo) são vendidos ao NPC,
// um por vez, com o mesmo pedido do botão "Vender" do card ({ t: 'shop.sellPokemon', pokemonId }).
// Desligada por padrão. Nunca usa o "Vender todo o Depot" e nunca vende:
//  - quem está na equipe, o ativo, o inicial, quem está na Coleção ou segura item (XP Share etc.);
//  - os "especiais" que o próprio jogo pede confirmação para vender (shared/venda-especiais.mjs):
//    shiny, lendário/mítico, Mega, nível acima de 100, P5, TM elemental ou em área e refino;
//  - nota (N= da Calculadora) igual ou acima do limite escolhido (padrão 3,5: abaixo disso o pokémon
//    nem pode ser anunciado no Mercado da Comunidade).

export const NOTA_LIMITE_PADRAO = 3.5;
const NIVEL_ESPECIAL = 100;

// Lendários e míticos pelo número da Pokédex: segunda barreira, para não depender só do arquivo do jogo.
const LENDARIOS = [[144, 146], [150, 151], [243, 245], [249, 251], [377, 386], [480, 494], [638, 649], [716, 721], [772, 773], [785, 809], [888, 898], [905, 905], [1001, 1004], [1007, 1010], [1014, 1017], [1020, 1025]];
const lendarioPelaPokedex = (id) => LENDARIOS.some(([de, ate]) => id >= de && id <= ate);

// As regras que o hub confere sozinho, sem o arquivo do jogo.
function motivosDoHub(pk) {
  const m = [];
  const id = Number(pk?.speciesId);
  if (pk?.shiny) m.push('shiny');
  if (lendarioPelaPokedex(id)) m.push('lendario');
  if ((id >= 3000 && id < 4000) || (id >= 9000 && id < 10000)) m.push('mega');
  if (Number(pk?.level) > NIVEL_ESPECIAL) m.push('nivel');
  if (Number(pk?.potencia) === 5) m.push('p5');
  if (pk?.tmElemental ?? pk?.tm_elemental) m.push('zmove');
  const aoe = pk?.tmAoe ?? pk?.tm_aoe;
  if (aoe === true || aoe === 'true' || aoe === 1) m.push('aoe');
  if (Number(pk?.refinoTotal) > 0 || (pk?.refino && Object.values(pk.refino).some((v) => Number(v) > 0))) m.push('refino');
  return m;
}

/**
 * Motivos de "especial" (o jogo pede confirmação para vender). As regras do hub valem sempre; as do arquivo do jogo só
 * acrescentam motivo: a venda não se desfaz.
 */
export function motivosEspecial(pk, mod = null) {
  const m = motivosDoHub(pk);
  if (mod?.mistico?.ehLendarioOuMitico?.(Number(pk?.speciesId))) m.push('lendario');
  const especiais = mod?.vendaEspeciais ?? mod?.especiais;
  if (typeof especiais?.motivosEspecial === 'function') {
    try { for (const x of especiais.motivosEspecial(pk)) if (typeof x?.motivo === 'string') m.push(x.motivo); } catch { m.push('erro'); }
  }
  return [...new Set(m)];
}

/**
 * Quem pode ser vendido agora: Depot, fora da Coleção, sem especial, nota abaixo do limite.
 * `nota(pk)` devolve a nota N= (ou null quando não dá para calcular: aí não vende).
 */
export function paraVender(conta, { nota, notaLimite = NOTA_LIMITE_PADRAO, mod = null } = {}) {
  // Sem os módulos do jogo não dá para saber quem é lendário ou mítico: não vende nada (a venda não se desfaz).
  if (typeof (mod?.vendaEspeciais ?? mod?.especiais)?.motivosEspecial !== 'function' && typeof mod?.mistico?.ehLendarioOuMitico !== 'function') return [];
  const colecao = new Set((conta?.automation?.pokemonTravado ?? []).map(Number));
  const ativo = Number(conta?.activeId);
  const lista = [];
  for (const pk of Array.isArray(conta?.pokemons) ? conta.pokemons : []) {
    const id = Number(pk?.id);
    if (!Number.isInteger(id) || id <= 0) continue;
    if (pk.slot != null || id === ativo || pk.starter || colecao.has(id) || pk.heldItemId) continue;
    if (motivosDoHub(pk).length) continue; // o que o hub sabe sozinho vem primeiro: é mais barato
    const n = nota ? nota(pk) : null;
    if (n == null || !(n < notaLimite)) continue;
    if (motivosEspecial(pk, mod).length) continue;
    lista.push({ pk, nota: n });
  }
  return lista;
}

/**
 * Por conta: um pedido por vez, espera o pokémon sumir do Depot antes do próximo, no máximo `maxPorHora`, e para
 * por 30 min se o jogo recusar 3 vezes seguidas.
 */
export class VendaNpcAuto {
  constructor({ intervaloMs = 12_000, esperaMs = 15_000, maxPorHora = 120, pausaMs = 30 * 60_000 } = {}) {
    Object.assign(this, { intervaloMs, esperaMs, maxPorHora, pausaMs });
    this.contas = new Map();
  }

  estado(nick) {
    if (!this.contas.has(nick)) this.contas.set(nick, { pendente: null, ultimoEm: 0, enviados: [], falhas: 0, pausaAte: 0, vendidos: 0 });
    return this.contas.get(nick);
  }

  /** O hub não deixou o pedido sair (Guardião, conexão): não conta na cota da hora nem como falha. */
  segurado(nick) {
    const st = this.estado(nick);
    st.pendente = null;
    st.enviados.pop();
  }

  passo(nick, conta, { ligado = false, podeAgir = true, nota, notaLimite = NOTA_LIMITE_PADRAO, mod = null, agora = Date.now() } = {}) {
    if (!ligado || !podeAgir || !conta) return null;
    const st = this.estado(nick);
    const ids = new Set((conta.pokemons ?? []).map((p) => Number(p.id)));
    if (st.pendente) {
      if (!ids.has(st.pendente.id)) { st.pendente = null; st.falhas = 0; st.vendidos += 1; } // vendeu
      else if (agora - st.pendente.em < this.esperaMs) return null;
      else {
        st.pendente = null;
        if (++st.falhas >= 3) { st.pausaAte = agora + this.pausaMs; st.falhas = 0; return { parou: 'o jogo recusou a venda 3 vezes seguidas; tento de novo em 30 min' }; }
      }
    }
    if (agora < st.pausaAte || agora - st.ultimoEm < this.intervaloMs) return null;
    st.enviados = st.enviados.filter((t) => agora - t < 3_600_000);
    if (st.enviados.length >= this.maxPorHora) return null;
    const alvo = paraVender(conta, { nota, notaLimite, mod })[0];
    if (!alvo) return null;
    const { pk } = alvo;
    st.pendente = { id: Number(pk.id), em: agora };
    st.ultimoEm = agora;
    st.enviados.push(agora);
    const nome = pk.nome ?? pk.name ?? `#${pk.speciesId}`;
    return {
      enviar: { t: 'shop.sellPokemon', pokemonId: Number(pk.id) },
      log: `vender ao NPC: ${nome} nv ${pk.level ?? '?'} P${pk.potencia ?? '?'} (nota ${alvo.nota.toLocaleString('pt-BR', { maximumFractionDigits: 2 })})`,
    };
  }
}
