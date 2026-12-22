// Os dados públicos do jogo que o motor de hunt precisa, baixados do próprio pokeidle.io:
// os módulos `shared/` (fórmulas de XP, ouro, recarga, tipos e stats) e o catálogo de espécies.
// Ficam guardados no armazém da plataforma (pasta no PC, armazenamento do app no Android) e são
// renovados a cada 6 horas. Nada disso precisa de login, e nada do jogo vai para o repositório.
//
// Os módulos do jogo NÃO rodam com os direitos do app: rodam no cercado (cercado.js).

import { criarCercado } from './cercado.js';
import { conferirModulo, veioDoJogo } from './modulo-confiavel.js';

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


const ESPECIFICADORES = [
  /(\bfrom\s*)(['"])([^'"]+)\2/g,
  /(\bimport\s*)(['"])([^'"]+)\2/g,
  /(\bimport\s*\(\s*)(['"])([^'"]+)\2/g,
];

// Guarda e lê o texto no armazém; devolve o texto ou null. `validadeMs` decide se a cópia ainda serve.
async function doArmazem(armazem, chave, validadeMs, agora) {
  try {
    const c = await armazem.ler(chave);
    if (c && typeof c.texto === 'string' && agora - (Number(c.em) || 0) < validadeMs) return c.texto;
  } catch { /* armazém ilegível: baixa de novo */ }
  return null;
}

// Marca guardada quando o site responde 404: sem rede, o app sabe que o arquivo não existe.
const AUSENTE = '\u0000ausente';

// Uma cópia boa ainda serve por este tempo se o site passar a responder 404 (pode ser só uma falha passageira dele).
const COPIA_APESAR_DO_404_MS = 7 * 86_400_000;

// Página de erro com status 200 ou arquivo cortado não pode ocupar o lugar de uma cópia boa.
function pareceInteiro(caminho, texto) {
  if (!texto.trim() || /^\s*<(?:!doctype|html)/i.test(texto)) return false;
  if (!caminho.endsWith('.json')) return true;
  try { JSON.parse(texto); return true; } catch { return false; }
}

/** O texto do arquivo, ou null quando ele não existe no site e é opcional. Sem rede e sem cópia, lança (status 0). */
async function textoDoSite(caminhoNoSite, { armazem, buscar, forcar, agora, opcional = false }) {
  const chave = `jogo/${caminhoNoSite}`;
  const naoExiste = () => {
    if (opcional) return null;
    throw Object.assign(new Error(`${caminhoNoSite}: HTTP 404`), { status: 404 });
  };
  if (!forcar) {
    const guardado = await doArmazem(armazem, chave, VALIDADE_MS, agora);
    if (guardado === AUSENTE && opcional) return null;
    if (guardado !== null && guardado !== AUSENTE) return guardado;
  }
  let r = null;
  let texto = null;
  try { r = await buscar(new URL(caminhoNoSite, RAIZ).href); if (r?.ok) texto = await r.text(); } catch { r = null; } // sem rede
  if (r?.ok && !veioDoJogo(r)) throw new Error(`${caminhoNoSite}: a resposta não veio do site do jogo`);
  if (texto !== null && pareceInteiro(caminhoNoSite, texto)) {
    await armazem.gravar(chave, texto);
    return texto;
  }
  // Sem rede (comum no celular) ou resposta ruim: a cópia velha serve melhor que nada.
  const velho = await doArmazem(armazem, chave, r?.status === 404 ? COPIA_APESAR_DO_404_MS : Infinity, agora);
  if (velho !== null && velho !== AUSENTE) return velho;
  if (r?.status === 404) {
    await armazem.gravar(chave, AUSENTE); // só sem cópia; num obrigatório, a próxima carga pergunta de novo
    return naoExiste();
  }
  if (velho === AUSENTE) return naoExiste();
  throw Object.assign(new Error(`${caminhoNoSite}: ${r && !r.ok ? `HTTP ${r.status}` : r ? 'resposta incompleta' : 'sem rede'}`), { status: r?.ok ? 0 : r?.status ?? 0 });
}

/** Junta o texto de um módulo e de tudo que ele importa (só do próprio pokeidle.io), já conferidos. */
async function juntar(caminhoNoSite, ctx) {
  if (ctx.textos.has(caminhoNoSite)) return;
  const texto = await textoDoSite(caminhoNoSite, ctx);
  conferirModulo(texto, caminhoNoSite);
  ctx.textos.set(caminhoNoSite, texto); // antes das dependências: importação em círculo é válida
  const daqui = new URL(caminhoNoSite, RAIZ);
  const pedidos = new Set();
  for (const re of ESPECIFICADORES) {
    for (const m of texto.matchAll(re)) {
      if (!/^\.{0,2}\//.test(m[3])) continue;
      const alvo = new URL(m[3], daqui);
      if (alvo.origin === daqui.origin) pedidos.add(alvo.pathname.replace(/^\//, ''));
    }
  }
  for (const p of pedidos) await juntar(p, ctx);
}

/**
 * Carrega os módulos e o catálogo. `armazem` guarda as cópias ({ ler(chave), gravar(chave, texto) }); `buscar` é o
 * fetch da plataforma; `novoMotor` é o motor do cercado (motor-js.js).
 * Devolve { mod, especies, itens, recusados, faltando, carregadoEm, fechar() }.
 */
export async function carregarJogo({ armazem, buscar = fetch, forcar = false, novoMotor, agora = Date.now() }) {
  const ctx = { armazem, buscar, forcar, agora, textos: new Map() };
  const faltando = []; // opcionais que não deu para baixar agora (sem rede): dá para tentar de novo
  const recusados = []; // o que a conferência não deixou rodar ou o cercado não conseguiu carregar
  const modulos = [];
  for (const [chave, caminho] of Object.entries(MODULOS)) {
    try {
      await juntar(caminho, ctx);
      modulos.push([chave, caminho]);
    } catch (erro) {
      if (erro.recusado) recusados.push(erro.message);
      else if (erro.status !== 404) faltando.push(caminho);
      if (OPCIONAIS.has(chave) || erro.status === 404) continue;
      throw erro;
    }
  }
  const fontes = {};
  let itens = [];
  for (const [k, c] of Object.entries(CATALOGOS)) {
    let texto = null;
    try { texto = await textoDoSite(c.caminho, { ...ctx, opcional: c.opcional }); } catch (erro) {
      if (!c.opcional) throw erro;
      faltando.push(c.caminho);
    }
    if (k === 'itens') itens = texto === null ? [] : JSON.parse(texto)?.items ?? [];
    else fontes[k] = texto;
  }
  const cercado = await criarCercado({ novoMotor, textos: ctx.textos, modulos, fontes });
  for (const { chave, erro } of cercado.falhas) {
    if (!OPCIONAIS.has(chave)) { cercado.fechar(); throw new Error(`${MODULOS[chave]}: ${erro}`); }
    recusados.push(`${MODULOS[chave]}: não carregou no cercado (${erro})`);
  }
  return { mod: cercado.mod, especies: cercado.especies, itens, recusados, faltando, carregadoEm: Date.now(), fechar: cercado.fechar };
}

// Tempo por abate de cada mapa, tirado do simulador do próprio jogo e publicado pelo pokeidleguide.io
// (data/jogo/ritmo-do-jogo.json). É opcional: sem ele, o motor usa o tempo típico dos mapas.
const URL_TABELA_DE_MAPAS = 'https://pokeidleguide.io/data/jogo/ritmo-do-jogo.json';
const CHAVE_TABELA = 'jogo/ritmo-do-jogo.json';
export async function carregarTabelaDeMapas({ armazem, buscar = fetch, agora = Date.now() }) {
  let texto = await doArmazem(armazem, CHAVE_TABELA, 24 * 3_600_000, agora);
  if (texto === null) {
    try {
      const r = await buscar(URL_TABELA_DE_MAPAS);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      texto = await r.text();
      await armazem.gravar(CHAVE_TABELA, texto);
    } catch { /* sem rede: usa a cópia que já houver, mesmo velha */ }
  }
  if (texto === null) texto = (await armazem.ler(CHAVE_TABELA).catch(() => null))?.texto ?? null;
  if (texto === null) return null;
  try {
    const t = JSON.parse(texto);
    return t?.mapas && t?.hunts ? { mapas: t.mapas, hunts: t.hunts, faixa: t.faixa, versaoDoJogo: t.versaoDoJogo ?? null, geradoEm: t.geradoEm ?? null } : null;
  } catch { return null; }
}
