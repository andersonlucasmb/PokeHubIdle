// Os dados públicos do jogo que o motor de hunt precisa, baixados do próprio pokeidle.io:
// os módulos `shared/` (fórmulas de XP, ouro, recarga, tipos e stats) e o catálogo de espécies.
// Ficam guardados em dados/jogo-cache/ e são renovados a cada 6 horas. Nada disso precisa de login.

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const RAIZ = 'https://pokeidle.io/';
const VALIDADE_MS = 6 * 3_600_000;

export const MODULOS = {
  cooldown: 'shared/cooldown-golpes.mjs',
  recompensa: 'shared/recompensa-hunt.mjs',
  tipos: 'shared/tipo-efetividade.mjs',
  nota: 'shared/nota-pokemon.mjs',
  mistico: 'shared/mistico.mjs',
  // os passos que o cliente do jogo usa para montar o catálogo de espécies
  especiais: 'shared/golpes-especiais.mjs',
  planilhas: 'shared/golpes-planilhas.mjs',
  outland: 'shared/outland.mjs',
  baseOutland: 'shared/herdar-base-outland.mjs',
  golpesOrre: 'shared/herdar-golpes-orre.mjs',
  megas: 'shared/megas.mjs',
  evolucoes: 'shared/evolucoes-cruzadas.mjs',
  ajustes: 'shared/ajustes-especie-espelho.mjs',
  // teto de captura (degrau evolutivo de cada espécie), fórmula de captura e bônus de XP
  ramificadas: 'shared/evolucoes-ramificadas.mjs',
  tetoCaptura: 'shared/teto-captura.mjs',
  capturaDegrau: 'shared/captura-degrau.mjs',
  analyser: 'hunt-analyser.mjs',
  sazonal: 'shared/dia-sazonal.mjs',
  chocadeira: 'shared/chocadeira.mjs',
  // taxa de venda do mercado e o nível que conta no PvP (ranqueado, ginásio e guerra)
  taxa: 'shared/taxa-mercado.mjs',
  ginasios: 'shared/ginasios.mjs',
  // formas finais de cada espécie (a nota "potencial" da Calculadora e do mercado)
  potencial: 'shared/potencial-nota.mjs',
  // quem o jogo chama de "especial" na venda ao NPC (shiny, lendário, Mega, P5…)
  vendaEspeciais: 'shared/venda-especiais.mjs',
  // Torre Eterna (o slug dos andares, a virada do dia) e a versão dos Termos de Uso
  torre: 'shared/torre.mjs',
  // Prey: quais cartelas valem hoje (efeitosDoPrey)
  prey: 'shared/prey.mjs',
  // Passe de Batalha: a trilha de 30 dias e as contas do dia (estadoDoPasse)
  passe: 'shared/passe-batalha.mjs',
  termos: 'shared/termos.mjs',
  // Habilidades do Inicial (abates até o Ao2 e o TM) e a fatia do Exp. Share segurado (XP Share da Equipe)
  inicial: 'shared/habilidades-inicial.mjs',
  xpShareHeld: 'shared/xp-share-held.mjs',
  // Códigos do Discord (o formato do código do /resgatar)
  convites: 'shared/convites.mjs',
  // Itens que ficam presos na conta quando comprados no Mercado (não dá para anunciar de novo)
  itemPreso: 'shared/item-preso.mjs',
};

const CATALOGOS = {
  cr: { caminho: 'assets/creatures.json', opcional: false },
  novos: { caminho: 'assets/creatures-novos.json', opcional: true },
  outlandNovos: { caminho: 'assets/creatures-outland-novos.json', opcional: true },
  formas: { caminho: 'assets/creatures-formas.json', opcional: true },
  overrides: { caminho: 'assets/creatures-audit-overrides.json', opcional: true },
  itens: { caminho: 'assets/items.json', opcional: true }, // nomes, categoria (heal, revive) e cura dos itens
};

const OPCIONAIS = new Set(['ajustes', 'ramificadas', 'tetoCaptura', 'capturaDegrau', 'analyser', 'sazonal', 'chocadeira', 'taxa', 'ginasios', 'potencial', 'vendaEspeciais', 'torre', 'termos', 'prey', 'passe', 'inicial', 'xpShareHeld', 'convites', 'itemPreso']);

// Onde um arquivo do site fica no disco. Arquivos da raiz do site vão para raiz/.
const localDe = (pasta, caminhoNoSite) => join(pasta, ...(caminhoNoSite.includes('/') ? caminhoNoSite : `raiz/${caminhoNoSite}`).split('/'));

const ESPECIFICADORES = [
  /(\bfrom\s*)(['"])([^'"]+)\2/g,
  /(\bimport\s*)(['"])([^'"]+)\2/g,
  /(\bimport\s*\(\s*)(['"])([^'"]+)\2/g,
];

const recente = (arquivo) => existsSync(arquivo) && Date.now() - statSync(arquivo).mtimeMs < VALIDADE_MS;

/**
 * Baixa um módulo e tudo que ele importa (só do próprio pokeidle.io), reescrevendo os caminhos
 * relativos para os arquivos locais. Devolve o caminho local do módulo.
 */
async function baixarModulo(caminhoNoSite, { pasta, buscar, vistos, forcar }) {
  const local = localDe(pasta, caminhoNoSite);
  if (vistos.has(caminhoNoSite)) return local;
  vistos.add(caminhoNoSite);
  let texto;
  if (!forcar && recente(local)) {
    texto = readFileSync(local, 'utf8');
  } else {
    const r = await buscar(new URL(caminhoNoSite, RAIZ).href);
    if (!r.ok) throw Object.assign(new Error(`${caminhoNoSite}: HTTP ${r.status}`), { status: r.status });
    texto = await r.text();
  }
  const daqui = new URL(caminhoNoSite, RAIZ);
  const dependencias = [];
  let reescrito = texto;
  for (const re of ESPECIFICADORES) {
    reescrito = reescrito.replace(re, (tudo, antes, aspas, spec) => {
      if (!spec.startsWith('.') && !spec.startsWith('/')) return tudo;
      const alvo = new URL(spec, daqui);
      if (alvo.origin !== daqui.origin) return tudo;
      const noSite = alvo.pathname.replace(/^\//, '');
      dependencias.push(noSite);
      let rel = relative(dirname(local), localDe(pasta, noSite)).split(sep).join('/');
      if (!rel.startsWith('.')) rel = `./${rel}`;
      return `${antes}${aspas}${rel}${aspas}`;
    });
  }
  // Grava já com os caminhos locais (reescrever de novo dá o mesmo resultado, então o cache serve).
  mkdirSync(dirname(local), { recursive: true });
  if (forcar || !recente(local) || reescrito !== texto) writeFileSync(local, reescrito);
  for (const d of dependencias) await baixarModulo(d, { pasta, buscar, vistos, forcar });
  return local;
}

async function lerJson(caminho, { pasta, buscar, forcar, opcional }) {
  const local = localDe(pasta, caminho);
  if (!forcar && recente(local)) return JSON.parse(readFileSync(local, 'utf8'));
  const r = await buscar(new URL(caminho, RAIZ).href);
  if (!r.ok) {
    if (opcional) return null;
    throw new Error(`${caminho}: HTTP ${r.status}`);
  }
  const texto = await r.text();
  mkdirSync(dirname(local), { recursive: true });
  writeFileSync(local, texto);
  return JSON.parse(texto);
}

/** O catálogo de espécies na ordem em que o cliente do jogo monta (golpes, bases, megas). */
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

/**
 * Carrega os módulos e o catálogo. `buscar` é o fetch (no hub, o da própria janela do Electron).
 * Devolve { mod, especies, carregadoEm }.
 */
export async function carregarJogo({ pasta, buscar = fetch, forcar = false }) {
  const vistos = new Set();
  const mod = {};
  for (const [chave, caminho] of Object.entries(MODULOS)) {
    try {
      const arquivo = await baixarModulo(caminho, { pasta, buscar, vistos, forcar });
      mod[chave] = await import(pathToFileURL(arquivo).href);
    } catch (erro) {
      if (OPCIONAIS.has(chave) || erro.status === 404) continue;
      throw erro;
    }
  }
  const fontes = {};
  for (const [k, c] of Object.entries(CATALOGOS)) fontes[k] = await lerJson(c.caminho, { pasta, buscar, forcar, opcional: c.opcional });
  return { mod, especies: montarCatalogo(mod, fontes), itens: fontes.itens?.items ?? [], carregadoEm: Date.now() };
}

// Tempo por abate de cada mapa, tirado do simulador do próprio jogo e publicado pelo pokeidleguide.io
// (data/jogo/ritmo-do-jogo.json). É opcional: sem ele, o motor usa o tempo típico dos mapas.
const URL_TABELA_DE_MAPAS = 'https://pokeidleguide.io/data/jogo/ritmo-do-jogo.json';
export async function carregarTabelaDeMapas({ pasta, buscar = fetch }) {
  const local = join(pasta, 'ritmo-do-jogo.json');
  try {
    if (!(existsSync(local) && Date.now() - statSync(local).mtimeMs < 24 * 3_600_000)) {
      const r = await buscar(URL_TABELA_DE_MAPAS);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      mkdirSync(pasta, { recursive: true });
      writeFileSync(local, await r.text());
    }
  } catch { /* sem rede: usa a cópia que já houver */ }
  if (!existsSync(local)) return null;
  try {
    const t = JSON.parse(readFileSync(local, 'utf8'));
    return t?.mapas && t?.hunts ? { mapas: t.mapas, hunts: t.hunts, faixa: t.faixa, versaoDoJogo: t.versaoDoJogo ?? null, geradoEm: t.geradoEm ?? null } : null;
  } catch { return null; }
}
