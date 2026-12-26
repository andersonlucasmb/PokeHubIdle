// App desktop do hub: o núcleo (contas sem navegador, Guardião) roda aqui,
// e a janela mostra a telinha de cada conta, as lives e o registro do Guardião.

import { app, BrowserWindow, clipboard, dialog, ipcMain as ipcDoElectron, net, powerMonitor, powerSaveBlocker, safeStorage, session, shell, webContents } from 'electron';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atualizarToken, cifrar, decifrar, lerContas, removerConta, salvarConta, usarChaveiroDoSistema } from '../src/cofre.js';
import { arch, cpus, freemem, networkInterfaces, release, totalmem, type as tipoDoSistema } from 'node:os';
import { execFile } from 'node:child_process';
import { NOVIDADES, novidadesAoAbrir } from '../src/novidades.js';
import { montarRelatorio, nomeDoRelatorio } from '../src/relatorio-erro.js';
import { diaLocal, pontosDeHoje, resumoDoPeriodo } from '../src/pontos-dia.js';
import { SUGESTOES, VIRADAS, condicoesDeObjetivos, marcar as marcarObjetivo, normalizarObjetivos, quadroDeObjetivos } from '../src/objetivos.js';
import { EnvioDiscord, mascararWebhook, webhookValido } from '../src/discord.js';
import { EnvioTelegram, chatValido, mascararToken, tokenValido } from '../src/telegram.js';
import { anotarAtividade, naoVistos, naoVistosPorConta, nickDoAviso, normalizarAtividade, verConta } from '../src/atividade.js';
import { PARTES, anotarAmostra, cpuDoSistema, porParte } from '../src/monitor.js';
import { condicoesDoVoto, lerVoto, precisaConsultarVoto, situacaoDoVoto } from '../src/voto.js';
import { JanelasDoVoto, particaoDoVoto } from './voto-janela.js';
import { condicoesDoInicial, situacaoDoInicial } from '../src/inicial.js';
import { anotarDeltas, anotarStatus, comparativoDasContas, deltaDasMetricas, normalizarHistorico, podarHistorico, quedasDaConta, resumoDoHistorico } from '../src/historico.js';
import { PasseAuto, avisoDoResgate, condicoesDoPremium, situacaoDoPasse, textoDoPremio } from '../src/passe-auto.js';
import { VoltaAposDesmaio } from '../src/volta-hunt.js';
import {
  amostrasDaTabela, avaliarAnuncios, avaliarPokemon, catalogoDeItens, custoDaCura, ganhoPorNiveis, lootDaSessao, nivelNoPvp,
  liquidoDaVenda, ofertasParaAviso, opcoesDeEvolucao, valorDaBolsa,
} from '../src/avaliacao.js';
import { PASTA_DADOS, carregarConfig } from '../src/config.js';
import { Hub } from '../src/hub.js';
import { ConsultaDeHunt } from '../src/hunt/consulta.js';
import { bonusDeXp, bonusNaoIdentificado, custosDaSessao, inventario, notaDaCaptura, painelDaConta, resumoOnline, somarOnline, xpDetalhado } from '../src/conta-extras.js';
import { previsaoDeResgate, ritmoBaixo, ritmoEsperado } from '../src/recompensas.js';
import { lembretesDoDia } from '../src/lembretes.js';
import { relogiosDaConta } from '../src/relogios.js';
import { avisoDaGuerra, precisaLerTermos, precisaPedirGuerra, precisaPedirTorre, termosPendentes } from '../src/torre-guerra.js';
import { ChocadeiraAuto, OVO_POR_ID } from '../src/chocadeira-auto.js';
import { VendaNpcAuto } from '../src/venda-npc.js';
import { VarreduraPotencial, ehOutland, especiesParaPrecos, ganhoDoAnuncio, notaNaEvolucaoFinal, normalizarFiltro, ordenarVitrine } from '../src/mercado-potencial.js';
import { nomesDeItens } from '../src/icones-itens.js';
import { conferirMudanca, estadoAutomacoes, pacoteAutoSet, pedidoParaCopiar } from '../src/automacoes.js';
import { APOIO, codigoPix } from '../src/pix.js';
import { CONFIG_PADRAO as MERCADO_PADRAO, PRECO_PISO, anunciosNoPiso, descontos, linhasDoMercado, normalizarConfig as normalizarMercado, situacaoObservado } from '../src/mercado.js';
import { avisosDeBloqueio, conferirPendente, CONFIG_PADRAO, FALHAS_PARA_DESLIGAR, diaDe, estoqueDe, normalizarConfig, opcoesDeCompra, planejar, precoDe, projecaoDoDia, validarRegras, regrasDaConta } from '../src/reabastecer.js';
import { PREFS_PADRAO, TIPOS_AVISO, Vigia, condicoesDaVitrine, condicoesDoHub, normalizarPrefs } from '../src/avisos.js';
import { AvisosDeEventos, avisoDeHuntMelhor, avisoDeMensagem, huntsLiberadas } from '../src/avisos-eventos.js';
import { GRUPOS_DROP, catalogoDeDropsRaros } from '../src/drops-raros.js';
import { tetoDaConta } from '../src/teto.js';
import { dadosDoCartao } from '../src/cartao.js';
import { ritmo as ritmoDaSessao } from '../src/metricas.js';
import { CAMPOS_CARTAO, REGRAS, REGRAS_VERSAO } from '../src/regras.js';
import { AREAS_FLUTUANTE, COLUNAS_FLUTUANTE, agruparPorArea, areaDaConta } from '../src/flutuante-areas.js';
import { LER_ONLINE_A_CADA_MS, lerOnline } from '../src/online.js';
import { bonusComFim, curvaConfere, equipeComXpShare, planejarNivel, planejarOuro } from '../src/planejador.js';
import { LivroCaixa, moedaDoJogo } from '../src/livro-caixa.js';
import { Galeria } from '../src/galeria.js';
import { escreverSeguro } from '../src/arquivos.js';
import { AbatesParados, definirMeta, normalizarMetas, progressoDaMeta, proximaHunt, resumoDoBonusXp } from '../src/painel-extras.js';
import { COMANDO_WINDOWS, adaptadoresDoLinux, adaptadoresDoWindows, avaliarVpn, textoDoAvisoVpn } from '../src/vpn.js';
import { extrasDoPokemon, precoParaReceber, simularAnuncio, sugestaoDeAnuncio, tendenciaDaEspecie, valorDosExtras } from '../src/precificador.js';
import { CompraAutomatica, nomeDaRegra } from '../src/compra-automatica.js';
import { avisoDaCompra, ESPERA_COTACAO_MS, RegistroDeCompras, TEXTO_ESTADO, ehContaSua, normalizarCotacao, pedidoDeCotacao, pedidoDoAnuncio, pedidoDoLote } from '../src/compras.js';
import { LINK_DISCORD, RegistroDiscord, TEXTO_SITUACAO, codigoValido, ehAvisoDoDiscord, normalizarCodigo } from '../src/resgate-discord.js';
import { Bandeja, notificar } from './bandeja.js';
import { listaDeEspecies, simular } from '../src/simulador.js';
import { ipcConferido, negarPermissoes } from './ipc-seguro.js';
import { ImagensDoJogo, registrarEsquema } from './imagens.js';
import { VisorDoJogo, entrarNoPokeIdle, particaoDoJogo } from './jogo.js';
import { Lives, particaoDe as particaoDasLives } from './lives.js';
import { Atualizacao, lerPacote, repositorioDoGitHub } from './atualizacao.js';

const AQUI = dirname(fileURLToPath(import.meta.url));
const ARQUIVO_CONTAS = join(PASTA_DADOS, 'contas.json');
const ARQUIVO_LOG = join(PASTA_DADOS, 'hub.log');
const ARQUIVO_ONLINE = join(PASTA_DADOS, 'tempo-online.json');
// Histórico por conta (90 dias) e a linha do tempo das quedas.
const ARQUIVO_HISTORICO = join(PASTA_DADOS, 'historico.json');
let historico = normalizarHistorico(null);
try { historico = normalizarHistorico(JSON.parse(readFileSync(ARQUIVO_HISTORICO, 'utf8'))); } catch { /* primeira vez */ }
const ultimasMetricas = new Map(); // nick -> última leitura das métricas da sessão (para somar só o que entrou)
const statusAnterior = new Map();
function gravarHistorico() { try { podarHistorico(historico, diaLocal()); escreverSeguro(ARQUIVO_HISTORICO, JSON.stringify(historico)); } catch { /* sem disco */ } }
// Livro-caixa (entradas e saídas de ouro, gemas e diamantes que o hub vê) e a galeria de shiny e drops raros.
// Gravados a cada minuto e ao fechar (as vendas ao NPC podem vir a cada poucos segundos).
const ARQUIVO_LIVRO = join(PASTA_DADOS, 'livro-caixa.json');
const ARQUIVO_GALERIA = join(PASTA_DADOS, 'galeria.json');
const lerJsonCedo = (arquivo, padrao) => { try { return JSON.parse(readFileSync(arquivo, 'utf8')); } catch { return padrao; } };
const livro = new LivroCaixa(lerJsonCedo(ARQUIVO_LIVRO, {}));
const galeria = new Galeria(lerJsonCedo(ARQUIVO_GALERIA, []));
let livroMudou = false;
let galeriaMudou = false;
function gravarLivroEGaleria(forcar = false) {
  if (livroMudou || forcar) { try { livro.podar(); escreverSeguro(ARQUIVO_LIVRO, JSON.stringify(livro.paraSalvar())); livroMudou = false; } catch { /* sem disco */ } }
  if (galeriaMudou || forcar) { try { escreverSeguro(ARQUIVO_GALERIA, JSON.stringify(galeria.paraSalvar())); galeriaMudou = false; } catch { /* sem disco */ } }
}
function lancar(l) { const r = livro.lancar(l); if (r) livroMudou = true; return r; }
let tempoOnline = {};
try { tempoOnline = JSON.parse(readFileSync(ARQUIVO_ONLINE, 'utf8')); } catch { tempoOnline = {}; }
mkdirSync(PASTA_DADOS, { recursive: true });

const registros = [];
// O registro em disco não cresce para sempre: passou de 2 MB, vira .antigo (o anterior sai).
try { if (statSync(ARQUIVO_LOG).size > 2 * 1024 * 1024) renameSync(ARQUIVO_LOG, `${ARQUIVO_LOG}.antigo`); } catch { /* primeiro uso */ }
function log(texto) {
  const limpo = String(texto).replace(/("token"\s*:\s*")[^"]+/g, '$1***');
  const linha = `${new Date().toISOString()} ${limpo}`;
  registros.unshift(linha);
  if (registros.length > 200) registros.length = 200;
  try { appendFileSync(ARQUIVO_LOG, `${linha}\n`); } catch { /* sem log em disco */ }
}

// Uma cópia só: duas derrubariam as contas uma da outra.
// A pasta do Electron (logins da Twitch/Kick, cache) é sempre a mesma, aberto pelo iniciar.bat ou instalado:
// assim, quem troca o .bat pelo instalador não perde os logins das lives.
// (Nos testes, com HUB_DADOS apontando para uma pasta temporária, ela fica lá dentro, isolada.)
// Troca de nome (1.1.2: PokeIdle Hub → PokeHubIdle): por dentro, o hub instalado continua se chamando como antes,
// para o chaveiro do sistema (Linux) e as pastas acharem tudo onde sempre esteve. Só o que aparece mudou.
if (app.isPackaged) app.setName('PokeIdle Hub');
app.setPath('userData', process.env.HUB_DADOS ? join(process.env.HUB_DADOS, 'electron') : join(app.getPath('appData'), 'pokeidle-hub'));
if (!app.requestSingleInstanceLock()) app.quit();
registrarEsquema(); // ícones do jogo (hubimg://), antes do app ficar pronto
let imagens = null;

let janela = null;
let hub = null;
let visor = null;
// Há um menu ou uma janela do hub aberta por cima? (as telinhas e o jogo saem da frente)
let coberta = false;
let rodadaDaFoto = 0;
// O relatório flutuante fala pelos canais dele; todo o resto, só a janela principal.
const DO_FLUTUANTE = new Set(['flutuante:abrir', 'flutuante:fechar', 'flutuante:modo']);
const ehDaJanela = (w, e) => !!w && !w.isDestroyed() && e.sender === w.webContents;
const ipcMain = ipcConferido(ipcDoElectron, (canal, e) => ehDaJanela(DO_FLUTUANTE.has(canal) ? flutuante : janela, e), (canal) => log(`Pedido recusado: ${canal} não veio da janela do hub`));
// Vale para toda partição criada a partir daqui (jogo, voto, Twitch e Kick de cada conta).
app.on('session-created', negarPermissoes);
let lives = null;
const LINK_INDICACAO = 'https://pokeidle.io/?ref=HAJ4EJQ';
let atualizacao = null;
let novidadesDaAbertura = null;
let relatorioSalvo = null;

function textoDoRelatorio() {
  return montarRelatorio({
    versao: app.getVersion(),
    modo: atualizacao?.modo ?? (app.isPackaged ? 'instalado' : 'bat'),
    sistema: `${tipoDoSistema()} ${release()} ${arch()}`,
    electron: process.versions.electron,
    node: process.versions.node,
    idioma: idiomaDaTela(),
    contas: [...(hub?.sessoes?.values() ?? [])].map((x) => ({ nick: x.nick, status: x.status, nivel: x.conta?.level ?? null })),
    prefs,
    registros,
    // Nicks que podem estar no registro sem estar conectados agora (conta removida, demonstração).
    outrosNicks: [...nicksVistos, ...Object.keys(votos), prefs?.contaPrincipal].filter(Boolean),
  });
}
let caca = null;
let travaSono = null;
let eventosPendentes = [];
let modoDemo = process.env.HUB_DEMO === '1';
let bandeja = null;
let saindo = false; // true quando é para fechar de verdade (Sair, desligar o PC)
const naBandeja = process.argv.includes('--na-bandeja'); // aberto pelo Windows ao ligar o PC

// ---------- preferências: avisos e bandeja ----------
const ARQUIVO_PREFS = join(PASTA_DADOS, 'preferencias.json');
const ARQUIVO_AVISADOS = join(PASTA_DADOS, 'avisos-estado.json');
// Já usava o hub antes desta abertura? (para as Novidades: quem atualizou da 1.0.2, sem o arquivo da versão vista)
const hubJaUsado = existsSync(ARQUIVO_PREFS) || existsSync(ARQUIVO_CONTAS);
let prefs = normalizarPrefs(PREFS_PADRAO);
try { prefs = normalizarPrefs(JSON.parse(readFileSync(ARQUIVO_PREFS, 'utf8'))); } catch { /* primeira vez */ }
function salvarPrefs() {
  try { escreverSeguro(ARQUIVO_PREFS, JSON.stringify(prefs, null, 1)); } catch { /* sem disco */ }
}
let avisadosDoDisco = {};
try { avisadosDoDisco = JSON.parse(readFileSync(ARQUIVO_AVISADOS, 'utf8')); } catch { /* primeira vez */ }
const vigia = new Vigia({ avisados: avisadosDoDisco });

// ---------- Atividade (últimos 60 avisos), Objetivos, Discord e voto ----------
const lerJsonDe = (arquivo, padrao) => { try { return JSON.parse(readFileSync(arquivo, 'utf8')); } catch { return padrao; } };
const ARQUIVO_ATIVIDADE = join(PASTA_DADOS, 'atividade.json');
let atividade = normalizarAtividade(lerJsonDe(ARQUIVO_ATIVIDADE, {}));
const salvarAtividade = () => { try { escreverSeguro(ARQUIVO_ATIVIDADE, JSON.stringify(atividade)); } catch { /* sem disco */ } };
const ARQUIVO_OBJETIVOS = join(PASTA_DADOS, 'objetivos.json');
let objetivos = normalizarObjetivos(lerJsonDe(ARQUIVO_OBJETIVOS, {}));
const salvarObjetivos = () => { try { escreverSeguro(ARQUIVO_OBJETIVOS, JSON.stringify(objetivos, null, 1)); } catch { /* sem disco */ } };
// O endereço do webhook é uma senha: cifrado no disco (como as sessões das contas), nunca na tela nem no registro.
const ARQUIVO_DISCORD = join(PASTA_DADOS, 'discord.json');
// Telegram: o token do bot (cifrado, como o webhook) e o chat.
const ARQUIVO_TELEGRAM = join(PASTA_DADOS, 'telegram.json');
let envioTelegram = null;
function lerTelegram() {
  const g = lerJsonDe(ARQUIVO_TELEGRAM, null);
  if (!g?.token) return { token: null, chat: null };
  try { const token = decifrar(g.token); return { token: tokenValido(token) ? token : null, chat: chatValido(g.chat) ? String(g.chat) : null }; } catch { return { token: null, chat: null }; }
}
function gravarTelegram({ token, chat }) { escreverSeguro(ARQUIVO_TELEGRAM, JSON.stringify(token ? { token: cifrar(token), chat: chat ?? null } : {})); }
const telegramSalvo = () => { const t = lerTelegram(); return t.token ? { bot: mascararToken(t.token), chat: !!t.chat } : null; };

// Ícone do aviso (pokémon ou item, do próprio jogo) para o Discord e o Telegram: a janela recorta e devolve PNG.
const pedidosIcone = new Map();
let proximoIcone = 1;
function imagemDoAviso(aviso) {
  const p = aviso?.imagem;
  if (!p || !janela || janela.isDestroyed()) return Promise.resolve(null);
  const id = proximoIcone++;
  return new Promise((resolver) => {
    const t = setTimeout(() => { pedidosIcone.delete(id); resolver(null); }, 4000);
    pedidosIcone.set(id, (b) => { clearTimeout(t); resolver(b); });
    janela.webContents.send('icone:pedir', { id, pokemon: Array.isArray(p.pokemon) ? p.pokemon.slice(0, 3) : null, nome: typeof p.nome === 'string' ? p.nome.slice(0, 60) : null, item: Number.isFinite(p.item) ? p.item : null });
  });
}

function lerWebhook() {
  const g = lerJsonDe(ARQUIVO_DISCORD, null);
  if (!g?.webhook) return null;
  try { const url = decifrar(g.webhook); return webhookValido(url) ? url : null; } catch { return null; }
}
let envioDiscord = null; // criado quando o app fica pronto (usa o net.fetch do Electron)
// Voto do IdleHub por conta (só leitura; votar é na página, pelo navegador da pessoa).
const votos = {};
const nicksVistos = new Set(); // todo nick que já apareceu no painel nesta abertura (para o relatório de erro)
const janelasDoVoto = new JanelasDoVoto({ criarJanela: (o) => new BrowserWindow(o), copiar: (t) => clipboard.writeText(t), abrirFora: (u) => shell.openExternal(u), log: (t) => log(t) });
const votoConsultadoEm = {};
const avisosDeEventos = new AvisosDeEventos();
let catalogoDrops = catalogoDeDropsRaros(null);
// Treinadores online (o número do canto da tela do jogo, GET /saude) e os detalhes da janela do jogo.
let online = null;
let onlineUnicos = null;
// Nomes dos itens: o catálogo do site e o do welcome (itens do PokeIdle, ids 70000+). Refeito quando um deles chega.
let nomesDosItens = { de: null, mapa: new Map() };
function itensDoCatalogo() {
  const nicks = hub ? [...hub.sessoes.keys()] : [];
  const principal = contaPrincipal(nicks);
  const comWelcome = [principal, ...nicks].find((n) => n && caca?.catalogos(n)?.itens?.itensNossos);
  return caca?.catalogos(comWelcome ?? principal ?? nicks[0])?.itens ?? (caca?.jogo?.itens ? { itensDoJogo: caca.jogo.itens } : {});
}
function mapaDeNomes() {
  const itens = itensDoCatalogo();
  const chave = `${itens?.itensDoJogo?.length ?? 0}:${itens?.itensNossos?.length ?? 0}:${itens?.itensCompraveis?.length ?? 0}`;
  if (nomesDosItens.de !== chave) nomesDosItens = { de: chave, mapa: nomesDeItens(itens) };
  return nomesDosItens.mapa;
}
const nomeDoItem = (id) => mapaDeNomes().get(Number(id)) ?? null;
// Hunt melhor liberada: nível do treinador da última rodada e hunts já avisadas (uma vez cada).
const nivelVisto = new Map();
const huntsAvisadas = new Set();
async function conferirHuntMelhor(nick, s) {
  const nivel = Number(s.conta?.level) || 0;
  const antes = nivelVisto.get(nick);
  nivelVisto.set(nick, nivel);
  if (antes == null || !(nivel > antes)) return;
  const novas = huntsLiberadas(caca.porConta.get(nick)?.hunts ?? [], antes, nivel);
  if (!novas.length) return;
  const consulta = await caca.consultar({ nick, conta: s.conta, ordem: 'xp', aoPasso: () => new Promise((ok) => setImmediate(ok)) });
  if (consulta?.erro) return;
  const aviso = avisoDeHuntMelhor({ nick, consulta, novas });
  log(`${nick}: subiu para o nível ${nivel}; ${novas.length} hunt(s) nova(s) liberada(s)${aviso ? `, e ${consulta.linhas[0].nome} passa a ser a melhor` : ''}`);
  if (aviso && !huntsAvisadas.has(aviso.chave)) { huntsAvisadas.add(aviso.chave); mostrarAviso(aviso); }
}

function criarJanela() {
  janela = new BrowserWindow({
    width: 1440, height: 900, minWidth: 660, minHeight: 660,
    title: 'PokeHubIdle', backgroundColor: '#1c2a72', autoHideMenuBar: true, show: false,
    webPreferences: { preload: join(AQUI, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  janela.once('ready-to-show', () => {
    // Aberto pelo Windows ao ligar o PC: começa minimizado (as lives tocam normalmente), sem roubar a tela.
    if (naBandeja) { janela.showInactive(); janela.minimize(); } else janela.show();
  });
  // Fechar no X: o hub continua rodando no ícone perto do relógio (se a opção estiver ligada).
  janela.on('close', (e) => {
    if (saindo || !bandeja || !prefs.bandeja.fecharParaBandeja || modoDemo) return;
    e.preventDefault();
    janela.hide();
    if (!prefs.bandeja.avisouBandeja) {
      prefs.bandeja.avisouBandeja = true;
      salvarPrefs();
      bandeja.balao('O hub continua rodando', 'Ele está no ícone perto do relógio. Para fechar de vez, clique no ícone com o botão direito e em Sair.');
    }
  });
  // A janela de Assistir não é filha da principal (para poder ir para outro monitor): fecha junto.
  janela.on('closed', () => { for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.close(); });
  janela.loadFile(join(AQUI, 'janela', 'index.html'), { query: { idioma: idiomaDaTela(), ...(process.env.HUB_I18N_COLETA === '1' ? { coleta: '1' } : {}) } });
  // Toda vez que a página da janela (re)carrega, nenhum diálogo está aberto: telinhas e jogo voltam a aparecer
  // (se ela caiu com um diálogo aberto, eles ficariam escondidos para sempre).
  janela.webContents.on('did-finish-load', () => {
    lives?.ocultar(false, 'painel');
    lives?.ocultar(false, 'jogo-expandido');
    coberta = false;
    rodadaDaFoto++;
    visor?.ocultar(false);
  });
  // A página da janela caiu ou travou: recarrega só ela (as lives e a conta são de fora e continuam).
  janela.webContents.on('render-process-gone', (_e, d) => {
    if (saindo || d.reason === 'clean-exit') return;
    log(`A tela do hub caiu (${d.reason}); recarregando a tela (conta e lives seguem)`);
    setTimeout(() => { if (!janela.isDestroyed()) janela.reload(); }, 2000);
  });
  let telaTravada = null;
  janela.webContents.on('unresponsive', () => {
    clearTimeout(telaTravada);
    telaTravada = setTimeout(() => { log('A tela do hub ficou 1 min sem responder; recarregando a tela'); if (!janela.isDestroyed()) janela.webContents.reload(); }, 60_000);
  });
  janela.webContents.on('responsive', () => clearTimeout(telaTravada));
  // Links externos nunca abrem dentro da janela do hub.
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  janela.webContents.on('will-navigate', (e) => e.preventDefault());
}

function iniciarNucleo() {
  const config = carregarConfig();
  hub = new Hub({ config });
  hub.economiaNoServidor = prefs.economia?.servidor !== false;
  hub.guardiao.gemasLiberadas = prefs.compras?.gemas === true;
  hub.on('log', log);
  caca = new ConsultaDeHunt({ pasta: join(PASTA_DADOS, 'jogo-cache'), buscar: (url) => net.fetch(url, String(url).startsWith('https://pokeidle.io/') ? { redirect: 'error' } : {}), log }); // dado do jogo não segue redirecionamento
  hub.on('mercado', (e) => receberMercado(e));
  hub.on('mercadoHistorico', (e) => receberPrecosPk(e));
  hub.on('mercadoVitrine', (e) => receberVitrine(e));
  hub.on('mercadoCotacao', (e) => receberCotacao(e));
  hub.on('mercadoItem', (e) => receberItemDoMercado(e));
  hub.on('convite', (e) => receberConvite(e));
  hub.on('avisoJogo', (e) => receberAvisoDoJogo(e));
  // Verificação de humano: avisa na hora (a rodada de avisos também lembra enquanto estiver pendente).
  hub.on('captcha', () => { rodadaAvisos().catch(() => {}); atualizarJanela().catch(() => {}); });
  hub.on('onlineUnicos', ({ dados }) => { if (dados) { onlineUnicos = dados; janela?.webContents.send('online:detalhes', dados); } });
  hub.on('welcome', ({ nick, mensagem }) => {
    caca.guardarWelcome(nick, mensagem);
    // Drops raros: os ids das peças de TM e dos fragmentos de Mega vêm do welcome; os desligados, das Preferências.
    catalogoDrops = catalogoDeDropsRaros(mensagem);
    avisosDeEventos.mudarDrops(catalogoDrops, prefs.dropsDesligados);
    // Já deixa o catálogo do jogo pronto para a primeira consulta.
    caca.dadosDoJogo().catch((e) => log(`Onde caçar: não consegui baixar os dados do jogo (${e.message})`));
  });
  hub.on('token', ({ nick, token }) => {
    atualizarToken(ARQUIVO_CONTAS, nick, token);
    log(`${nick}: sessão renovada pelo servidor e guardada no cofre`);
  });
  hub.on('status', ({ nick, status, motivo }) => {
    anotarStatus(historico, { nick, de: statusAnterior.get(nick), para: status, motivo });
    statusAnterior.set(nick, status);
    // Conta caiu ou não conectou: pode ser VPN (o jogo bloqueia). Confere na hora (no máximo 1 vez por minuto).
    if (['erro', 'reconectando', 'bloqueada'].includes(status)) conferirVpn('conexão da conta caiu').catch(() => {});
  });
  hub.on('passe', ({ nick, resgate }) => {
    passeAuto.confirmar(nick);
    const aviso = avisoDoResgate(nick, resgate, nomesDoPasse(nick));
    if (!aviso) return;
    log(`${nick}: ${aviso.titulo.replace(`${nick}: `, '')}: ${aviso.texto}`);
    mostrarAviso(aviso);
  });
  hub.on('mensagem', (m) => {
    const aviso = avisoDeMensagem(m.nick, m);
    if (aviso) mostrarAviso(aviso);
  });
  hub.on('evento', ({ nick, evento }) => {
    eventosPendentes.push({ nick, em: Date.now(), ...resumirEvento(evento) });
    if (evento?.k === 'bossMorto') ultimoBossEm.set(nick, Date.now());
    // Resultado das compras no Mercado feitas pelo hub (comprado, em quantidade, sorteio, código de duas etapas).
    if (['marketComprado', 'marketCompradoLote', 'mktSorteio', 'tfaPedir'].includes(evento?.k)) receberResultadoDeCompra(nick, evento);
    anotarNoLivroEGaleria(nick, evento);
    // Nocaute, cura e XP perdido: entram no registro e alimentam a volta à hunt.
    volta.anotarEvento(nick, evento);
    if (evento?.k === 'centro' && evento.motivo === 'morte') log(`${nick}: time nocauteado, foi para o Centro Pokémon`);
    if (evento?.k === 'venda' && evento.nome) log(`${nick}: vendido ao NPC: ${evento.nome}${Number(evento.ganho) > 0 ? ` por ${Number(evento.ganho).toLocaleString('pt-BR')} de ouro` : ''}`);
    if (evento?.k === 'ovoColocado') log(`${nick}: ${OVO_POR_ID.get(evento.ovo)?.nome ?? 'ovo'} chocando na chocadeira ${(Number(evento.slot) || 0) + 1}${evento.fim ? `, abre ${new Date(evento.fim).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''}`);
    if (evento?.k === 'ovoChocou') {
      const pk = evento.pokemon ?? {};
      log(`${nick}: o ovo chocou: ${pk.shiny ? 'Shiny ' : ''}${pk.nome ?? 'pokémon'} (nível ${pk.level ?? '?'}, P${pk.potencia ?? '?'})`);
      if (pk.shiny) mostrarAviso({ tipo: 'shiny', titulo: `${nick}: Shiny ${pk.nome ?? ''} saiu do ovo!`, texto: `Chocou na chocadeira (nível ${pk.level ?? '?'}, P${pk.potencia ?? '?'}).`, alvo: 'hub', imagem: { pokemon: [pk.lookShiny, pk.looktype].map(Number).filter((x) => x > 1), nome: pk.nome ?? null } });
    }
    if (evento?.k === 'xpPerdido' && Number(evento.qtd) > 0) log(`${nick}: perdeu ${Number(evento.qtd).toLocaleString('pt-BR')} de XP do treinador no nocaute`);
    // Shiny, drop raro e desmaio avisam na hora.
    try {
      const aviso = avisosDeEventos.aoEvento(nick, evento, Date.now(), nomeDoItem);
      if (aviso) mostrarAviso(aviso);
    } catch (e) { log(`Avisos: ${e.message}`); }
    if (eventosPendentes.length > 200) eventosPendentes = eventosPendentes.slice(-200);
  });
  let contas = [];
  try { contas = lerContas(ARQUIVO_CONTAS); } catch (erro) { log(`Cofre de contas: ${erro.message}`); }
  try {
    hub.carregar(contas);
    hub.iniciar();
  } catch (erro) { log(erro.message); }
  // Grava a principal na primeira vez: sem isso, entrar de novo numa conta muda a ordem e a principal "pula" para outra.
  if (!modoDemo && hub.sessoes.size && !hub.sessoes.has(prefs.contaPrincipal)) {
    prefs.contaPrincipal = contaPrincipal();
    salvarPrefs();
  }
  // Config antiga (ligado sem lista de contas) vale para a principal: grava isso agora, para não mudar de conta depois.
  if (!modoDemo && reab.config.ativo && !Array.isArray(reab.config.contas) && prefs.contaPrincipal) {
    reab.config = { ...reab.config, contas: [prefs.contaPrincipal] };
    salvarReab();
  }
}

// Só o que a telinha precisa de cada evento de batalha.
function resumirEvento(e) {
  switch (e.k) {
    case 'spawn': return { tipo: 'spawn', nome: e.nome ?? null };
    case 'morte': return e.quem === 'selvagem'
      ? { tipo: 'abate', nome: e.nome ?? null, xp: e.xpTreinador ?? e.xp ?? 0, ouro: e.ouro ?? 0, raro: (e.drops ?? []).some((d) => [70000, 70011, 70012, 70013].includes(Number(d.itemId))) }
      : { tipo: 'desmaio' };
    case 'bola': return { tipo: 'bola', shiny: !!e.shiny, sucesso: !!e.sucesso };
    case 'capturado': return { tipo: 'captura', nome: e.pokemon?.nome ?? null, nivel: e.pokemon?.level ?? null, qualidade: e.pokemon?.quality ?? null, shiny: !!e.pokemon?.shiny };
    case 'fugiu': return { tipo: 'fugiu', nome: e.nome ?? null };
    case 'levelup': return { tipo: 'nivel', nivel: e.nivel ?? e.level ?? null };
    case 'evolucao': return { tipo: 'evolucao', nome: e.nome ?? null };
    default: return { tipo: e.k };
  }
}

let memoriaCache = { em: 0, mb: 0 };
function memoriaMB() {
  if (Date.now() - memoriaCache.em < 10_000) return memoriaCache.mb;
  memoriaCache = { em: Date.now(), mb: Math.round(app.getAppMetrics().reduce((t, m) => t + (m.memory?.workingSetSize ?? 0), 0) / 1024) };
  return memoriaCache.mb;
}

// Diagnóstico: memória de cada página (endereço sem parâmetros, nunca tokens) e de cada processo.
function memoriaPorPagina() {
  const metr = app.getAppMetrics();
  const porPid = new Map(metr.map((m) => [m.pid, m]));
  const mb = (m) => (m ? Math.round((m.memory?.workingSetSize ?? 0) / 1024) : null);
  // % de um núcleo do processador desde a leitura anterior (a primeira leitura depois de abrir conta desde o início).
  const cpu = (m) => (m ? Math.round((m.cpu?.percentCPUUsage ?? 0) * 10) / 10 : null);
  const paginas = webContents.getAllWebContents().map((wc) => {
    let endereco = '';
    try { const u = new URL(wc.getURL()); endereco = u.protocol === 'file:' ? 'janela do hub' : `${u.host}${u.pathname}`; } catch { /* sem endereço */ }
    const pid = wc.getOSProcessId();
    let quadros = [];
    try {
      quadros = wc.mainFrame.framesInSubtree.filter((f) => f !== wc.mainFrame).map((f) => {
        let host = '';
        try { host = new URL(f.url).host; } catch { /* sem endereço */ }
        return { host, pid: f.osProcessId };
      }).filter((f) => f.pid !== pid);
    } catch { /* página fechando */ }
    return { tipo: wc.getType(), endereco, pid, mb: mb(porPid.get(pid)), cpu: cpu(porPid.get(pid)), quadrosEmOutroProcesso: quadros };
  });
  return {
    totalMB: Math.round(metr.reduce((t, m) => t + (m.memory?.workingSetSize ?? 0), 0) / 1024),
    paginas: paginas.sort((a, b) => (b.mb ?? 0) - (a.mb ?? 0)),
    processos: metr.map((m) => ({ pid: m.pid, tipo: m.type, nome: m.name ?? m.serviceName ?? '', mb: mb(m), cpu: cpu(m) })).sort((a, b) => b.mb - a.mb),
    cpuTotal: Math.round(metr.reduce((t, m) => t + (m.cpu?.percentCPUUsage ?? 0), 0) * 10) / 10,
  };
}

// Oficiais ao vivo segundo a conta do jogo (a primeira conta que tiver a lista).
function oficiaisAoVivo() {
  const principal = contaPrincipal();
  const contas = [...hub.sessoes.values()].map((s) => s.resumo()).sort((a, b) => (b.nick === principal) - (a.nick === principal));
  const c = contas.find((x) => x.lives?.twitch || x.lives?.kick);
  return {
    twitch: (c?.lives?.twitch?.aoVivo ?? []).filter((o) => o.canal),
    kick: (c?.lives?.kick?.aoVivo ?? []).filter((o) => o.canal),
  };
}

// ---------- reabastecer sozinho ----------
const ARQUIVO_REAB = join(PASTA_DADOS, 'reabastecer.json');
function carregarReab() {
  try {
    const j = JSON.parse(readFileSync(ARQUIVO_REAB, 'utf8'));
    return { config: normalizarConfig(j.config ?? CONFIG_PADRAO), gasto: j.gasto ?? {}, historico: Array.isArray(j.historico) ? j.historico : [], bloqueios: j.bloqueios && typeof j.bloqueios === 'object' ? { ...j.bloqueios } : {} };
  } catch { return { config: normalizarConfig(CONFIG_PADRAO), gasto: {}, historico: [], bloqueios: {} }; }
}
const reab = carregarReab();
const reabPendentes = new Map(); // nick -> Map(chave -> compra sem confirmação)
const reabFalhas = new Map(); // nick|chave -> falhas seguidas (cada conta conta as suas)
const reabAvisos = new Map(); // nick -> avisos da última rodada
let reabUltimoMotivo = '';
function salvarReab() {
  try { escreverSeguro(ARQUIVO_REAB, JSON.stringify(reab, null, 1)); } catch { /* sem disco */ }
}
const gastoHoje = (nick) => (reab.gasto[nick]?.dia === diaDe(Date.now()) ? reab.gasto[nick].ouro : 0);
function somarGasto(nick, v) {
  const d = diaDe(Date.now());
  reab.gasto[nick] = { dia: d, ouro: Math.max(0, gastoHoje(nick) + v) };
}

// As regras como valem nesta conta (sem as que pararam nela por falhas seguidas).
const regrasDe = (nick) => regrasDaConta(reab.config.regras, nick, reab.bloqueios);
function rodadaReabastecer() {
  if (!hub || modoDemo) return;
  for (const [nick, s] of hub.sessoes) {
    const pend = reabPendentes.get(nick) ?? new Map();
    reabPendentes.set(nick, pend);
    const conta = s.conta;
    // Confere as compras feitas: o estoque subiu? Se não subiu em 90 s, a compra não valeu.
    const agoraReab = Date.now();
    for (const [chave, p] of pend) {
      // Fora do ar (tela do jogo aberta, queda) o hub não vê o estoque: o prazo de 90 s fica parado.
      const fim = conferirPendente(p, { online: s.status === 'online', conexao: s.idDaConexao, estoque: estoqueDe(p.regra, conta), agora: agoraReab });
      if (fim === 'espera') continue;
      pend.delete(chave);
      if (fim === 'confirmada') {
        reabFalhas.set(`${nick}|${chave}`, 0);
        delete reab.bloqueios[`${nick}|${chave}`]; // voltou a funcionar (compra sua): a regra volta nesta conta
        p.registro.confirmado = true;
        lancar({ nick, moeda: 'ouro', valor: -p.custo, cat: 'lojaOuro', desc: `${p.qtd.toLocaleString('pt-BR')} ${p.regra.nome}${p.manual ? ' (compra sua)' : ' (reabastecer)'}`, ref: `loja:${nick}:${p.registro.em}:${p.chave}` });
        log(`${p.manual ? 'Loja de ouro' : 'Reabastecer'}: ${p.qtd} ${p.regra.nome} confirmadas no estoque`);
      } else if (fim === 'sem-prova') {
        // Não estorna o limite do dia nem conta como falha: a compra pode ter valido.
        p.registro.semProva = true;
        log(`${p.manual ? 'Loja de ouro' : 'Reabastecer'}: a conexão caiu durante a compra de ${p.regra.nome} e não deu para confirmar${p.manual ? ': confira no jogo' : '; o gasto continua contado no limite do dia'}`);
      } else {
        p.registro.confirmado = false;
        if (p.manual) { log(`Loja de ouro: a sua compra de ${p.regra.nome} não apareceu no estoque`); salvarReab(); continue; }
        somarGasto(nick, -p.custo);
        const n = (reabFalhas.get(`${nick}|${chave}`) ?? 0) + 1;
        reabFalhas.set(`${nick}|${chave}`, n);
        log(`Reabastecer: a compra de ${p.regra.nome} não apareceu no estoque (${n}ª vez)`);
        if (n >= FALHAS_PARA_DESLIGAR) {
          reab.bloqueios[`${nick}|${chave}`] = agoraReab;
          log(`Reabastecer: parei a compra de ${p.regra.nome} em ${nick} depois de ${n} falhas seguidas. Confira na aba Poções e bolas.`);
          mostrarAviso({ tipo: 'reabastecer', titulo: `${nick}: Reabastecer parou ${p.regra.nome}`, texto: `A compra não apareceu no estoque ${n} vezes seguidas. As outras contas continuam. Confira na aba Poções e bolas.`, alvo: 'conta:estoque' });
        }
      }
      salvarReab();
    }
    if (!reabLigadoPara(nick) || s.status !== 'online' || hub.guardiao.parado) continue;
    const { compras, avisos } = planejar({ config: { ...reab.config, regras: regrasDe(nick), ativo: true }, conta, catalogos: caca.catalogos(nick), gastoHoje: gastoHoje(nick), pendentes: pend });
    reabAvisos.set(nick, [...avisos, ...avisosDeBloqueio(reab.config.regras, nick, reab.bloqueios)]);
    for (const c of compras) {
      const d = hub.comando(nick, c.msg);
      if (!d.ok) {
        if (d.motivo !== reabUltimoMotivo) log(`Reabastecer: o Guardião segurou a compra de ${c.regra.nome} (${d.motivo})`);
        reabUltimoMotivo = d.motivo;
        continue;
      }
      reabUltimoMotivo = '';
      const registro = { em: Date.now(), nick, nome: c.regra.nome, qtd: c.qtd, custo: c.custo, estoqueAntes: c.estoqueAntes, confirmado: null };
      reab.historico.unshift(registro);
      reab.historico.length = Math.min(reab.historico.length, 50);
      pend.set(c.chave, { ...c, em: Date.now(), conexao: s.idDaConexao, registro });
      somarGasto(nick, c.custo);
      log(`Reabastecer: comprando ${c.qtd} ${c.regra.nome} por ${c.custo.toLocaleString('pt-BR')} de ouro (estoque em ${c.estoqueAntes.toLocaleString('pt-BR')})`);
      salvarReab();
    }
  }
}

// ---------- compras pelo hub: Mercado da Comunidade e loja de ouro ----------
// Toda compra sai do seu clique (o Guardião só deixa passar market.comprar e market.comprarLote logo depois
// dele) ou de uma regra sua da compra automática, com os mesmos pedidos da tela oficial. Em Gemas, só com a opção ligada em Preferências > Compras.
const ARQUIVO_COMPRAS = join(PASTA_DADOS, 'compras.json');
const compras = new RegistroDeCompras(lerJsonDe(ARQUIVO_COMPRAS, []));
const salvarCompras = () => { try { escreverSeguro(ARQUIVO_COMPRAS, JSON.stringify(compras.paraSalvar())); } catch { /* sem disco */ } };
const cotacoes = new Map(); // nick -> { seq, itemId, moeda, pedidaEm, cotacao, espera }
let seqCotacao = 0;
const pedeCodigoNaCompra = new Set(); // contas que pediram o código de duas etapas para comprar (até fechar o hub)
const saldoDe = (nick, moeda) => { const c = hub?.sessoes.get(nick)?.conta; return Math.floor(Number(moeda === 'orb' ? c?.orbs : c?.gold) || 0); };
const minhasContas = () => (hub ? [...hub.sessoes.keys()] : []);
const comTextoDoEstado = (r) => ({ ...r, estadoTexto: TEXTO_ESTADO[r.estado] ?? r.estado });
const gemasLiberadas = () => prefs.compras?.gemas === true;

function contextoDeCompras() {
  return {
    ok: true,
    principal: contaPrincipal(),
    gemas: gemasLiberadas(),
    parado: hub?.guardiao.parado ?? false,
    contas: [...(hub?.sessoes.values() ?? [])].map((s) => ({ nick: s.nick, online: s.status === 'online', status: s.status, ouro: saldoDe(s.nick, 'gold'), gemas: saldoDe(s.nick, 'orb'), pedeCodigo: pedeCodigoNaCompra.has(s.nick) })),
    historico: compras.daConta(null, 20).map(comTextoDoEstado),
  };
}

function conferirContaParaComprar(nick, { mercado = true } = {}) {
  const s = hub?.sessoes.get(nick);
  if (!s) return 'conta desconhecida';
  if (s.status !== 'online') return 'a conta não está online pela conexão leve (com a tela do jogo aberta, compre por lá)';
  if (hub.guardiao.parado) return 'Parar tudo está ligado';
  if (mercado && pedeCodigoNaCompra.has(nick)) return 'esta conta pede o código de duas etapas para comprar no Mercado: compre pela janela do jogo';
  return null;
}

function comprarAnuncio(nick, anuncioId) {
  const motivo = conferirContaParaComprar(nick);
  if (motivo) return { ok: false, motivo };
  const a = potencial.anuncios.get(anuncioId) ?? potencial.anuncios.get(Number(anuncioId));
  if (!a) return { ok: false, motivo: 'o anúncio não está mais na lista: leia a vitrine de novo' };
  if (ehContaSua(a.vendedor, [nick])) return { ok: false, motivo: 'o anúncio é desta mesma conta' };
  // Coleção cheia (o jogo guarda no máximo 5.000): o pokémon comprado não teria onde entrar.
  const teto = tetoDaConta(hub.sessoes.get(nick)?.conta);
  if (teto?.nivelColecao === 'cheio') return { ok: false, motivo: `a Coleção desta conta está cheia (${teto.colecao.toLocaleString('pt-BR')} de ${teto.maxColecao.toLocaleString('pt-BR')}): libere espaço no jogo antes de comprar pokémon` };
  const p = pedidoDoAnuncio(a, { gemasLiberadas: gemasLiberadas(), saldo: saldoDe(nick, a.moeda) });
  if (!p.ok) return p;
  hub.guardiao.autorizar(nick, 'market.comprar');
  const d = hub.comando(nick, p.msg);
  if (!d.ok) return d;
  const daCasa = ehContaSua(a.vendedor, minhasContas());
  const r = compras.anotar({ nick, tipo: 'anuncio', descricao: `${a.shiny ? 'Shiny ' : ''}${a.nome ?? 'pokémon'}${a.nivel ? ` nível ${a.nivel}` : ''}`, moeda: a.moeda, valor: p.total, qtd: 1, anuncioId: a.id, vendedor: a.vendedor, daCasa });
  salvarCompras();
  log(`${nick}: compra no Mercado enviada: ${r.descricao} por ${p.total.toLocaleString('pt-BR')} ${a.moeda === 'orb' ? 'gemas' : 'de ouro'}${daCasa ? ' (anúncio de conta sua)' : ''}`);
  return { ok: true, registro: comTextoDoEstado(r), contexto: contextoDeCompras() };
}

function pedirCotacao(nick, { itemId, moeda, qtd } = {}) {
  const motivo = conferirContaParaComprar(nick);
  if (motivo) return Promise.resolve({ ok: false, motivo });
  if (moeda === 'orb' && !gemasLiberadas()) return Promise.resolve({ ok: false, motivo: 'compra em Gemas desligada (ligue em Preferências > Compras)' });
  const antes = cotacoes.get(nick);
  if (antes?.espera) return Promise.resolve({ ok: false, motivo: 'esperando o preço anterior' });
  if (antes?.pedidaEm && Date.now() - antes.pedidaEm < 2000) return Promise.resolve({ ok: false, motivo: 'espere 2 s entre um preço e outro' });
  const p = pedidoDeCotacao({ itemId, moeda, qtd, seq: ++seqCotacao });
  if (!p.ok) return Promise.resolve(p);
  const d = hub.comando(nick, p.msg);
  if (!d.ok) return Promise.resolve(d);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      const c = cotacoes.get(nick);
      if (c?.seq === p.msg.seq) cotacoes.set(nick, { ...c, espera: null });
      resolve({ ok: false, motivo: 'o jogo não respondeu o preço; tente de novo' });
    }, ESPERA_COTACAO_MS);
    cotacoes.set(nick, { seq: p.msg.seq, itemId: p.msg.itemId, moeda: p.msg.moeda, pedidaEm: Date.now(), cotacao: null, espera: { resolve, timer } });
  });
}

function receberCotacao({ nick, cotacao }) {
  const c = cotacoes.get(nick);
  if (!c?.espera) return;
  const cot = normalizarCotacao(cotacao);
  if (cot.seq !== c.seq) return;
  clearTimeout(c.espera.timer);
  const guardada = { ...cot, recebidaEm: Date.now() };
  cotacoes.set(nick, { ...c, cotacao: guardada, espera: null });
  const nomes = minhasContas();
  c.espera.resolve({ ok: true, cotacao: { ...guardada, preso: presoNaCompra(cot.itemId), nome: nomeDoItem(cot.itemId) ?? `Item ${cot.itemId}`, saldo: saldoDe(nick, cot.moeda), daCasa: [...new Set(guardada.vendedores.filter((v) => ehContaSua(v.vendedor, nomes)).map((v) => v.vendedor))] } });
}

function comprarLote(nick, seq) {
  const motivo = conferirContaParaComprar(nick);
  if (motivo) return { ok: false, motivo };
  const c = cotacoes.get(nick);
  if (!c?.cotacao || c.cotacao.seq !== Number(seq)) return { ok: false, motivo: 'peça o preço de novo' };
  const cot = c.cotacao;
  const p = pedidoDoLote(cot, { gemasLiberadas: gemasLiberadas(), saldo: saldoDe(nick, cot.moeda) });
  if (!p.ok) return p;
  hub.guardiao.autorizar(nick, 'market.comprarLote');
  const d = hub.comando(nick, p.msg);
  if (!d.ok) return d;
  cotacoes.delete(nick);
  const nome = nomeDoItem(cot.itemId) ?? `Item ${cot.itemId}`;
  const daCasa = cot.vendedores.some((v) => ehContaSua(v.vendedor, minhasContas()));
  const r = compras.anotar({ nick, tipo: 'lote', descricao: `${cot.qtd.toLocaleString('pt-BR')}× ${nome}`, moeda: cot.moeda, valor: cot.total, qtd: cot.qtd, itemId: cot.itemId, daCasa });
  salvarCompras();
  log(`${nick}: compra em quantidade no Mercado enviada: ${r.descricao} por até ${cot.total.toLocaleString('pt-BR')} ${cot.moeda === 'orb' ? 'gemas' : 'de ouro'}${daCasa ? ' (inclui anúncio de conta sua)' : ''}`);
  return { ok: true, registro: comTextoDoEstado(r), contexto: contextoDeCompras() };
}

function receberResultadoDeCompra(nick, e) {
  if (e.k === 'tfaPedir' && e.acao === 'compra' && !pedeCodigoNaCompra.has(nick)) {
    pedeCodigoNaCompra.add(nick);
    log(`${nick}: o jogo pediu o código de duas etapas para comprar no Mercado; o hub não mexe no código: compre pela janela do jogo`);
  }
  const r = compras.aoEvento(nick, e);
  if (!r) return;
  salvarCompras();
  lancarCompra(r);
  if (compraAuto.aoFechar(r)) salvarCompraAuto();
  log(`${nick}: compra no Mercado (${r.descricao}): ${TEXTO_ESTADO[r.estado] ?? r.estado}${r.detalhe ? ` (${r.detalhe})` : ''}`);
  if (r.regra && !['comprada', 'codigo'].includes(r.estado)) return; // sorteio perdido por uma regra: só no registro
  const aviso = avisoDaCompra(r);
  if (aviso) mostrarAviso(aviso);
}
// ---------- compra automática no Mercado: regras suas, só em ouro, desligada por padrão ----------
const ARQUIVO_COMPRA_AUTO = join(PASTA_DADOS, 'compra-automatica.json');
const compraAuto = new CompraAutomatica(lerJsonDe(ARQUIVO_COMPRA_AUTO, {}));
const salvarCompraAuto = () => { try { escreverSeguro(ARQUIVO_COMPRA_AUTO, JSON.stringify(compraAuto.paraSalvar())); } catch { /* sem disco */ } };
const FOLGA_PARA_LER = 4; // comandos livres no minuto que a leitura deixa para a compra e o resto do hub

const contextoDaCompraAuto = (nick) => {
  const mod = caca.jogo?.mod;
  const especies = caca.jogo?.especies;
  return { minhasContas: minhasContas(), desvio: hub?.sessoes.get(nick)?.desvioDoRelogio ?? 0, notaDe: (f) => notaNaEvolucaoFinal(f, { mod, especies })?.atual ?? null };
};
function receberItemDoMercado(e) { compraAuto.receberItem(e, contextoDaCompraAuto(e.nick)); }

function enviarPorRegra({ nick, anuncio, qtd, regra }) {
  if (regra.tipo === 'pokemon' && tetoDaConta(hub.sessoes.get(nick)?.conta)?.nivelColecao === 'cheio') return { ok: false, motivo: 'a Coleção desta conta está cheia' };
  const agora = Date.now() - (hub.sessoes.get(nick)?.desvioDoRelogio ?? 0); // a retenção acaba na hora do jogo
  const p = pedidoDoAnuncio(anuncio, { saldo: saldoDe(nick, 'gold'), qtd, agora });
  if (!p.ok) return { ok: false, motivo: p.motivo, tentar: p.retencaoMs > 0 };
  if (hub.guardiao.folga(nick) < 1) return { ok: false, motivo: 'limite de comandos por minuto', tentar: true };
  // Um pedido por vez em cada conta: a recusa do jogo não diz de qual anúncio é.
  if (compras.pendentes(nick).some((r) => r.estado === 'enviada' && Date.now() - r.em < 10_000)) return { ok: false, motivo: 'esperando a resposta da compra anterior', tentar: true };
  hub.guardiao.autorizarRegra(nick, p.msg);
  const d = hub.comando(nick, p.msg);
  if (!d.ok) return d;
  const r = compras.anotar({ nick, tipo: 'anuncio', descricao: `${regra.tipo === 'item' ? `${p.msg.qtd.toLocaleString('pt-BR')}× ` : ''}${anuncio.nome}`, moeda: 'gold', valor: p.total, qtd: p.msg.qtd, anuncioId: anuncio.id, itemId: regra.itemId ?? null, vendedor: anuncio.vendedor, regra: regra.id });
  salvarCompras();
  log(`${nick}: compra automática enviada (${nomeDaRegra(regra)}): ${r.descricao} por ${p.total.toLocaleString('pt-BR')} de ouro`);
  return { ok: true, n: r.n };
}

// A cada segundo: faz os pedidos cuja retenção acabou e, no ritmo do monitor (uma leitura a cada 5 s no total,
// 10 s por conta), a próxima leitura que as regras pedem.
function rodadaCompraAuto(agora = Date.now()) {
  if (!hub || modoDemo) return;
  hub.guardiao.compraAutomatica = compraAuto.config.ativo;
  if (!compraAuto.config.ativo || hub.guardiao.parado) return;
  const feitos = compraAuto.disparar({
    minhasContas: minhasContas(),
    contaDe: (nick) => {
      const motivo = conferirContaParaComprar(nick);
      if (motivo) return { motivo };
      const saldoEm = hub.sessoes.get(nick)?.saldoEm ?? 0;
      // Compra sua, pelo clique, que o saldo do jogo ainda não mostra.
      const suas = compras.lista.filter((r) => r.nick === nick && !r.regra && r.moeda === 'gold' && (['enviada', 'sorteio'].includes(r.estado) || (['comprada', 'parcial', 'sem-resposta'].includes(r.estado) && (r.fimEm ?? 0) >= saldoEm))).reduce((s, r) => s + r.valor, 0);
      return { ouro: saldoDe(nick, 'gold') - suas, saldoEm };
    },
    enviar: enviarPorRegra,
  });
  if (feitos.length) salvarCompraAuto();
  for (const f of feitos) if (!f.ok) log(`Compra automática (${nomeDaRegra(f.regra)}): não comprou ${f.anuncio.nome} por ${f.anuncio.preco.toLocaleString('pt-BR')} (${f.motivo})`);
  const lendoVitrine = potencial.esperando && agora - potencial.esperando.em < potencial.esperaMs;
  if ((compraAuto.proximoEm() ?? 1e9) < 1_500 || lendoVitrine || agora - avaliador.ultimoEnvio < INTERVALO_PK_MS) return;
  // Com o monitor ligado, uma em cada três leituras fica para ele.
  if (mercado.config.ativo && avaliador.seguidasDaRegra >= 2 && agora - avaliador.ultimoEnvio < INTERVALO_PK_MS + 12_000) return;
  const nick = nickDoMercado(agora);
  if (!nick || hub.guardiao.folga(nick) <= FOLGA_PARA_LER) return;
  const leitura = compraAuto.proximaLeitura();
  if (!leitura) return;
  const seguidas = avaliador.seguidasDaRegra ?? 0;
  anotarLeitura(nick, agora);
  avaliador.seguidasDaRegra = seguidas >= 2 ? 1 : seguidas + 1;
  if (hub.comando(nick, leitura.msg).ok) compraAuto.leituraEnviada(leitura, nick);
}

function estadoDaCompraAuto() {
  const contas = minhasContas();
  return {
    ok: true,
    config: compraAuto.config,
    regras: compraAuto.resumo().map((r) => ({ ...r, preso: r.itemId ? presoNaCompra(r.itemId) : false, contaFora: hub?.sessoes.get(r.nick)?.status !== 'online' })),
    contas: contas.map((nick) => ({ nick, ouro: saldoDe(nick, 'gold'), gastoHoje: compraAuto.gastoHoje(nick), pedeCodigo: pedeCodigoNaCompra.has(nick) })),
    principal: contaPrincipal(),
    historico: compras.lista.filter((r) => r.regra).slice(0, 15).map(comTextoDoEstado),
    catalogo: estadoMercado().catalogo,
  };
}
function salvarRegrasDaCompraAuto(config) {
  const antes = compraAuto.config.ativo;
  const contas = new Set(minhasContas());
  const nova = compraAuto.salvarConfig({ ...config, regras: (Array.isArray(config?.regras) ? config.regras : []).filter((r) => contas.has(r?.nick) || compraAuto.regra(r?.id)) });
  salvarCompraAuto();
  if (hub) hub.guardiao.compraAutomatica = nova.ativo;
  if (antes !== nova.ativo) log(`Compra automática no Mercado ${nova.ativo ? 'ligada' : 'desligada'}`);
  return estadoDaCompraAuto();
}

// Compra que o jogo confirmou vira saída no livro-caixa (com a quantidade, para o lucro de quando vender).
function lancarCompra(r) {
  if (!r || !['comprada', 'parcial'].includes(r.estado) || !(r.valor > 0)) return;
  lancar({ nick: r.nick, moeda: moedaDoJogo(r.moeda), valor: -r.valor, cat: 'compraMercado', desc: r.descricao, ref: `compra:${r.n}:${r.em}`, qtd: r.qtdComprada ?? r.qtd ?? 1 });
}

// Venda no Mercado, venda ao NPC e diamantes que entraram viram linha do livro-caixa; shiny e drop raro, da galeria.
function anotarNoLivroEGaleria(nick, e) {
  if (!e?.k) return;
  if (e.k === 'marketVendido' && Number(e.valor) > 0) lancar({ nick, moeda: moedaDoJogo(e.moeda), valor: Number(e.valor), cat: 'vendaMercado', desc: String(e.descricao ?? 'Venda') });
  else if (e.k === 'venda' && Number(e.ganho) > 0) lancar({ nick, moeda: 'ouro', valor: Number(e.ganho), cat: 'vendaNpc', desc: String(e.nome ?? 'Pokémon') });
  else if (e.k === 'votoCreditado' && Number(e.qtd) > 0) lancar({ nick, moeda: 'diamantes', valor: Number(e.qtd), cat: 'diamantesVoto', desc: 'Voto no IdleHub' });
  else if (e.k === 'diamantesCreditados' && Number(e.qtd)) lancar({ nick, moeda: 'diamantes', valor: Number(e.qtd), cat: e.metodo === 'admin' ? 'diamantesAjuste' : 'diamantesComprados', desc: e.metodo === 'admin' ? 'Ajuste da equipe do jogo' : 'Compra de diamantes' });
  const s = hub?.sessoes.get(nick);
  const slug = s?.conta?.huntSlug ?? null;
  let hunt = null;
  if (slug) { try { hunt = { slug, nome: caca.xpBaseDaHunt(nick, slug)?.nome ?? null }; } catch { hunt = { slug, nome: null }; } }
  if (galeria.aoEvento(nick, e, { hunt, nomeDoItem }).length) galeriaMudou = true;
}


// Compra na loja de ouro (poções, revives e pokébolas) com o seu clique: o mesmo shop.buy do reabastecer, sem
// contar no limite do dia dele. O hub confere no estoque se a compra entrou, como nas compras do reabastecer.
function comprarNaLoja(nick, { kind, id, qtd } = {}) {
  const motivo = conferirContaParaComprar(nick, { mercado: false });
  if (motivo) return { ok: false, motivo };
  const s = hub.sessoes.get(nick);
  const op = opcoesDeCompra(s.conta ?? {}, caca.catalogos(nick));
  const o = [...op.pocoes, ...op.revives, ...op.bolas].find((x) => x.kind === kind && x.id === Number(id));
  if (!o) return { ok: false, motivo: 'este item não está na loja de ouro' };
  const n = Math.floor(Number(qtd));
  if (!(n >= 1 && n <= 9999)) return { ok: false, motivo: 'de 1 a 9.999 por compra (o máximo da loja do jogo)' };
  const custo = n * o.preco;
  if (custo > saldoDe(nick, 'gold')) return { ok: false, motivo: `ouro insuficiente: custa ${custo.toLocaleString('pt-BR')}` };
  const pend = reabPendentes.get(nick) ?? new Map();
  reabPendentes.set(nick, pend);
  const chave = `${o.kind}:${o.id}`;
  if (pend.has(chave)) return { ok: false, motivo: 'a última compra deste item ainda está sendo conferida no estoque; espere 1 min' };
  const regra = { kind: o.kind, id: o.id, nome: o.nome };
  const estoqueAntes = estoqueDe(regra, s.conta);
  const d = hub.comando(nick, { t: 'shop.buy', kind: o.kind, id: o.id, qty: n });
  if (!d.ok) return d;
  const registro = { em: Date.now(), nick, nome: o.nome, qtd: n, custo, estoqueAntes, confirmado: null, manual: true };
  reab.historico.unshift(registro);
  reab.historico.length = Math.min(reab.historico.length, 50);
  pend.set(chave, { regra, chave, qtd: n, custo, estoqueAntes, em: Date.now(), conexao: s.idDaConexao, registro, manual: true });
  salvarReab();
  log(`${nick}: compra na loja de ouro (seu clique): ${n} ${o.nome} por ${custo.toLocaleString('pt-BR')} de ouro`);
  return { ok: true };
}

// ---------- diamantes do Discord: resgate de código e a tag IDLE ----------
// O hub não entra no seu Discord: você copia o código do #reedem-codes e o hub manda o mesmo /resgatar do chat.
const ARQUIVO_RESGATES = join(PASTA_DADOS, 'discord-resgates.json');
const resgates = new RegistroDiscord(lerJsonDe(ARQUIVO_RESGATES, {}));
const salvarResgates = () => { try { escreverSeguro(ARQUIVO_RESGATES, JSON.stringify(resgates.paraSalvar())); } catch { /* sem disco */ } };

function estadoDosResgates(nick) {
  const s = hub?.sessoes.get(nick);
  const sit = resgates.situacao[nick] ?? null;
  return {
    ok: true,
    nick,
    online: s?.status === 'online',
    diamantes: Number(s?.conta?.diamonds) || 0,
    situacao: sit ? { ...sit, texto: TEXTO_SITUACAO[sit.situacao] ?? sit.situacao } : null,
    registros: resgates.daConta(nick, 12),
    diamantes30d: resgates.diamantesDaConta(nick, Date.now() - 30 * 86_400_000),
    pendente: !!resgates.pendente(nick),
    presa: resgates.presa(nick),
  };
}

function resgatarCodigo(nick, bruto, { confirmado = false } = {}) {
  const motivo = conferirContaParaComprar(nick, { mercado: false });
  if (motivo) return { ok: false, motivo };
  // Convide & Ganhe: o primeiro código prende a conta àquele Discord para sempre. Sem a sua confirmação, não sai.
  if (!resgates.presa(nick) && !confirmado) {
    const outras = resgates.contasPresas().filter((n) => n !== nick);
    return {
      ok: false, precisaConfirmar: true,
      motivo: `Primeiro código desta conta: ${nick} fica presa ao Discord deste código para sempre (o jogo não desfaz).${outras.length ? ` Já presas a um Discord: ${outras.join(', ')}. Se o código for do mesmo Discord de uma delas, ele só vale lá.` : ''}`,
    };
  }
  const mod = caca?.jogo?.mod?.convites ?? null;
  const codigo = normalizarCodigo(bruto);
  if (!codigoValido(codigo, mod)) return { ok: false, motivo: 'o código tem 10 letras e números: copie do #reedem-codes no Discord' };
  if (resgates.pendente(nick)) return { ok: false, motivo: 'o último código desta conta ainda está esperando a resposta do jogo' };
  hub.guardiao.autorizar(nick, 'convite.resgatar');
  const d = hub.comando(nick, { t: 'convite.resgatar', codigo });
  if (!d.ok) return d;
  if (!resgates.presa(nick) && confirmado) { resgates.marcarPresa(nick); log(`${nick}: você confirmou que esta conta fica presa ao Discord do código`); }
  const r = resgates.anotarResgate(nick, codigo);
  salvarResgates();
  log(`${nick}: código do Discord enviado ao jogo (${r.codigo})`);
  return estadoDosResgates(nick);
}

function receberConvite({ nick, ...m }) {
  const r = resgates.aoConvite(nick, m);
  salvarResgates();
  if (r.diamantes > 0) lancar({ nick, moeda: 'diamantes', valor: r.diamantes, cat: 'diamantesDiscord', desc: 'Código do Discord', ref: `discord:${nick}:${r.em}` });
  log(`${nick}: Discord: ${r.texto}`);
}

function receberAvisoDoJogo({ nick, chave, params }) {
  if (ehAvisoDoDiscord(chave)) {
    const r = resgates.anotarAviso(nick, chave, params ?? {});
    salvarResgates();
    if (r.diamantes > 0) lancar({ nick, moeda: 'diamantes', valor: r.diamantes, cat: 'diamantesDiscord', desc: /^impulso/.test(chave) ? 'Impulso no Discord' : 'Tag IDLE do Discord', ref: `discord:${nick}:${r.em}` });
    if (r.texto) log(`${nick}: Discord: ${r.texto}`);
    return;
  }
  const r = compras.aoAviso(nick, chave);
  if (r) {
    salvarCompras();
    if (compraAuto.aoFechar(r)) salvarCompraAuto();
    log(`${nick}: compra no Mercado (${r.descricao}): ${TEXTO_ESTADO[r.estado]}${r.detalhe ? ` (${r.detalhe})` : ''}`);
  }
}

function rodadaCompras() {
  const mexidas = compras.vencer();
  if (mexidas.length) { salvarCompras(); if (mexidas.filter((r) => compraAuto.aoFechar(r)).length) salvarCompraAuto(); for (const r of mexidas) { log(`${r.nick}: compra no Mercado (${r.descricao}): sem resposta do jogo; confira no Mercado do jogo`); const aviso = avisoDaCompra(r); if (aviso) mostrarAviso(aviso); } }
  const antes = JSON.stringify(resgates.lista.slice(0, 5));
  resgates.vencer();
  if (JSON.stringify(resgates.lista.slice(0, 5)) !== antes) salvarResgates();
}

function estadoReab(nick) {
  const s = hub.sessoes.get(nick);
  const conta = s?.conta ?? {};
  const cat = caca.catalogos(nick);
  return {
    ok: true,
    config: { ...reab.config, ativo: reabLigadoPara(nick) },
    nick,
    regras: reab.config.regras.map((r) => ({ ...r, preco: precoDe(r, cat), estoque: estoqueDe(r, conta), pendente: reabPendentes.get(nick)?.has(`${r.kind}:${r.id}`) ?? false })),
    opcoes: opcoesDeCompra(conta, cat),
    ouro: Number(conta.gold) || 0,
    gastoHoje: gastoHoje(nick),
    historico: reab.historico.filter((h) => h.nick === nick).slice(0, 10),
    avisos: reabAvisos.get(nick) ?? [],
    projecao: projecaoReab(nick),
    online: s?.status === 'online',
    parado: hub.guardiao.parado,
  };
}

// ---------- bônus das lives: o que cada plataforma oferece (vem do estado do jogo) ----------
function bonusDasLives() {
  // Os bônus das lives valem para a conta principal (é nela que você vincula a Twitch e a Kick no jogo).
  const p = hub.sessoes.get(contaPrincipal());
  const s = p?.conta?.twitch || p?.conta?.kick ? p : [...hub.sessoes.values()].find((x) => x.conta?.twitch || x.conta?.kick);
  const de = (p) => {
    const l = s?.conta?.[p];
    return l ? { recompensas: Array.isArray(l.recompensas) ? l.recompensas : [], minutos: Number(l.minutos) || 60, pct: Number(l.pct) || 0, bonus: l.bonus ?? l.bonusAte ?? {}, pacotes: Array.isArray(l.pacotes) ? l.pacotes : [] } : null;
  };
  return { twitch: de('twitch'), kick: de('kick') };
}

function livesComResgate() {
  const b = bonusDasLives();
  const agora = Date.now();
  return (lives?.estado() ?? []).map((l) => {
    const info = b[l.plataforma];
    return {
      ...l,
      esperadoH: ritmoEsperado(l.plataforma, { comBau: l.comBau }),
      abaixo: l.canal && !l.assistindo ? ritmoBaixo({ plataforma: l.plataforma, pontosH: l.pontosH, horas: l.horasDoRitmo, comBau: l.comBau }) : null,
      resgate: info && l.canal ? previsaoDeResgate({ recompensas: info.recompensas, saldo: l.saldo, pontosH: l.pontosH, plataforma: l.plataforma, bonusAte: info.bonus, comBau: l.comBau, agora, pacotes: info.pacotes }) : [],
      minutosDoBonus: info?.minutos ?? null,
      pctDoBonus: info?.pct ?? null,
    };
  });
}

// ---------- monitor do mercado (só leitura) ----------
const ARQUIVO_MERCADO = join(PASTA_DADOS, 'mercado.json');
const ARQUIVO_PRECOS = join(PASTA_DADOS, 'mercado-precos.json');
const mercado = (() => {
  let config = MERCADO_PADRAO;
  let precos = { em: 0, linhas: [], historico: {} };
  try { config = JSON.parse(readFileSync(ARQUIVO_MERCADO, 'utf8')); } catch { /* primeira vez */ }
  try { precos = { historico: {}, ...JSON.parse(readFileSync(ARQUIVO_PRECOS, 'utf8')) }; } catch { /* primeira vez */ }
  return { config: normalizarMercado(config), precos, pedidoEm: 0, ultimoPedidoOk: null };
})();
function salvarMercado() {
  try { escreverSeguro(ARQUIVO_MERCADO, JSON.stringify(mercado.config, null, 1)); } catch { /* sem disco */ }
}
function pedirMercado(nick = null) {
  const alvo = nick ?? [...hub.sessoes.entries()].find(([, s]) => s.status === 'online')?.[0];
  if (!alvo) return { ok: false, motivo: 'nenhuma conta online pela conexão leve (com a tela do jogo aberta ela fica pausada)' };
  anotarLeitura(alvo, Date.now());
  const d = hub.comando(alvo, { t: 'market.itens' });
  mercado.pedidoEm = Date.now();
  mercado.ultimoPedidoOk = d.ok;
  return d;
}
function receberMercado({ nick, resumo, medias, em }) {
  const daCompraAuto = compraAuto.espera('itens', nick);
  compraAuto.receberResumo(resumo);
  // Leitura pedida pela compra automática (a cada 30 s): o monitor só aproveita no intervalo dele.
  if (daCompraAuto && (!mercado.config.ativo || em - (mercado.precos.em || 0) < mercado.config.aCadaMin * 60_000)) return;
  // O hub só pede de 5 em 5 min; se o jogo mandar de novo logo em seguida, ignora (economiza disco).
  if (em - (mercado.precos.em || 0) < 30_000) return;
  const linhas = linhasDoMercado(resumo, medias);
  mercado.precos.em = em;
  mercado.precos.linhas = [...linhas.values()];
  // Menor anúncio de cada item em cada leitura (até 80 leituras): mostra o que é preço de sempre e o que é oferta.
  const minimos = (mercado.precos.minimos ??= {});
  for (const l of linhas.values()) {
    const h = (minimos[l.itemId] ??= []);
    h.push([em, l.minGold, l.minOrb]);
    if (h.length > 80) h.splice(0, h.length - 80);
  }
  // Histórico só dos observados (o resumo inteiro fica só a última leitura).
  for (const o of mercado.config.observados) {
    const l = linhas.get(o.itemId);
    if (!l) continue;
    const h = (mercado.precos.historico[o.itemId] ??= []);
    h.push([em, l.minGold, l.minOrb, l.anuncios]);
    if (h.length > 500) h.splice(0, h.length - 500);
  }
  try { escreverSeguro(ARQUIVO_PRECOS, JSON.stringify(mercado.precos)); } catch { /* sem disco */ }
  const abaixo = mercado.config.observados.filter((o) => situacaoObservado(o, linhas.get(o.itemId)).abaixo);
  log(`Mercado: preços lidos (${linhas.size} itens)${abaixo.length ? `; abaixo do seu alvo: ${abaixo.map((o) => o.nome).join(', ')}` : ''}`);
}
// ---------- valor dos pokémon: Tabela de Preços do jogo (só leitura, devagar, com o monitor do mercado ligado) ----------
const ARQUIVO_PRECOS_PK = join(PASTA_DADOS, 'mercado-pokemon.json');
const VALIDADE_PRECOS_PK = 60 * 60_000; // relê a espécie depois de 1 h
const PAGINAS_PK = 3; // até 90 vendas por espécie (30 por página)
// Ritmo das leituras do mercado (vitrine e Tabela de Preços, só leitura): no máximo uma a cada 5 s no total,
// o mesmo intervalo que o botão Atualizar do mercado do jogo impõe (ESPERA_ATUALIZAR_MERCADO_MS = 5 s), e cada
// conta faz no máximo uma a cada 10 s. Com duas contas online, o radar lê no dobro da velocidade de uma.
const INTERVALO_PK_MS = 5_000;
const INTERVALO_POR_CONTA_MS = 10_000;
const avaliador = (() => {
  let cache = {};
  try { cache = JSON.parse(readFileSync(ARQUIVO_PRECOS_PK, 'utf8')) ?? {}; } catch { /* primeira vez */ }
  return { cache, fila: [], emAndamento: null, seq: 0, ultimoEnvio: 0, motivo: null };
})();
// Pokémon à venda com a maior nota na evolução final: o hub folheia a vitrine de pokémon do mercado
// (market.listar, só leitura) nos intervalos livres da Tabela de Preços, uma página a cada 10 s no máximo.
const ARQUIVO_POTENCIAL = join(PASTA_DADOS, 'mercado-potencial.json');
const potencial = new VarreduraPotencial();
try { potencial.carregar(JSON.parse(readFileSync(ARQUIVO_POTENCIAL, 'utf8'))); } catch { /* primeira vez */ }
function receberVitrine(e) {
  if (compraAuto.espera('vitrine', e.nick)) { compraAuto.receberVitrine(e, contextoDaCompraAuto(e.nick)); return; }
  const mod = caca.jogo?.mod;
  const especies = caca.jogo?.especies;
  if (!potencial.receber(e, (a) => notaNaEvolucaoFinal(a.ficha, { mod, especies }))) return;
  if (!potencial.resumo().emAndamento) {
    const u = potencial.ultimaCompleta;
    log(`Mercado: vitrine de pokémon lida (${u.paginas} ${u.paginas === 1 ? 'página' : 'páginas'}, ${u.anuncios} anúncios com nota; ${textoDoFiltro(potencial.filtro)})`);
    try { escreverSeguro(ARQUIVO_POTENCIAL, JSON.stringify(potencial.paraSalvar())); } catch { /* sem disco */ }
  }
}
const textoDoFiltro = (f) => [f.moeda === 'gold' ? 'só ouro' : f.moeda === 'orb' ? 'só gemas' : 'todas as moedas', f.soShiny ? 'só shiny' : null, f.notaMin ? `nota ${f.notaMin}+` : null, f.outland === 'sem' ? 'sem Outland' : f.outland === 'so' ? 'só Outland' : null].filter(Boolean).join(', ');
// Anúncio da vitrine com o valor de mercado da espécie (Tabela de Preços, mesma conta das capturas) e o ganho
// de comprar e revender pela média, já sem a taxa do jogo. Sem vendas lidas da espécie: ganho null.
function anuncioComGanho(x, filas = posicoesNaFila()) {
  const k = chavePk(x.speciesId, x.shiny);
  const cache = avaliador.cache[k];
  const av = cache ? avaliarPokemon({ nota: x.notaAtual, nivel: x.nivel, shiny: x.shiny }, cache.amostras, { mod: caca.jogo?.mod }) : null;
  return { ...x, outland: ehOutland(x.speciesId), ...ganhoDoAnuncio(x, av), precoLido: !!cache, filaPos: cache ? null : filas.get(k) ?? null };
}
function vitrineComGanho(n = 150) {
  const filas = posicoesNaFila();
  return ordenarVitrine([...potencial.anuncios.values()].map((x) => anuncioComGanho(x, filas)), mercado.config.ordemPk).slice(0, n);
}
// Espécies dos anúncios do topo da lista que ainda não têm a Tabela de Preços lida (para o ganho aparecer).
function pedirPrecosDaVitrine(max = 25) {
  const lista = ordenarVitrine([...potencial.anuncios.values()], mercado.config.ordemPk).slice(0, 150);
  for (const e of especiesParaPrecos(lista, { pular: (k) => precoValido(k) || naFilaDePrecos(k), max })) pedirPrecosPk(e.speciesId, e.shiny, { naFrente: true });
}
// Situação do preço de cada espécie para a tela: 0 = lendo agora, n = n-ésima na fila, null = fora da fila.
function posicoesNaFila() {
  const m = new Map();
  if (avaliador.emAndamento) m.set(avaliador.emAndamento.k, 0);
  avaliador.fila.forEach((x, i) => { if (!m.has(x.k)) m.set(x.k, i + 1); });
  return m;
}
// A conta que faz a próxima leitura: entre as online, a que leu há mais tempo (a principal desempata),
// desde que já tenha passado o intervalo dela. Sem nenhuma pronta, null (espera a próxima rodada).
const ultimaLeituraPorConta = new Map();
function contasDoMercado() {
  const online = [...hub.sessoes.entries()].filter(([, s]) => s.status === 'online').map(([n]) => n);
  const p = contaPrincipal();
  return online.sort((a, b) => (b === p) - (a === p));
}
const nickDoMercado = (agora = Date.now()) => {
  const prontas = contasDoMercado().filter((n) => agora - (ultimaLeituraPorConta.get(n) ?? 0) >= INTERVALO_POR_CONTA_MS);
  return prontas.sort((a, b) => (ultimaLeituraPorConta.get(a) ?? 0) - (ultimaLeituraPorConta.get(b) ?? 0))[0] ?? null;
};
const anotarLeitura = (nick, agora) => { avaliador.ultimoEnvio = agora; avaliador.seguidasDaRegra = 0; ultimaLeituraPorConta.set(nick, agora); };
// Intervalo efetivo entre leituras com as contas online agora (para a janela mostrar).
const intervaloDoRadarMs = () => Math.max(INTERVALO_PK_MS, INTERVALO_POR_CONTA_MS / Math.max(1, contasDoMercado().length));
function varrerVitrine(nick, agora, msgPronta = null) {
  if (compraAuto.espera('vitrine', nick)) { potencial.esperando = null; return; } // a resposta que vem é da compra automática: tenta na próxima vez
  const msg = msgPronta ?? potencial.proximoPedido(agora);
  if (!msg) return;
  anotarLeitura(nick, agora);
  const d = hub.comando(nick, msg);
  if (!d.ok) {
    potencial.esperando = null;
    if (potencial.motivo !== d.motivo) log(`Mercado: vitrine de pokémon não saiu (${d.motivo})`);
    potencial.motivo = d.motivo;
    return;
  }
  potencial.motivo = null;
}
const chavePk = (speciesId, shiny) => `${Number(speciesId)}:${shiny ? 1 : 0}`;
function linhasDoMercadoAgora() { return new Map((mercado.precos.linhas ?? []).map((l) => [l.itemId, l])); }
// Nota de um pokémon vendido (a ficha da venda traz IVs, qualidade, potência e shiny), pela fórmula do jogo.
function notaDaFicha(f) {
  const mod = caca.jogo?.mod;
  const esp = caca.jogo?.especies?.get(Number(f?.speciesId));
  if (mod?.mistico?.ehLendarioOuMitico?.(Number(f?.speciesId))) return null;
  if (!mod?.nota?.notaDePokemon || !esp) return Number.isFinite(Number(f?.nota)) ? Number(f.nota) : null;
  try { const n = mod.nota.notaDePokemon(f, esp); return Number.isFinite(n) ? n : null; } catch { return null; }
}
const precoValido = (k) => { const c = avaliador.cache[k]; return !!c && Date.now() - c.em < VALIDADE_PRECOS_PK; };
const naFilaDePrecos = (k) => avaliador.emAndamento?.k === k || avaliador.fila.some((x) => x.k === k);
// naFrente: as espécies da lista de pokémon à venda entram antes das capturas (a pessoa está olhando a lista).
function pedirPrecosPk(speciesId, shiny, { naFrente = false } = {}) {
  const k = chavePk(speciesId, shiny);
  if (precoValido(k) || naFilaDePrecos(k) || avaliador.fila.length >= (naFrente ? 60 : 40)) return;
  if (Date.now() - (avaliador.semResposta?.[k] ?? 0) < 10 * 60_000) return; // não respondeu há pouco: tenta de novo em 10 min
  const nome = caca.jogo?.especies?.get(Number(speciesId))?.name;
  if (!nome || nome.length < 2) return;
  const t = { k, speciesId: Number(speciesId), shiny: !!shiny, nome: nome.slice(0, 40), pagina: 0, amostras: [], falhas: 0, vitrine: naFrente };
  if (!naFrente) { avaliador.fila.push(t); return; }
  // Na frente das capturas, depois das outras espécies da vitrine que já esperam.
  const i = avaliador.fila.findIndex((x) => !x.vitrine);
  avaliador.fila.splice(i < 0 ? avaliador.fila.length : i, 0, t);
}
function receberPrecosPk({ seq, linhas, temMais }) {
  const t = avaliador.emAndamento;
  // Como a tela oficial: a resposta sem seq vale para o pedido em andamento; com seq, só se for o mesmo.
  if (!t || (seq != null && t.seq !== seq)) return;
  avaliador.emAndamento = null;
  if (!avaliador.respondeu) { avaliador.respondeu = true; log(`Mercado: Tabela de Preços respondendo (${t.nome}${t.shiny ? ' shiny' : ''})`); }
  const amostras = t.amostras.concat(amostrasDaTabela(linhas, { speciesId: t.speciesId, shiny: t.shiny, notaDe: notaDaFicha }));
  if (temMais && t.pagina + 1 < PAGINAS_PK && amostras.length < 90) {
    avaliador.fila.unshift({ ...t, pagina: t.pagina + 1, amostras });
    return;
  }
  avaliador.cache[t.k] = { em: Date.now(), nome: t.nome, amostras: amostras.slice(0, 120) };
  const chaves = Object.keys(avaliador.cache);
  if (chaves.length > 300) for (const k of chaves.sort((a, b) => avaliador.cache[a].em - avaliador.cache[b].em).slice(0, chaves.length - 300)) delete avaliador.cache[k];
  try { escreverSeguro(ARQUIVO_PRECOS_PK, JSON.stringify(avaliador.cache)); } catch { /* sem disco */ }
}
// Espécies que valem consulta: capturas com nota de Mercado (3,5+, nível 50+) e o que elas viram ao evoluir ou fazer Mega.
function destinosDaCaptura(c) {
  const mod = caca.jogo?.mod;
  const especies = caca.jogo?.especies;
  const esp = especies?.get(Number(c.speciesId));
  if (!esp) return [];
  const buscar = (id) => especies.get(Number(id));
  const saida = [];
  const brutos = mod?.ramificadas?.destinosDeEvolucao ? mod.ramificadas.destinosDeEvolucao(esp, buscar) : (esp.evolvesToId ? [{ pokeId: esp.evolvesToId, nivel: esp.evolveLevel, especie: buscar(esp.evolvesToId) }] : []);
  const pedras = caca.catalogos([...hub.sessoes.keys()][0])?.itens?.pedrasEvolucao ?? {};
  for (const d of brutos) {
    if (!d?.especie) continue;
    const tipo = mod?.ramificadas?.tipoDaPedraDeEvolucao?.(esp, d.especie) ?? esp.type1;
    saida.push({ speciesId: Number(d.pokeId), nome: d.especie.name, nivel: Number(d.nivel) || 0, pedra: pedras?.[tipo]?.nome ?? null, tipo: 'evolucao' });
  }
  for (const m of mod?.megas?.megasDaEspecie?.(Number(c.speciesId)) ?? []) {
    if (c.shiny && mod?.megas?.megaTemShiny && !mod.megas.megaTemShiny(m)) continue;
    const espMega = especiesPorNome().get(m.nome);
    if (espMega) saida.push({ speciesId: Number(espMega.pokeId), nome: m.nome, nivel: 0, pedra: m.pedra ?? null, tipo: 'mega' });
  }
  return saida;
}
let porNome = { de: null, mapa: new Map() };
function especiesPorNome() {
  const e = caca.jogo?.especies;
  if (porNome.de !== e) porNome = { de: e, mapa: new Map([...(e?.values() ?? [])].map((x) => [x.name, x])) };
  return porNome.mapa;
}
const valeAvaliar = (c) => c?.speciesId != null && Number(c.nivel) >= 50 && c.nota !== 'glitch' && Number(c.nota) >= 3.5;
function avaliarNaEspecie(speciesId, pk) {
  const cache = avaliador.cache[chavePk(speciesId, pk.shiny)];
  return cache ? avaliarPokemon(pk, cache.amostras) : null;
}
// Menor anúncio da pedra em ouro (o que custaria comprar agora), pelo nome do item.
let catalogoCache = { em: 0, mapa: new Map() };
function catalogoAgora() {
  if (Date.now() - catalogoCache.em > 60_000 || !catalogoCache.mapa.size) catalogoCache = { em: Date.now(), mapa: catalogoDeItens(caca.catalogos([...hub.sessoes.keys()][0])) };
  return catalogoCache.mapa;
}
function precoDaPedra(nome) {
  if (!nome) return 0;
  const cat = catalogoAgora();
  const id = [...cat.entries()].find(([, i]) => i.nome === nome)?.[0];
  const l = id != null ? linhasDoMercadoAgora().get(id) : null;
  return l?.minGold > 2 ? l.minGold : null;
}
function valorDaCaptura(c) {
  if (!valeAvaliar(c)) return null;
  if (!caca.jogo?.especies) return { pendente: true };
  const cache = avaliador.cache[chavePk(c.speciesId, c.shiny)];
  if (!cache) return { pendente: true };
  const atual = avaliarPokemon(c, cache.amostras);
  const mod = caca.jogo.mod;
  const destinos = destinosDaCaptura(c).map((d) => {
    const espD = caca.jogo.especies.get(d.speciesId);
    let nota = null;
    try { nota = c.ivs && espD && mod?.nota?.notaDePokemon ? mod.nota.notaDePokemon({ ivs: c.ivs, quality: c.qualidade, potencia: c.potencia, shiny: !!c.shiny }, espD) : null; } catch { nota = null; }
    return { ...d, pk: { nota, nivel: c.nivel, shiny: c.shiny } };
  }).filter((d) => d.pk.nota != null);
  const opcoes = opcoesDeEvolucao({ pk: c, atual, destinos, avaliar: (id, pk) => avaliarNaEspecie(id, pk), precoPedra: precoDaPedra });
  return { ...atual, evolucoes: opcoes.slice(0, 3) };
}
// ---------- Precificador: preço para anunciar os seus pokémon, tendências e simulador ----------
// As regras do anúncio (diária e dias) que o jogo mandou por último, em qualquer conta.
function regrasDoMercadoAgora() {
  for (const s of hub?.sessoes.values() ?? []) if (s.regrasMercado) return s.regrasMercado;
  return null;
}
// Preço de um disco (Z-Move ou AoE) no Mercado: média de 7 dias com 3+ vendas; sem isso, o menor anúncio.
function precoDoDisco(nome) {
  if (!nome) return null;
  const id = [...catalogoAgora().entries()].find(([, i]) => i.nome === nome)?.[0];
  const l = id != null ? linhasDoMercadoAgora().get(id) : null;
  if (!l) return null;
  const um = (media, vendidos, min) => (media > 0 && vendidos >= 3 ? Math.round(media) : min > PRECO_PISO ? min : null);
  return { gold: um(l.mediaGold, l.vendidosGold, l.minGold), orb: um(l.mediaOrb, l.vendidosOrb, l.minOrb) };
}
function blocoDaMoeda(av, moeda, extras, mod) {
  if (!av) return null;
  return { ...av, sugestao: sugestaoDeAnuncio(av, moeda, mod), comExtras: extras?.[moeda] != null ? av.valor + extras[moeda] : null };
}
/** Os pokémon de uma conta que podem ir ao Mercado (nível 50+, nota 3,5+), com o preço para anunciar. */
function precificarConta(nick) {
  const conta = hub?.sessoes.get(nick)?.conta;
  if (!conta) return { ok: false, erro: 'Essa conta ainda não mandou os dados dela. Espere ela ficar online.' };
  const mod = caca.jogo?.mod;
  const especies = caca.jogo?.especies;
  if (!especies) return { ok: false, erro: 'O catálogo do jogo ainda está carregando. Tente de novo em alguns segundos.' };
  const fora = { lendario: 0, inicial: 0, nivel: 0, nota: 0 };
  const aptos = [];
  const travados = new Set((conta.automation?.pokemonTravado ?? []).map(Number)); // na Coleção: destrave no jogo antes de anunciar
  for (const p of Array.isArray(conta.pokemons) ? conta.pokemons : []) {
    const speciesId = Number(p.speciesId);
    if (mod?.mistico?.ehLendarioOuMitico?.(speciesId)) { fora.lendario++; continue; }
    if (p.starter) { fora.inicial++; continue; }
    if (!(Number(p.level) >= 50)) { fora.nivel++; continue; }
    const nota = notaDaFicha({ ...p, speciesId }); // a ficha inteira: o refino também muda a nota
    if (!(nota >= 3.5)) { fora.nota++; continue; }
    aptos.push({ p, speciesId, nota });
  }
  aptos.sort((a, b) => b.nota - a.nota);
  // As espécies sem a Tabela de Preços lida entram na fila (na frente das capturas), como na vitrine.
  if (mercado.config.ativo) for (const x of aptos.slice(0, 40)) pedirPrecosPk(x.speciesId, x.p.shiny, { naFrente: true });
  const filas = posicoesNaFila();
  const linhas = aptos.slice(0, 80).map(({ p, speciesId, nota }) => {
    const extras = extrasDoPokemon(p);
    const k = chavePk(speciesId, p.shiny);
    const cache = avaliador.cache[k];
    const av = cache ? avaliarPokemon({ nota, nivel: p.level, shiny: !!p.shiny, extras }, cache.amostras, { mod }) : null;
    // Com vendas que dizem se o pokémon tinha Z-Move ou AoE, o valor já conta isso; sem elas, soma o disco.
    const valorExtras = valorDosExtras(extras, precoDoDisco);
    const somar = av?.vendasComExtras ? null : valorExtras;
    let evolucao = null;
    try {
      const v = valorDaCaptura({ speciesId, nivel: Number(p.level), nota, shiny: !!p.shiny, ivs: p.ivs, qualidade: p.quality, potencia: p.potencia });
      const melhor = v?.evolucoes?.find((e) => e.lucro > 0 && e.nivelOk);
      if (melhor) evolucao = { nome: melhor.nome, tipo: melhor.tipo, lucro: melhor.lucro, pedra: melhor.pedra ?? null };
    } catch { /* sem evolução */ }
    return {
      id: p.id, nome: p.nome ?? especies.get(speciesId)?.name ?? `#${speciesId}`, speciesId, shiny: !!p.shiny,
      looktypes: [p.shiny ? p.lookShiny : null, p.looktype].map(Number).filter((x) => x > 1),
      nivel: Number(p.level) || null, nota, potencia: Number(p.potencia) || 0, qualidade: Number(p.quality) || null,
      extras, papel: p.id === conta.activeId ? 'ativo' : p.slot != null ? 'equipe' : travados.has(Number(p.id)) ? 'colecao' : null,
      precoLido: !!cache, filaPos: cache ? null : filas.get(k) ?? null,
      gold: blocoDaMoeda(av?.gold, 'gold', somar, mod), orb: blocoDaMoeda(av?.orb, 'orb', somar, mod),
      raridade: av?.raridade ?? null, vendas: av?.vendas ?? 0, extrasValor: valorExtras, extrasNasVendas: !!av?.vendasComExtras, evolucao,
    };
  });
  linhas.sort((a, b) => (b.gold?.valor ?? -1) - (a.gold?.valor ?? -1) || (b.orb?.valor ?? -1) - (a.orb?.valor ?? -1) || b.nota - a.nota);
  return { ok: true, nick, linhas, total: aptos.length, mostrados: linhas.length, fora, monitor: !!mercado.config.ativo, fila: avaliador.fila.length + (avaliador.emAndamento ? 1 : 0) };
}
/** Tendência de preço das espécies que o hub já leu na Tabela de Preços. */
function tendenciasDePreco(moeda) {
  const m = moeda === 'orb' ? 'orb' : 'gold';
  const agora = Date.now();
  const especies = caca.jogo?.especies;
  const linhas = [];
  for (const [k, c] of Object.entries(avaliador.cache)) {
    const [sid, sh] = k.split(':');
    const speciesId = Number(sid);
    const shiny = sh === '1';
    const t = tendenciaDaEspecie(c.amostras, { moeda: m, agora });
    if (!t.vendas) continue;
    const esp = especies?.get(speciesId);
    linhas.push({ k, speciesId, shiny, nome: esp?.name ?? c.nome ?? `#${speciesId}`, looktypes: [shiny ? esp?.lookShiny : null, esp?.looktype, 60000 + speciesId].map(Number).filter((x) => x > 1), lidoEm: c.em, cortada: (c.amostras?.length ?? 0) >= 90, ...t });
  }
  linhas.sort((a, b) => b.vendas - a.vendas);
  return { ok: true, moeda: m, linhas, especiesLidas: Object.keys(avaliador.cache).length, monitor: !!mercado.config.ativo };
}

function rodadaPrecosPk() {
  if (!hub || modoDemo || !mercado.config.ativo || !caca.jogo?.especies) return;
  const agora = Date.now();
  // O que pedir (no máximo 1 vez por minuto): capturas boas de todas as contas, e os destinos de evolução e Mega delas.
  if (agora - (avaliador.varridoEm ?? 0) > 60_000) avaliador.varridoEm = agora;
  else avaliador.pularVarredura = true;
  for (const s of avaliador.pularVarredura ? [] : hub.sessoes.values()) {
    for (const c of s.capturas.slice(0, 100)) {
      const nota = notaDaCaptura(c, { mod: caca.jogo.mod, especies: caca.jogo.especies });
      if (!valeAvaliar({ ...c, nota })) continue;
      pedirPrecosPk(c.speciesId, c.shiny);
      for (const d of destinosDaCaptura(c)) pedirPrecosPk(d.speciesId, c.shiny);
    }
  }
  if (!avaliador.pularVarredura && potencial.anuncios.size) pedirPrecosDaVitrine();
  avaliador.pularVarredura = false;
  const t = avaliador.emAndamento;
  if (t && agora - t.enviadoEm < 20_000) return; // esperando a resposta
  if (t) {
    avaliador.emAndamento = null;
    if (++t.falhas < 2) avaliador.fila.push(t);
    else { (avaliador.semResposta ??= {})[t.k] = agora; log(`Mercado: Tabela de Preços sem resposta para ${t.nome}${t.shiny ? ' shiny' : ''} (2 tentativas); tenta de novo em 10 min`); }
  }
  if (agora - avaliador.ultimoEnvio < INTERVALO_PK_MS) return;
  // Leitura da vitrine pedida no "Ler agora": vai na frente da Tabela de Preços até acabar.
  // Com a vitrine sendo lida (Ler agora), alterna: uma página da vitrine, uma espécie da Tabela de Preços.
  // Assim o valor de mercado das primeiras linhas aparece enquanto o resto da vitrine é lido.
  const nick = nickDoMercado(agora);
  if (!nick) return; // nenhuma conta pronta (cada uma lê no máximo a cada 10 s)
  // Duas páginas da vitrine para cada espécie da Tabela enquanto a vitrine é lida.
  if (potencial.prioridade) {
    avaliador.vez = ((avaliador.vez ?? 0) + 1) % 3;
    const tabelaAgora = avaliador.fila.length > 0 && avaliador.vez === 0;
    if (!tabelaAgora) { varrerVitrine(nick, agora); return; }
  }
  const prox = avaliador.fila.shift();
  // Sem espécie na fila da Tabela de Preços: a vez é da vitrine de pokémon.
  if (!prox) { if (nick) varrerVitrine(nick, agora); return; }
  if (!nick) { avaliador.fila.unshift(prox); return; }
  const msg = { t: 'market.historicoGlobal', pagina: prox.pagina, seq: ++avaliador.seq, tipo: 'pokemon', busca: prox.nome, ...(prox.shiny ? { soShiny: 1 } : {}) };
  anotarLeitura(nick, agora);
  const d = hub.comando(nick, msg);
  if (!d.ok) {
    avaliador.fila.unshift(prox);
    if (avaliador.motivo !== d.motivo) log(`Mercado: Tabela de Preços não saiu (${d.motivo})`);
    avaliador.motivo = d.motivo;
    return;
  }
  avaliador.motivo = null;
  avaliador.emAndamento = { ...prox, seq: msg.seq, enviadoEm: agora };
}

// ---------- poções: qual sai mais barata para a vida perdida por hora ----------
function curaDaConta(conta, s, horas, cat) {
  const pk = (Array.isArray(conta?.pokemons) ? conta.pokemons : []).find((p) => p.id === conta.activeId);
  const opcoes = opcoesDeCompra(conta, cat).pocoes;
  const nomes = catalogoDeItens(cat);
  const usadas = Object.entries(s.metricas.pocoes ?? {}).map(([id, qtd]) => ({
    nome: nomes.get(Number(id))?.nome ?? '', qtd, preco: opcoes.find((o) => o.id === Number(id))?.preco ?? precoDe({ kind: 'item', id: Number(id) }, cat) ?? 0,
  }));
  return custoDaCura({ usadas, horas, maxHp: Number(pk?.maxHp) || 0, limiar: conta?.automation?.hpLimiar ?? 0.9, opcoes });
}

// ---------- PvP: nível que conta de cada pokémon do time (fórmula do próprio jogo) ----------
function timeNoPvp(conta) {
  const mod = caca.jogo?.mod;
  return (Array.isArray(conta?.pokemons) ? conta.pokemons : [])
    .filter((p) => p.slot != null)
    .sort((a, b) => Number(a.slot) - Number(b.slot))
    .slice(0, 6)
    .map((p) => ({ nome: p.nome ?? `#${p.speciesId}`, nivel: Number(p.level) || 1, shiny: !!p.shiny, ...nivelNoPvp(p.level, mod), mais100: ganhoPorNiveis(p.level, 100, mod) }));
}

// ---------- depois de desmaiar: curar no Centro e voltar para a mesma hunt ----------
const volta = new VoltaAposDesmaio();
// As automações só agem com a conta online, sem verificação de humano pendente e sem "Parar tudo": senão gastariam as
// tentativas e as cotas em pedidos que o hub mesmo segura.
const podeAutomatizar = (s) => s.status === 'online' && !s.captcha && !hub.guardiao.parado;
// Chocadeira automática: ovo na bolsa + chocadeira livre = colocar para chocar (o jogo choca sozinho no fim).
const chocadeira = new ChocadeiraAuto();
function rodadaChocadeira() {
  if (!hub || modoDemo) return;
  for (const [nick, s] of hub.sessoes) {
    const r = chocadeira.passo(nick, s.conta, { ligado: prefs.chocadeira?.ligado !== false, podeAgir: podeAutomatizar(s) });
    if (!r) continue;
    if (r.enviar) {
      const d = hub.comando(nick, r.enviar);
      if (!d.ok) chocadeira.segurado(nick);
      log(d.ok ? `${nick}: ${r.log}` : `${nick}: não deu para ${r.log} (${d.motivo})`);
    } else if (r.parou) log(`${nick}: chocadeira automática parada (${r.parou})`);
  }
}

// Passe de Batalha: resgate do dia sozinho (desligado até você ligar), um pedido por vez e com espera sorteada.
const passeAuto = new PasseAuto();
const nomesDoPasse = (nick) => ({
  nomeDoItem,
  nomeDaBola: (id) => caca?.catalogos(nick)?.catalogoBolas?.find((b) => b.id === Number(id))?.nome ?? null,
});
function rodadaPasse() {
  if (!hub || modoDemo) return;
  for (const [nick, s] of hub.sessoes) {
    const r = passeAuto.passo(nick, s.conta, { ligado: prefs.passe?.ligado === true, podeAgir: podeAutomatizar(s) && !visor?.aberto(nick), mod: caca?.jogo?.mod?.passe });
    if (!r) continue;
    if (r.enviar) {
      const d = hub.comando(nick, r.enviar);
      if (!d.ok) passeAuto.segurado(nick);
      log(d.ok ? `${nick}: ${r.log}` : `${nick}: não deu para ${r.log} (${d.motivo})`);
    } else if (r.parou) log(`${nick}: resgate do Passe parado (${r.parou})`);
  }
}
function quadroDoPasse() {
  const nicks = modoDemo ? [] : [...(hub?.sessoes.keys() ?? [])];
  return nicks.map((nick) => {
    const s = hub.sessoes.get(nick);
    const sit = situacaoDoPasse(s?.conta, caca?.jogo?.mod?.passe);
    const nomes = nomesDoPasse(nick);
    return {
      nick, online: s?.status === 'online', ...sit,
      hoje: sit.hoje ? { ...sit.hoje, free: sit.hoje.free.map((p) => textoDoPremio(p, nomes)), vip: sit.hoje.vip.map((p) => textoDoPremio(p, nomes)) } : null,
    };
  });
}

// Venda ao NPC dos pokémon parados no Depot (desligada por padrão).
const vendaNpc = new VendaNpcAuto();
function notaDoPokemon(pk) {
  if (Number.isFinite(Number(pk?.nota)) && pk.nota !== null) return Number(pk.nota);
  const mod = caca.jogo?.mod;
  const esp = caca.jogo?.especies?.get?.(Number(pk?.speciesId));
  if (!mod?.nota?.notaDePokemon || !esp) return null;
  try { const n = mod.nota.notaDePokemon(pk, esp); return Number.isFinite(n) ? n : null; } catch { return null; }
}
function rodadaVendaNpc() {
  if (!hub || modoDemo || prefs.vendaNpc?.ligado !== true) return;
  for (const [nick, s] of hub.sessoes) {
    const r = vendaNpc.passo(nick, s.conta, {
      ligado: true, podeAgir: podeAutomatizar(s), nota: notaDoPokemon, notaLimite: prefs.vendaNpc.notaLimite,
      // Com a carga do jogo incompleta, a nota pode sair errada: não vende até completar.
      mod: caca.jogo?.faltando?.length ? null : caca.jogo?.mod,
    });
    if (!r) continue;
    if (r.enviar) {
      const d = hub.comando(nick, r.enviar);
      if (!d.ok) vendaNpc.segurado(nick);
      log(d.ok ? `${nick}: ${r.log}` : `${nick}: não deu para ${r.log} (${d.motivo})`);
    } else if (r.parou) log(`${nick}: venda ao NPC parada (${r.parou})`);
  }
}

function rodadaVoltaHunt() {
  if (!hub || modoDemo) return;
  for (const [nick, s] of hub.sessoes) {
    volta.anotarEstado(nick, s.conta);
    const r = volta.passo(nick, s.conta, { ligado: prefs.voltaHunt?.ligado !== false, podeAgir: podeAutomatizar(s) });
    if (!r) continue;
    if (r.enviar) {
      const d = hub.comando(nick, r.enviar);
      log(d.ok ? `${nick}: ${r.log}` : `${nick}: não deu para ${r.log} (${d.motivo})`);
    } else if (r.voltou) {
      log(`${nick}: de volta à hunt ${r.voltou} depois do nocaute`);
    } else if (r.parou) {
      log(`${nick}: parei de voltar à hunt sozinho (${r.parou})`);
      mostrarAviso({ tipo: 'desmaio', titulo: `${nick}: ficou no Centro Pokémon`, texto: `Parei de curar e voltar à hunt sozinho: ${r.parou}. Cada desmaio custa XP do treinador: veja poções, revives ou uma hunt mais leve. Quando a conta voltar a caçar, o hub volta a ajudar.`, alvo: 'hub' });
    }
  }
}

function rodadaMercado() {
  if (!hub || modoDemo || !mercado.config.ativo) return;
  if (Date.now() - mercado.pedidoEm < mercado.config.aCadaMin * 60_000) return;
  // No mesmo ritmo das outras leituras: espera a vez (5 s no total, 10 s por conta).
  const alvo = Date.now() - avaliador.ultimoEnvio < INTERVALO_PK_MS ? null : nickDoMercado();
  if (!alvo && contasDoMercado().length) return;
  const d = pedirMercado(alvo);
  if (!d.ok && mercado.ultimoMotivo !== d.motivo) log(`Mercado: leitura não saiu (${d.motivo})`);
  mercado.ultimoMotivo = d.ok ? null : d.motivo;
}
// Item que fica preso na conta quando é comprado no Mercado (o jogo deixa usar, não deixa anunciar de novo):
// hoje, as pedras (shared/item-preso.mjs do jogo). Para esses não existe "ganho na revenda".
let categoriasDosItens = { de: null, mapa: new Map() };
function categoriaDoItem(id) {
  const itens = itensDoCatalogo();
  const chave = `${itens?.itensDoJogo?.length ?? 0}:${itens?.itensNossos?.length ?? 0}`;
  if (categoriasDosItens.de !== chave) {
    const mapa = new Map();
    for (const lista of [itens?.itensDoJogo, itens?.itensNossos]) for (const i of Array.isArray(lista) ? lista : []) {
      const iid = Number(i?.id ?? i?.itemId);
      const c = i?.category ?? i?.categoria;
      if (Number.isFinite(iid) && typeof c === 'string' && !mapa.has(iid)) mapa.set(iid, c);
    }
    categoriasDosItens = { de: chave, mapa };
  }
  return categoriasDosItens.mapa.get(Number(id)) ?? null;
}
function presoNaCompra(id) {
  const prende = caca?.jogo?.mod?.itemPreso?.categoriaPrendeItem;
  const cat = categoriaDoItem(id);
  return typeof prende === 'function' ? !!prende(cat) : cat === 'stone';
}
const semRevendaDePresos = (lista) => lista.map((x) => (presoNaCompra(x.itemId) ? { ...x, lucroUn: null, lucroPct: null, preso: true } : x));
// Ganho de comprar o item no menor anúncio e vender pela média de 7 dias, sem a taxa (ouro e gemas).
// Fora: anúncio no piso (2), média com menos de 5 vendas na semana e item que fica preso na conta.
function revendaDoItem(l) {
  if (!l) return null;
  if (presoNaCompra(l.itemId)) return { ouro: null, gemas: null, preso: true };
  const um = (min, media, vendidos, moeda) => (min != null && min > PRECO_PISO && media > 0 && vendidos >= 5 ? liquidoDaVenda(Math.round(media), moeda, 'item', caca.jogo?.mod) - min : null);
  return { ouro: um(l.minGold, l.mediaGold, l.vendidosGold, 'gold'), gemas: um(l.minOrb, l.mediaOrb, l.vendidosOrb, 'orb') };
}
function estadoMercado() {
  const nomes = mapaDeNomes();
  const linhas = new Map((mercado.precos.linhas ?? []).map((l) => [l.itemId, l]));
  const comNome = (x) => ({ ...x, nome: x.nome || nomes.get(x.itemId) || `Item ${x.itemId}` });
  return {
    ok: true,
    config: mercado.config,
    lidoEm: mercado.precos.em || null,
    pedidoEm: mercado.pedidoEm || null,
    observados: mercado.config.observados.map((o) => {
      const l = linhas.get(o.itemId) ?? null;
      const h = mercado.precos.historico?.[o.itemId] ?? [];
      return { ...comNome(o), linha: l, ...situacaoObservado(o, l), revenda: revendaDoItem(l), preso: presoNaCompra(o.itemId), historico: h.slice(-48).map(([em, g]) => [em, g]) };
    }),
    descontos: descontos(linhas).map(comNome),
    avaliados: semRevendaDePresos(avaliarAnuncios(linhas, { mod: caca.jogo?.mod, historico: mercado.precos.minimos })).map(comNome),
    precosPk: { especies: Object.keys(avaliador.cache).length, fila: avaliador.fila.length + (avaliador.emAndamento ? 1 : 0) },
    potencial: { ...potencial.resumo(), ordem: mercado.config.ordemPk, melhores: vitrineComGanho(150), precos: { fila: avaliador.fila.length + (avaliador.emAndamento ? 1 : 0), lendo: avaliador.emAndamento?.nome ?? null, motivo: avaliador.motivo ?? null, intervaloS: intervaloDoRadarMs() / 1000, contas: contasDoMercado().length } },
    noPiso: anunciosNoPiso(linhas),
    catalogo: [...nomes.entries()].map(([itemId, nome]) => ({ itemId, nome })).sort((a, b) => a.nome.localeCompare(b.nome)),
  };
}

// O que cada conta ganha além do resumo da sessão: estoque e horas online (para a tela).
// O que o reabastecer vai precisar por dia no gasto de agora (só para a conta em que ele está ligado).
function projecaoReab(nick, s = hub.sessoes.get(nick), horas = (s?.msOnline() ?? 0) / 3_600_000, cat = caca.catalogos(nick)) {
  if (!s || !reabLigadoPara(nick)) return null;
  const p = projecaoDoDia({ config: { ...reab.config, regras: regrasDe(nick) }, metricas: s.metricas, horas, catalogos: cat, gastoHoje: gastoHoje(nick) });
  return p ? { ...p, dia: diaDe(Date.now()) } : null;
}

// Ritmo da conta no cartão: próximo nível do treinador e do pokémon e quando libera a próxima hunt.
function ritmoDaConta(nick, s) {
  try {
    const conta = s.conta;
    if (!conta?.level) return null;
    const pk = (conta.pokemons ?? []).find((p) => p.id === conta.activeId);
    const prox = proximaHunt(caca.porConta.get(nick)?.hunts ?? [], conta.level);
    const um = planejarConta(nick, { alvoTreinador: Number(conta.level) + 1, alvoPokemon: pk ? Number(pk.level) + 1 : undefined });
    if (!um?.ok) return null;
    const hunt = prox ? planejarConta(nick, { alvoTreinador: prox.nivel })?.treinador : null;
    return {
      treinador: um.treinador?.horas ?? null,
      pokemon: um.pokemon?.horas ?? null,
      nomePokemon: um.nomePokemon ?? null,
      nivelPokemon: pk ? Number(pk.level) + 1 : null,
      proximaHunt: prox ? { nome: prox.nome, nivel: prox.nivel, horas: hunt?.horas ?? null } : null,
    };
  } catch { return null; }
}

// Conta online e na hunt, mas sem abates (dados parados): minutos por conta, atualizado a cada 30 s.
const abatesParados = new AbatesParados();
const semAbates = new Map();
function conferirAbatesParados() {
  const agora = Date.now();
  for (const s of hub?.sessoes.values() ?? []) {
    const cacando = s.status === 'online' && !!s.conta?.huntSlug && !visor?.aberto(s.nick);
    semAbates.set(s.nick, abatesParados.ver(s.nick, { cacando, abates: s.metricas?.abates, agora }));
  }
}

// Hunt melhor agora (sem esperar subir de nível): a cada 5 min, confere UMA conta online (cada uma a cada
// 30 min). Se a melhor hunt liberada rende 10%+ de XP/h a mais que a de agora, mostra no cartão e avisa
// (uma vez por hunt a cada 6 h). A troca é sempre você quem faz, em Onde caçar.
const huntMelhorAgora = new Map();
const huntMelhorConferida = new Map();
const huntMelhorAvisada = new Map();
async function rodadaHuntMelhorAgora() {
  if (modoDemo || !hub || !caca) return;
  const agora = Date.now();
  const s = [...hub.sessoes.values()]
    .filter((x) => x.status === 'online' && x.conta?.huntSlug && agora - (huntMelhorConferida.get(x.nick) ?? 0) >= 30 * 60_000)
    .sort((a, b) => (huntMelhorConferida.get(a.nick) ?? 0) - (huntMelhorConferida.get(b.nick) ?? 0))[0];
  if (!s) return;
  huntMelhorConferida.set(s.nick, agora);
  const r = await caca.consultar({
    nick: s.nick, conta: s.conta, ordem: 'xp',
    medidor: (slug, pk) => s.ritmoMedido(slug, pk) ?? null, metricas: s.metricas ?? null,
    aoPasso: () => new Promise((ok) => setImmediate(ok)),
  });
  const melhor = r?.linhas?.[0];
  const atual = r?.atual;
  if (r?.erro || !melhor || !atual || melhor.slug === atual.slug || !(atual.xpH > 0) || melhor.xpH / atual.xpH - 1 < 0.10) { huntMelhorAgora.delete(s.nick); return; }
  const ganho = Math.round((melhor.xpH / atual.xpH - 1) * 100);
  huntMelhorAgora.set(s.nick, { slug: melhor.slug, nome: melhor.nome, nivel: melhor.nivel, ganho, atual: atual.nome, em: agora });
  const chave = `${s.nick}|${melhor.slug}`;
  if (agora - (huntMelhorAvisada.get(chave) ?? 0) >= 6 * 3_600_000) {
    huntMelhorAvisada.set(chave, agora);
    mostrarAviso({ tipo: 'melhorHunt', titulo: `${s.nick}: tem hunt melhor agora`, texto: `${melhor.nome} (nível ${melhor.nivel}) rende +${ganho}% de XP/h que ${atual.nome}. A troca é você quem faz, em Onde caçar.`, alvo: 'caca' });
  }
}

// Metas de pontos por canal (Lives › Pontos por dia).
const ARQUIVO_METAS = join(PASTA_DADOS, 'metas-canais.json');
let metasCanais = normalizarMetas(lerJsonDe(ARQUIVO_METAS, {}));

function extrasDaConta(nick) {
  const s = hub.sessoes.get(nick);
  if (!s) return null;
  const horas = s.msOnline() / 3_600_000;
  const cat = caca.catalogos(nick);
  const inv = inventario(s.conta, cat, s.metricas, horas);
  const auto = (kind, id) => reabLigadoPara(nick) && regrasDe(nick).some((r) => r.ligado && r.kind === kind && r.id === id);
  const custos = custosDaSessao({ metricas: s.metricas, catalogos: cat, horas });
  return {
    custos: { custoH: custos.custoH, lucroH: custos.lucroH, custo: custos.custo, lucro: custos.lucro },
    // 1.3: os números do cartão novo (drops, mochila, Treinador, tempo e lucro).
    cartao: (() => { try { return dadosDoCartao({ metricas: s.metricas, ritmo: ritmoDaSessao(s.metricas, Date.now(), s.msOnline()), inv, bonus: (() => { try { return bonusDaConta(s, cat); } catch { return null; } })(), custos, msOnline: s.msOnline() }); } catch { return null; } })(),
    projecaoReab: projecaoReab(nick, s, horas, cat),
    estoque: {
      ...inv.resumo, bolaPrincipal: inv.bolas[0] ? { id: inv.bolas[0].id, nome: inv.bolas[0].nome, qtd: inv.bolas[0].qtd } : null, temEstoque: inv.temEstoque,
      pocaoPrincipal: (() => { const p = inv.pocoes.find((x) => x.automatico) ?? inv.pocoes[0]; return p ? { id: p.id, nome: p.nome } : null; })(),
      autoPocao: inv.pocoes.some((p) => auto('item', p.id)), autoBola: inv.bolas[0] ? auto('ball', inv.bolas[0].id) : false,
      reviveNoJogo: !!s.conta?.automation?.autoRevive, reabRevive: inv.revives.some((p) => auto('item', p.id)) || regrasDe(nick).some((r) => r.ligado && /revive/i.test(r.nome ?? '') && reabLigadoPara(nick)),
    },
    online: resumoOnline(tempoOnline, nick, s.msOnline()),
    bonusXp: (() => { try { return resumoDoBonusXp(bonusDaConta(s, cat)); } catch { return null; } })(),
    ritmoConta: ritmoDaConta(nick, s),
    huntMelhor: huntMelhorAgora.get(nick) ?? null,
    semAbatesMin: semAbates.get(nick) ?? 0,
    relogios: relogiosDaConta(s.conta, { ovos: caca.jogo?.mod?.chocadeira?.OVO_POR_ID, modTorre: caca.jogo?.mod?.torre, torre: s.torre, guerra: s.conta?.guild?.id != null ? s.guerra : null }).filter((r) => (r.ate || r.pronto || r.livre) && r.grupo !== 'Lives' && r.nome !== 'VIP').sort((a, b) => (b.pronto - a.pronto) || (!!b.livre - !!a.livre) || ((a.ate ?? Infinity) - (b.ate ?? Infinity))).slice(0, 4),
  };
}

// Idioma da tela: o escolhido nas Preferências ou, sem escolha, o do sistema (inglês, espanhol ou português).
function idiomaDaTela() {
  const forcado = process.env.HUB_IDIOMA;
  if (['pt', 'en', 'es'].includes(forcado)) return forcado;
  if (prefs?.idioma) return prefs.idioma;
  if (modoDemo) return 'pt'; // demonstração e testes: sempre o mesmo idioma, qualquer que seja o do sistema
  const loc = String(app.getLocale?.() ?? '').toLowerCase();
  return loc.startsWith('es') ? 'es' : loc.startsWith('en') ? 'en' : 'pt';
}

// ---------- leituras do jogo (só consulta): Torre, Guerra de Guilds e aceite dos Termos ----------
const versaoDosTermos = () => caca.jogo?.mod?.termos?.TERMOS_VERSAO ?? null;
function avisosDoJogo(c) {
  return {
    termosPendentes: termosPendentes(c.termosVersao, versaoDosTermos()),
    avisoGuerra: avisoDaGuerra(c.guerra),
  };
}
// A cada minuto, no máximo uma consulta por conta: Torre a cada 10 min (e logo após a virada das 18h),
// Guerra a cada 30 min (só se a conta tem guild) e os Termos a cada 6 h. Com "Parar tudo", nada sai.
const avisadosDoJogo = new Set();
async function consultarVoto(s) {
  try {
    const d = await s.lerVoto();
    if (d && !d.erro) votos[s.nick] = lerVoto(d);
    else if (d?.erro) log(`${s.nick}: não consegui ler o voto do IdleHub (status ${d.erro})`);
  } catch (e) { log(`${s.nick}: não consegui ler o voto do IdleHub (${e.message})`); }
}

async function rodadaLeiturasDoJogo() {
  if (!hub || modoDemo || hub.guardiao.parado) return;
  const agora = Date.now();
  for (const s of hub.sessoes.values()) {
    if (s.status !== 'online' || !s.conta) continue;
    if (precisaPedirTorre(s.torre, agora) && (!s.torrePedidaEm || agora - s.torrePedidaEm > 5 * 60_000)) {
      s.torrePedidaEm = agora;
      hub.comando(s.nick, { t: 'torre.info' });
    } else if (s.conta.guild?.id != null && precisaPedirGuerra(s.guerra, agora) && (!s.guerraPedidaEm || agora - s.guerraPedidaEm > 15 * 60_000)) {
      s.guerraPedidaEm = agora;
      hub.comando(s.nick, { t: 'guild.pvp.info', forca: 1 });
    } else if (precisaLerTermos(s.termos, agora) && (!s.termosLidosEm || agora - s.termosLidosEm > 30 * 60_000)) {
      s.termosLidosEm = agora;
      await s.lerTermos().catch((e) => log(`${s.nick}: não consegui conferir os Termos (${e.message})`));
    }
    // Voto do IdleHub: a cada 30 min (e logo que a espera acabar), só leitura.
    if (precisaConsultarVoto(votos[s.nick], agora) && agora - (votoConsultadoEm[s.nick] ?? 0) >= 5 * 60_000) {
      votoConsultadoEm[s.nick] = agora;
      await consultarVoto(s);
    }
    // Avisos do Windows: uma vez por situação.
    const termos = termosPendentes(s.termos?.versao, versaoDosTermos());
    const chaveT = `${s.nick}|termos|${versaoDosTermos()}`;
    if (termos && !avisadosDoJogo.has(chaveT)) {
      avisadosDoJogo.add(chaveT);
      mostrarAviso({ tipo: 'termos', titulo: `${s.nick}: aceite os Termos novos no jogo`, texto: 'O PokeIdle tem Termos de Uso novos. Abra Ver o jogo e aceite; o hub não aceita por você.', alvo: s.nick });
    }
    const guerra = avisoDaGuerra(s.guerra);
    const chaveG = `${s.nick}|guerra|${s.guerra?.ultima?.dia ?? ''}|${s.guerra?.posicao ?? ''}`;
    if (guerra && !avisadosDoJogo.has(chaveG)) {
      avisadosDoJogo.add(chaveG);
      mostrarAviso({ tipo: 'termos', titulo: `${s.nick}: Guerra de Guilds`, texto: guerra, alvo: s.nick });
    }
  }
}

// Estoque, horas e relógios mudam devagar: recalcula no máximo a cada 5 s por conta.
const extrasCache = new Map();
function comExtras(painel) {
  const agora = Date.now();
  return {
    ...painel,
    contas: painel.contas.map((c) => {
      let e = extrasCache.get(c.nick);
      if (!e || agora - e.em > 5_000) { e = { em: agora, v: extrasDaConta(c.nick) }; extrasCache.set(c.nick, e); }
      return { ...c, extras: e.v, ...avisosDoJogo(c) };
    }),
  };
}

// O que a tela mostra agora (a tela avisa): o que não está à vista não é calculado nem enviado.
const visao = { registro: false };
const janelaVisivel = () => !!janela && !janela.isDestroyed() && janela.isVisible() && !janela.isMinimized();

// ---------- conta principal ----------
// A que fica em destaque e recebe os bônus das lives. Sem escolha salva (ou se ela saiu), a primeira cadastrada.
function contaPrincipal(nicks = hub ? [...hub.sessoes.keys()] : []) {
  return nicks.includes(prefs.contaPrincipal) ? prefs.contaPrincipal : nicks[0] ?? null;
}
// Principal primeiro, com a marca; as outras na ordem do cadastro.
function ordenarContas(painel) {
  const principal = contaPrincipal(painel.contas.map((c) => c.nick));
  const contas = painel.contas.map((c) => ({ ...c, principal: c.nick === principal }));
  contas.sort((a, b) => b.principal - a.principal);
  return { ...painel, contas, contaPrincipal: principal };
}
// Reabastecer: cada conta liga o seu (configuração antiga, sem lista: só a principal).
function reabLigadoPara(nick) {
  return Array.isArray(reab.config.contas) ? reab.config.contas.includes(nick) : !!reab.config.ativo && nick === contaPrincipal();
}

// ---------- janela, avisos e bandeja ----------
function mostrarJanela(alvo = null) {
  if (!janela || janela.isDestroyed()) return;
  if (janela.isMinimized()) janela.restore();
  janela.show();
  janela.focus();
  if (alvo && alvo !== 'hub') janela.webContents.send('abrir', alvo);
  atualizarJanela().catch(() => {});
}

// Mostra um aviso do Windows, respeitando o que você marcou. `forcar`: o botão Testar aviso.
// ---------- lembrete de VPN (src/vpn.js): só avisa, nunca mexe na VPN ----------
let estadoVpn = { vpn: false, motivos: [], nomes: [], em: 0 };
let vpnConferidaEm = 0;
let vpnAvisadaEm = 0;
let vpnAvisadaNomes = '';
const executar = (cmd, args) => new Promise((ok) => {
  execFile(cmd, args, { windowsHide: true, timeout: 15_000, maxBuffer: 1_000_000 }, (erro, saida) => ok(erro ? null : String(saida)));
});
async function lerRedeParaVpn() {
  let adaptadores = [];
  if (process.platform === 'win32') {
    const saida = await executar('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', COMANDO_WINDOWS]);
    adaptadores = saida ? adaptadoresDoWindows(saida) : [];
  } else if (process.platform === 'linux') {
    let rotas = '';
    try { rotas = readFileSync('/proc/net/route', 'utf8'); } catch { rotas = ''; }
    adaptadores = adaptadoresDoLinux(networkInterfaces(), rotas);
  }
  let proxy = 'DIRECT';
  try { proxy = await session.defaultSession.resolveProxy('https://pokeidle.io/'); } catch { proxy = 'DIRECT'; }
  return { adaptadores, proxy };
}
async function conferirVpn(motivo = 'rodada', { forcar = false } = {}) {
  const agora = Date.now();
  if (!forcar && agora - vpnConferidaEm < 60_000) return estadoVpn;
  vpnConferidaEm = agora;
  if (process.env.HUB_DEMO && !process.env.HUB_DEMO_VPN) return estadoVpn;
  const rede = process.env.HUB_DEMO_VPN ? { adaptadores: [{ nome: 'NordLynx', descricao: 'NordLynx Tunnel', ligado: true, rotaPadrao: true, metrica: 0 }], proxy: 'DIRECT' } : await lerRedeParaVpn();
  const r = avaliarVpn(rede);
  const antes = estadoVpn.vpn;
  estadoVpn = { ...r, em: agora };
  if (r.vpn) {
    const nomes = r.nomes.join('|');
    // Avisa quando aparece, quando muda, e de novo a cada hora enquanto continuar ligada.
    if (!antes || nomes !== vpnAvisadaNomes || agora - vpnAvisadaEm > 60 * 60_000) {
      vpnAvisadaEm = agora;
      vpnAvisadaNomes = nomes;
      log(`VPN: ${r.motivos.join('; ')} (${motivo})`);
      if (!modoDemo) mostrarAviso({ tipo: 'vpn', ...textoDoAvisoVpn(r), alvo: 'hub' }); // na demonstração, só o alerta do rodapé
    }
  } else if (antes) {
    log('VPN: não vejo mais VPN nem proxy');
  }
  return estadoVpn;
}

// No registro do hub (que pode ir para um relatório de erro) não entra o nick de quem te mandou mensagem.
const avisoParaLog = (a) => (a.tipo === 'mensagem' ? `${String(a.titulo).split(':')[0]}: mensagem recebida` : `${a.titulo}${a.texto ? ` — ${a.texto}` : ''}`);
function mostrarAviso(aviso, { forcar = false } = {}) {
  if (!forcar) {
    if (!prefs.avisos.ligado || prefs.avisos.tipos[aviso.tipo] === false) return null;
    // Venda: só a moeda escolhida (as duas, só gemas ou só ouro).
    if (aviso.tipo === 'venda' && aviso.moeda && prefs.avisos.vendaMoeda !== 'ambas' && prefs.avisos.vendaMoeda !== aviso.moeda) return null;
    // Atividade: guarda todo aviso de um tipo ligado, mesmo os que não viram notificação (hub na tela).
    atividade = anotarAtividade(atividade, { ...aviso, nick: nickDoAviso(aviso, hub ? [...hub.sessoes.keys()] : []) });
    salvarAtividade();
    // "Na tela" é a janela do hub em primeiro plano E você mexendo no PC: com 2 min sem teclado e mouse, avisa mesmo assim.
    let ocioso = 0;
    try { ocioso = powerMonitor.getSystemIdleTime(); } catch { ocioso = 0; }
    const naTela = janela && !janela.isDestroyed() && janela.isVisible() && !janela.isMinimized() && janela.isFocused() && ocioso < 120;
    if (naTela && !prefs.avisos.mesmoNaTela) { log(`Aviso (hub na tela, sem notificação): ${avisoParaLog({ ...aviso, texto: '' })}`); return null; }
  }
  log(`Aviso: ${avisoParaLog(aviso)}`);
  // Discord e Telegram: os tipos marcados na coluna "Celular" (com o webhook ou o bot salvo), com o ícone do jogo.
  const paraDiscord = !forcar && prefs.avisos.discord.ligado && envioDiscord;
  const paraTelegram = !forcar && prefs.avisos.telegram?.ligado && envioTelegram;
  if ((paraDiscord || paraTelegram) && prefs.avisos.discord.tipos[aviso.tipo]) {
    const em = Date.now();
    imagemDoAviso(aviso).catch(() => null).then((imagem) => {
      const url = paraDiscord ? lerWebhook() : null;
      if (url) envioDiscord.enviar(url, { ...aviso, em }, imagem);
      const tg = paraTelegram ? lerTelegram() : null;
      if (tg?.token && tg.chat) envioTelegram.enviar(tg.token, tg.chat, { ...aviso, em }, imagem);
    });
  }
  return notificar({ titulo: aviso.titulo, texto: aviso.texto ?? '', icone: bandeja?.icone, bandeja, aoClicar: () => mostrarJanela(aviso.alvo) });
}

// A cada 30 s, com a janela à vista ou não (é justamente quando você não está olhando que o aviso serve).
async function rodadaAvisos() {
  if (encerrado) return; // o hub está fechando
  if (!hub || modoDemo) return;
  const painel = hub.estadoParaPainel();
  const extras = Object.fromEntries(painel.contas.map((c) => [c.nick, extrasDaConta(c.nick)]));
  // Mercado: só a leitura recente (monitor ligado), sem os anúncios a 2 (piso).
  const linhas = new Map((mercado.precos.linhas ?? []).map((l) => [l.itemId, l]));
  const recente = mercado.config.ativo && Date.now() - (mercado.precos.em || 0) < 3 * mercado.config.aCadaMin * 60_000;
  const nomes = mapaDeNomes();
  const mercadoAbaixo = recente ? mercado.config.observados.filter((o) => situacaoObservado(o, linhas.get(o.itemId)).abaixo).map((o) => {
    const l = linhas.get(o.itemId);
    const partes = [];
    if (o.alvoGold != null && l.minGold != null && l.minGold <= o.alvoGold) partes.push(`${l.minGold.toLocaleString('pt-BR')} de ouro (seu alvo: ${o.alvoGold.toLocaleString('pt-BR')})`);
    if (o.alvoOrb != null && l.minOrb != null && l.minOrb <= o.alvoOrb) partes.push(`${l.minOrb.toLocaleString('pt-BR')} gemas (seu alvo: ${o.alvoOrb.toLocaleString('pt-BR')})`);
    const moeda = o.alvoGold != null && l.minGold != null && l.minGold <= o.alvoGold ? 'gold' : 'orb';
    return { itemId: o.itemId, moeda, nome: o.nome || nomes.get(o.itemId) || `Item ${o.itemId}`, texto: `Menor anúncio: ${partes.join(' e ')}. Clique para abrir a compra (ela só sai com o seu clique em Confirmar).` };
  }) : [];
  const condicoes = condicoesDoHub({
    contas: painel.contas.map((c) => ({
      nick: c.nick, status: c.status, motivo: c.motivo, principal: c.nick === contaPrincipal(),
      vinculos: { twitch: !!c.lives?.twitch?.vinculado, kick: !!c.lives?.kick?.vinculado },
      semAbatesMin: semAbates.get(c.nick) ?? 0,
      captcha: c.captcha, teto: c.teto,
    })),
    lives: livesComResgate(),
    livesLogado: { twitch: await lives?.logado('twitch'), kick: await lives?.logado('kick') },
    extras,
    mercadoAbaixo,
    mercadoOfertas: recente ? ofertasParaAviso(semRevendaDePresos(avaliarAnuncios(linhas, { mod: caca.jogo?.mod, historico: mercado.precos.minimos }))).map((o) => ({
      ...o, nome: nomes.get(o.itemId) || `Item ${o.itemId}`, veredito: o.veredito.nome, pct: Math.round(o.razao * 100),
      texto: `Menor anúncio ${o.min.toLocaleString('pt-BR')} ${o.nomeMoeda}; a média vendida em 7 dias é ${Math.round(o.media).toLocaleString('pt-BR')}. Revender na média rende +${o.lucroUn.toLocaleString('pt-BR')} por unidade já sem a taxa. Clique para abrir a compra (ela só sai com o seu clique em Confirmar).`,
    })) : [],
  }).concat(lembretesDoDia({
    contas: [...hub.sessoes.values()].filter((x) => x.status === 'online' || visor?.aberto(x.nick)).map((x) => ({ nick: x.nick, nivel: x.conta?.level, tipoDoDia: x.conta?.diaSazonal?.tipo, passeUltimo: x.conta?.passe?.ultimo, passeDegrau: x.conta?.passe?.degrau })),
  }));
  const nicks = [...hub.sessoes.keys()];
  const premiumDasContas = nicks.map((nick) => ({ nick, premiumAte: situacaoDoPasse(hub.sessoes.get(nick)?.conta, caca?.jogo?.mod?.passe).premiumAte }));
  // Habilidades do Inicial: um aviso por marco (Ao2 e TM), de toda conta com o estado do jogo carregado.
  const inicialDasContas = nicks.filter((nick) => hub.sessoes.get(nick)?.conta).map((nick) => ({ nick, inicial: situacaoDoInicial(hub.sessoes.get(nick).conta, caca?.jogo?.mod?.inicial) }));
  const vitrineRecente = mercado.config.ativo && potencial.ultimaCompleta && Date.now() - potencial.ultimaCompleta.em < 45 * 60_000;
  const extrasDeAviso = [...(vitrineRecente ? condicoesDaVitrine(vitrineComGanho(150), mercado.config.alertaPk) : []), ...condicoesDeObjetivos(objetivos, nicks), ...condicoesDoVoto(votos), ...condicoesDoPremium(premiumDasContas), ...condicoesDoInicial(inicialDasContas)];
  const antes = JSON.stringify(vigia.avisados);
  for (const a of vigia.verificar(condicoes.concat(extrasDeAviso))) mostrarAviso(a);
  for (const [nick, s] of hub.sessoes) if (s.status === 'online') await conferirHuntMelhor(nick, s).catch((e) => log(`Hunt melhor: ${e.message}`));
  if (JSON.stringify(vigia.avisados) !== antes) {
    try { escreverSeguro(ARQUIVO_AVISADOS, JSON.stringify(vigia.avisados)); } catch { /* sem disco */ }
  }
  atualizarBandeja(painel);
}

function atualizarBandeja(painel = hub?.estadoParaPainel()) {
  if (!bandeja || !painel) return;
  const contas = painel.contas.map((c) => `${c.nick}: ${c.rotulo ?? c.status}${c.mapa ? ` · ${c.mapa.replace(/[-_]/g, ' ')}` : ''}`);
  const ls = lives?.estado() ?? [];
  const comLive = ls.filter((l) => l.canal).length;
  const linhas = [...contas, `Lives: ${comLive} de ${ls.length} assistindo`];
  bandeja.atualizar({ dica: `PokeHubIdle\n${linhas.join('\n')}`, linhas, avisosLigados: prefs.avisos.ligado });
}

// Abrir com o Windows: o próprio Electron do hub, com a pasta do hub, começando minimizado.
function abrirComWindows(ligar) {
  if (process.platform !== 'win32' || modoDemo) return false;
  const opcoes = { path: process.execPath, args: [app.getAppPath(), '--na-bandeja'] };
  app.setLoginItemSettings({ ...opcoes, openAtLogin: !!ligar });
  return app.getLoginItemSettings(opcoes).openAtLogin;
}

// Bônus de XP da conta: os que o hub lê do estado e, se o XP medido por abate passar de 5% acima, o resto
// como "bônus que o hub não identificou" (Sacrifício, Raid, Prey…), para o planejador não errar para menos.
function bonusDaConta(s, cat = caca.catalogos(s.nick), base = caca.xpBaseDaHunt(s.nick, s.conta?.huntSlug)) {
  const bonus = bonusDeXp(s.conta, { analyser: caca.jogo?.mod?.analyser, tiposBoost: cat.tiposBoost ?? [] });
  const extra = bonusNaoIdentificado({ medido: s.xpDaHuntAtual?.(), xpBase: base?.xp, bonusTreinador: bonus.treinador });
  if (!extra) return bonus;
  return { treinador: bonus.treinador * extra.mult, pokemon: bonus.pokemon * extra.mult, itens: [...bonus.itens, extra] };
}

// Planejador: quando chega no nível pedido, para o treinador e o pokémon que está caçando.
function planejarConta(nick, { alvoTreinador, alvoPokemon, alvoOuro } = {}) {
  const s = hub.sessoes.get(nick);
  const conta = s?.conta;
  if (!conta) return { ok: false, erro: 'esperando o estado do jogo' };
  const pk = (conta.pokemons ?? []).find((p) => p.id === conta.activeId);
  const ritmo = s.resumo().ritmo;
  const cat = caca.catalogos(nick);
  const base = caca.xpBaseDaHunt(nick, conta.huntSlug);
  const bonus = bonusDaConta(s, cat, base);
  // Ritmo: abates por hora medidos × XP do abate na hunt × bônus de agora (não se confunde quando um bônus
  // começou ou acabou no meio da sessão). Sem isso, usa o XP por hora medido.
  const porAbates = ritmo?.abatesH > 0 && base?.xp > 0;
  const xpH = (quem) => (porAbates ? ritmo.abatesH * base.xp * bonus[quem] : ritmo?.[quem === 'treinador' ? 'xpTreinadorH' : 'xpPokemonH'] ?? null);
  // O boost dos Atrasados acaba num nível do treinador: para o pokémon, vale até a hora em que o treinador chega lá.
  const chegaNoNivel = (n) => planejarNivel({ xpAtual: Number(conta.xp), nivelAlvo: n, xpH: xpH('treinador'), bonus: bonusComFim(bonus.itens, 'treinador') }).chegaEm;
  const fins = (quem) => bonusComFim(bonus.itens, quem, { chegaNoNivel });
  const um = (quem, nivel, xp, xpNivel, xpProximo, alvo) => {
    if (!curvaConfere(Number(nivel), xpNivel, xpProximo)) return { erro: 'a curva de XP não bateu com o que o jogo mandou; o planejador não chuta' };
    const a = Math.max(Number(nivel) + 1, Math.min(5000, Math.floor(Number(alvo) || Number(nivel) + 10)));
    return { nivel: Number(nivel), alvo: a, mult: porAbates ? bonus[quem] : null, ...planejarNivel({ xpAtual: Number(xp), nivelAlvo: a, xpH: xpH(quem), bonus: fins(quem) }) };
  };
  // XP Share da Equipe: cada um leva a fatia dele do XP do pokémon de batalha (os mesmos bônus e os mesmos fins).
  const xpPk = pk ? xpH('pokemon') : null;
  const equipe = equipeComXpShare(conta, caca?.jogo?.mod?.xpShareHeld).map((m) => {
    const base = { id: m.id, nome: m.nome, looktypes: m.looktypes, nivel: m.nivel, fatia: m.fatia, item: m.item, naCasa: m.naCasa };
    if (m.naCasa || !(xpPk > 0) || !curvaConfere(m.nivel, m.xpNivel, m.xpProximo)) return base;
    const xpHm = xpPk * m.fatia;
    return { ...base, xpH: xpHm, plano: planejarNivel({ xpAtual: m.xp, nivelAlvo: m.nivel + 1, xpH: xpHm, bonus: fins('pokemon') }) };
  });
  return {
    ok: true,
    fonte: porAbates ? 'abates' : ritmo ? 'medido' : null,
    treinador: um('treinador', conta.level, conta.xp, conta.xpNivel, conta.xpProximo, alvoTreinador),
    pokemon: pk ? um('pokemon', pk.level, pk.xp, pk.xpNivel, pk.xpProximo, alvoPokemon) : null,
    nomePokemon: pk?.nome ?? null,
    equipe,
    ouro: (() => {
      const horas = s.msOnline() / 3_600_000;
      const c = custosDaSessao({ metricas: s.metricas, catalogos: cat, horas });
      return { agora: Number(conta.gold) || 0, ouroH: c.ouroH, custoH: c.custoH, ...planejarOuro({ ouroAgora: conta.gold, alvo: alvoOuro, lucroH: c.lucroH, horasMedidas: horas }) };
    })(),
  };
}

// Troca automática das lives: roda sempre, com ou sem a janela à vista (antes ia junto com o desenho da tela).
let oficiaisAtuais = { twitch: [], kick: [] };
function logicaDasLives() {
  if (!hub || modoDemo) return;
  oficiaisAtuais = oficiaisAoVivo();
  // Lives nas outras contas: só contas que estão no hub (a principal tem os lugares de sempre).
  const principal = contaPrincipal();
  lives?.definirContas([...hub.sessoes.keys()].filter((n) => n !== principal));
  lives?.definirAoVivo(oficiaisAtuais);
}

// Lives nas outras contas (1.2): o que a tela mostra de cada conta. Máximo de 16 lives no PC (4 contas x 4).
const MAX_LIVES_PC = 16;
async function livesDasContas(todas) {
  if (!lives) return [];
  if (modoDemo) {
    const lugar = (indice, plataforma, canal, saldo, pontosH, sub = false) => ({ indice, plataforma, canal, saldo, saldoExato: true, pontosH, sub });
    return [
      { nick: 'Segunda', ligada: true, logado: { twitch: true, kick: false }, subs: { twitch: [], kick: [] }, prioridade: { twitch: ['faturetosl'], kick: [] }, lugares: [lugar(4, 'twitch', 'faturetosl', 12840, 252, true), lugar(5, 'twitch', 'kennzy', 3310, 240), lugar(6, 'kick', null, null, null), lugar(7, 'kick', null, null, null)] },
      { nick: 'Terceira', ligada: false, logado: { twitch: null, kick: null }, subs: { twitch: [], kick: [] }, prioridade: { twitch: [], kick: [] }, lugares: [] },
    ];
  }
  const principal = contaPrincipal();
  const nicks = modoDemo ? (hub ? [...hub.sessoes.keys()] : []) : [...hub.sessoes.keys()];
  const saida = [];
  for (const nick of nicks.filter((n) => n !== principal)) {
    const c = lives.contasExtras[nick];
    saida.push({
      nick,
      ligada: !!c?.ligada,
      logado: c?.ligada ? { twitch: await lives.logado('twitch', { dono: nick }), kick: await lives.logado('kick', { dono: nick }) } : { twitch: null, kick: null },
      lugares: todas.filter((l) => l.dono === nick),
      subs: c?.subs ?? { twitch: [], kick: [] },
      prioridade: c?.prioridade ?? { twitch: [], kick: [] },
    });
  }
  return saida;
}

// Horas online: conta online pela conexão leve OU com a tela do jogo aberta no hub.
let ultimoOnline = Date.now();
function contarOnline() {
  const agora = Date.now();
  const passou = Math.min(60_000, agora - ultimoOnline);
  ultimoOnline = agora;
  if (!hub) return;
  for (const [nick, s] of hub.sessoes) {
    const online = s.status === 'online' || !!visor?.aberto(nick);
    if (online) somarOnline(tempoOnline, nick, passou, agora);
    // Histórico do dia: o que a sessão ganhou desde a última leitura, e na hunt de agora.
    const m = s.metricas;
    if (!m) continue;
    const delta = deltaDasMetricas(ultimasMetricas.get(nick), m);
    ultimasMetricas.set(nick, { xpTreinador: m.xpTreinador, xpPokemon: m.xpPokemon, ouro: m.ouro, abates: m.abates, capturas: m.capturas, shinies: m.shinies });
    anotarDeltas(historico, { nick, dia: diaLocal(agora), delta: { ...delta, ms: online ? passou : 0 }, hunt: s.conta?.huntSlug ?? null });
  }
}

// Tudo que a janela de detalhes da conta mostra.
function detalhesDaConta(nick) {
  const s = hub.sessoes.get(nick);
  if (!s) return { ok: false, erro: 'conta desconhecida' };
  const conta = s.conta ?? {};
  const horas = s.msOnline() / 3_600_000;
  const cat = caca.catalogos(nick);
  const base = caca.xpBaseDaHunt(nick, conta.huntSlug);
  const bonus = bonusDaConta(s, cat, base);
  return {
    ok: true,
    nick,
    xp: { ...xpDetalhado({ conta, metricas: s.metricas, horas, xpBase: base?.xp ?? null, bonus }), hunt: base },
    capturas: s.capturas.slice(0, 100).map((c) => {
      const nota = notaDaCaptura(c, { mod: caca.jogo?.mod, especies: caca.jogo?.especies });
      return { ...c, nota, notaDoJogo: c.nota != null, valor: valorDaCaptura({ ...c, nota }) };
    }),
    mercadoLigado: !!mercado.config.ativo,
    mercadoLidoEm: mercado.precos.em || null,
    bolsa: valorDaBolsa({ itens: conta.items ?? conta.itens ?? {}, linhas: linhasDoMercadoAgora(), catalogo: catalogoDeItens(cat), mod: caca.jogo?.mod }),
    loot: lootDaSessao({ drops: s.metricas.drops ?? {}, horas, linhas: linhasDoMercadoAgora(), catalogo: catalogoDeItens(cat), mod: caca.jogo?.mod }),
    pvp: timeNoPvp(conta),
    cura: curaDaConta(conta, s, horas, cat),
    contagem: { capturas: s.metricas.capturas, shinies: s.metricas.shinies, shiniesVistos: s.metricas.shiniesVistos, horas },
    estoque: inventario(conta, cat, s.metricas, horas),
    custos: custosDaSessao({ metricas: s.metricas, catalogos: cat, horas }),
    online: resumoOnline(tempoOnline, nick, s.msOnline()),
    relogios: relogiosDaConta(conta, { ovos: caca.jogo?.mod?.chocadeira?.OVO_POR_ID, modTorre: caca.jogo?.mod?.torre, torre: s.torre, guerra: conta?.guild?.id != null ? s.guerra : null }),
    painel: painelDaConta({ conta, ritmo: s.resumo().ritmo, catalogos: cat, hunt: base, modInicial: caca?.jogo?.mod?.inicial }),
    principal: nick === contaPrincipal(),
    visorAberto: !!visor?.aberto(nick),
  };
}

async function atualizarJanela() {
  // Janela minimizada ou escondida: nada é montado nem desenhado (os eventos esperam, até 200).
  if (!janelaVisivel()) return;
  const oficiais = modoDemo ? { twitch: [], kick: [] } : oficiaisAtuais;
  const painel = ordenarContas(modoDemo ? (await import('./demo.js')).estadoDemo() : comExtras(hub.estadoParaPainel()));
  for (const c of painel?.contas ?? []) if (c?.nick) nicksVistos.add(c.nick);
  if (!visao.registro) painel.guardiao = (painel.guardiao ?? []).slice(0, 0);
  janela.webContents.send('atualizar', {
    ...painel,
    memoriaMB: memoriaMB(),
    monitor: monitorAmostras.at(-1) ? { cpuPc: monitorAmostras.at(-1).cpuPc, mb: monitorAmostras.at(-1).mbHub, partes: { twitch: monitorAmostras.at(-1).partes?.twitch ?? null, kick: monitorAmostras.at(-1).partes?.kick ?? null } } : null,
    atividadeNova: naoVistos(atividade),
    atividadePorConta: modoDemo ? (await import('./demo.js')).atividadePorContaDemo(atividade) : naoVistosPorConta(atividade),
    flutuanteAberto: !!(flutuante && !flutuante.isDestroyed()),
    online: modoDemo ? { online: 1834, em: Date.now() } : online,
    onlineUnicos,
    lives: modoDemo ? painel.lives.map((l, i) => ({ ...l, sub: !!l.canal && (lives?.subs[l.plataforma] ?? []).includes(l.canal), video: lives ? lives.videoVisivel(lives.lugares[i]) : true, verVideo: !!lives?.lugares[i]?.verVideo, qualidadeKick: l.plataforma === 'kick' ? '160p30' : null })) : livesComResgate(),
    livesSubs: lives?.subs ?? { twitch: [], kick: [] },
    cartaoCampos: prefs.cartao.campos,
    cartaoEstilo: prefs.cartao.estilo,
    economiaServidor: prefs.economia.servidor,
    regrasAceitas: modoDemo && !process.env.HUB_DEMO_REGRAS ? true : prefs.regras.aceitas === REGRAS_VERSAO,
    livesContas: await livesDasContas(modoDemo ? [] : livesComResgate()),
    livesPrioridade: lives?.prioridade ?? { twitch: [], kick: [] },
    livesMesmoCanal: !!lives?.permitirMesmoCanal,
    livesMemoria: lives?.memoriaEstimada() ?? null,
    oficiais: modoDemo ? painel.oficiais : oficiais,
    livesLigadas: lives?.ligadas ?? false,
    pegarBau: lives?.pegarBau ?? false,
    mostrarVideo: lives?.mostrarVideo ?? true,
    vpn: estadoVpn.vpn ? { motivos: estadoVpn.motivos, nomes: estadoVpn.nomes } : null,
    ultimoResgate: modoDemo ? { plataforma: 'twitch', canal: 'faturetosl', pts: 1500, em: Date.now() - 3 * 3_600_000 } : lives?.ultimoResgate ?? null,
    atualizacao: modoDemo && process.env.HUB_DEMO_ATUALIZACAO ? { versao: '0.4.0', modo: 'instalado', repo: 'exemplo/pokeidle-hub', situacao: 'pronta', versaoNova: '0.4.1', pronta: true } : atualizacao?.resumo() ?? null,
    modoLeve: modoDemo ? !!process.env.HUB_DEMO_LEVE : lives?.modoLeve ?? false,
    livesLogado: { twitch: await lives?.logado('twitch'), kick: await lives?.logado('kick') },
    visores: visor?.nicks() ?? [],
    registros: registros.slice(0, visao.registro ? 40 : 1),
    agora: Date.now(),
  });
  if (eventosPendentes.length) {
    janela.webContents.send('eventos', eventosPendentes);
    eventosPendentes = [];
  }
}

// ---------- Monitor: CPU e memória por parte, a cada 5 s ----------
let monitorAmostras = [];
let cpusAntes = null;
function lerMonitor() {
  const dono = lives?.processosPorParte?.() ?? new Map();
  for (const w of visor?.paginas() ?? []) { try { const pid = w.getOSProcessId?.(); if (pid) dono.set(pid, 'contas'); } catch { /* fechando */ } }
  const nucleos = cpus().length || 1;
  const partes = porParte(app.getAppMetrics(), dono, { nucleos });
  const agoraCpus = cpus();
  const cpuPc = cpuDoSistema(cpusAntes, agoraCpus);
  cpusAntes = agoraCpus;
  const amostra = { em: Date.now(), cpuPc, cpuHub: partes.total.cpu, mbHub: partes.total.mb, partes: partes.partes, ramPcMb: Math.round(totalmem() / 1048576), ramLivreMb: Math.round(freemem() / 1048576), nucleos };
  monitorAmostras = anotarAmostra(monitorAmostras, amostra);
  memoriaCache = { em: amostra.em, mb: amostra.mbHub };
  return amostra;
}

// ---------- Leveza: recarga das lives de tempos em tempos ----------
let livesRecarregadasEm = Date.now();
function rodadaLeveza() {
  const h = prefs.leveza.recarregarLivesH;
  if (!h || !lives?.ligadas) { livesRecarregadasEm = Date.now(); return; }
  if (Date.now() - livesRecarregadasEm < h * 3_600_000) return;
  livesRecarregadasEm = Date.now();
  lives.recarregarTodas();
}

// ---------- Relatório flutuante: janela sempre por cima (ou faixa mini) ----------
let flutuante = null;
const TAMANHO_FLUTUANTE = { janela: { width: 300, height: 360 }, faixa: { width: 460, height: 44 } };
// O que as Preferências precisam além das preferências: listas para montar as seções.
function extrasDasPrefs() {
  const nomes = mapaDeNomes();
  return {
    catalogoDrops: catalogoDrops.map((d) => ({ ...d, nome: nomes.get(d.id) || d.nome })),
    gruposDrop: GRUPOS_DROP,
    camposCartao: CAMPOS_CARTAO,
    colunasFlutuante: COLUNAS_FLUTUANTE,
    regrasLista: REGRAS,
    regrasVersao: REGRAS_VERSAO,
  };
}

// Último boss derrubado por conta (para o mini separar quem está em boss).
const ultimoBossEm = new Map();
function dadosDoFlutuante() {
  const painel = modoDemo ? null : hub?.estadoParaPainel();
  const contas = (painel?.contas ?? []).map((c) => ({
    nick: c.nick, status: c.status, rotulo: c.rotulo, principal: c.nick === contaPrincipal(),
    shinyVistos: c.metricas?.shiniesVistos ?? 0, shinyCapturados: c.metricas?.shinies ?? 0, capturas: c.metricas?.capturas ?? 0,
    raros: Object.entries(c.metricas?.raros ?? {}).filter(([k]) => k !== 'bossTokens').reduce((t, [, v]) => t + (Number(v) || 0), 0),
    xpH: c.ritmo?.xpTreinadorH ?? null,
    area: areaDaConta({ mapa: c.mapa, ultimoBossEm: ultimoBossEm.get(c.nick) ?? 0, hunts: caca?.porConta.get(c.nick)?.hunts ?? [], isOutlandPokeId: caca?.jogo?.mod?.outland?.isOutlandPokeId }),
  }));
  return {
    grupos: prefs.flutuante.porArea ? agruparPorArea(contas) : null, colunas: prefs.flutuante.colunas, areas: AREAS_FLUTUANTE,
    contas, online: contas.filter((c) => c.status === 'online').length,
    pontos: pontosDeHoje(lives?.porDia ?? {}, diaLocal()),
    mb: monitorAmostras.at(-1)?.mbHub ?? memoriaMB(), cpuPc: monitorAmostras.at(-1)?.cpuPc ?? null,
    atividade: naoVistos(atividade), modo: prefs.flutuante.modo,
  };
}
function abrirFlutuante() {
  if (flutuante && !flutuante.isDestroyed()) { flutuante.showInactive(); return flutuante; }
  const tam = TAMANHO_FLUTUANTE[prefs.flutuante.modo];
  flutuante = new BrowserWindow({
    ...tam, x: prefs.flutuante.x ?? undefined, y: prefs.flutuante.y ?? undefined,
    frame: false, resizable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, show: false,
    title: 'Relatório do PokeHubIdle', backgroundColor: '#1c2a72',
    webPreferences: { preload: join(AQUI, 'preload-flutuante.cjs'), sandbox: true, contextIsolation: true },
  });
  flutuante.setAlwaysOnTop(true, 'floating');
  flutuante.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  flutuante.webContents.on('will-navigate', (e) => e.preventDefault());
  flutuante.on('moved', () => {
    if (!flutuante || flutuante.isDestroyed()) return;
    const [x, y] = flutuante.getPosition();
    prefs.flutuante = { ...prefs.flutuante, x, y };
    salvarPrefs();
  });
  flutuante.on('closed', () => { flutuante = null; });
  flutuante.once('ready-to-show', () => flutuante?.showInactive());
  flutuante.loadFile(join(AQUI, 'janela', 'flutuante.html'), { query: { idioma: idiomaDaTela(), tema: prefs.tema } });
  return flutuante;
}
function fecharFlutuante() {
  if (flutuante && !flutuante.isDestroyed()) flutuante.destroy();
  flutuante = null;
}
function alternarFlutuante(abrir = !(flutuante && !flutuante.isDestroyed())) {
  prefs.flutuante = { ...prefs.flutuante, aberto: !!abrir };
  salvarPrefs();
  if (abrir) abrirFlutuante(); else fecharFlutuante();
  return !!abrir;
}
function enviarFlutuante() {
  if (!flutuante || flutuante.isDestroyed() || !flutuante.isVisible()) return;
  flutuante.webContents.send('flutuante:dados', modoDemo ? flutuanteDemo() : dadosDoFlutuante());
}
function flutuanteDemo() {
  const contas = [
    { nick: 'Treinador', status: 'online', principal: true, shinyVistos: 1, shinyCapturados: 1, capturas: 41, raros: 3, xpH: 1284600, area: 'outland' },
    { nick: 'Segunda', status: 'online', shinyVistos: 0, shinyCapturados: 0, capturas: 12, raros: 0, xpH: 640200, area: 'boss' },
    { nick: 'Terceira', status: 'online', shinyVistos: 2, shinyCapturados: 1, capturas: 77, raros: 1, xpH: 410900, area: 'hunt' },
  ];
  return {
    contas, grupos: prefs.flutuante.porArea ? agruparPorArea(contas) : null, colunas: prefs.flutuante.colunas, areas: AREAS_FLUTUANTE,
    online: 3, pontos: { twitch: 3840, kick: 960 }, mb: 534, cpuPc: 12.5, atividade: 2, modo: prefs.flutuante.modo,
  };
}

function registrarAcoes() {
  ipcMain.handle('conta:adicionar', async () => {
    try {
      const s = await entrarNoPokeIdle(janela);
      // Confere as regras ANTES de gravar: uma 5ª conta gravada faria o hub recusar o cadastro inteiro ao abrir.
      const jaExiste = hub.sessoes.has(s.nick);
      const conferencia = hub.guardiao.conferirContas([...hub.sessoes.keys()].filter((n) => n !== s.nick).map((nick) => ({ nick })).concat([{ nick: s.nick }]));
      if (!conferencia.ok) {
        log(`Adicionar conta: ${s.nick} recusada (${conferencia.motivo})`);
        return { ok: false, motivo: /repetida/.test(conferencia.motivo) ? 'Essa conta já está no hub (com outra grafia do nome).' : `Os Termos do PokeIdle permitem até 4 contas por pessoa; o hub já tem ${hub.sessoes.size}.` };
      }
      salvarConta(ARQUIVO_CONTAS, s);
      hub.adicionar(s);
      log(`Conta ${s.nick} ${jaExiste ? 'atualizada' : 'adicionada'} pela janela de login (${hub.sessoes.size} de 4)`);
      return { ok: true, nick: s.nick };
    } catch (erro) {
      log(`Adicionar conta: ${erro.message}`);
      return { ok: false, motivo: erro.message };
    }
  });
  ipcMain.handle('conta:principal', (_e, nick) => {
    if (modoDemo) { prefs.contaPrincipal = nick; return true; }
    if (!hub.sessoes.has(nick)) return false;
    prefs.contaPrincipal = nick;
    salvarPrefs();
    log(`Conta principal: ${nick} (destaque e bônus das lives)`);
    atualizarJanela().catch(() => {});
    return true;
  });
  // Remover do hub (conta excluída no jogo, sem personagem ou que você não quer mais aqui).
  // Não mexe na conta no jogo: só tira do hub o cadastro, a conexão e os dados da tela do jogo desta conta.
  ipcMain.handle('conta:remover', async (_e, nick) => {
    if (modoDemo) return (await import('./demo.js')).removerDemo(nick, prefs.contaPrincipal ?? 'Treinador');
    if (!hub.sessoes.has(nick)) return { ok: false, motivo: 'Essa conta não está no hub.' };
    if (hub.sessoes.size <= 1) return { ok: false, motivo: 'É a única conta do hub. Adicione outra antes de remover esta.' };
    if (nick === contaPrincipal()) return { ok: false, motivo: 'Esta é a conta principal. Torne outra conta a principal antes de remover esta.' };
    await visor?.fechar(nick).catch(() => null);
    hub.remover(nick);
    const restantes = removerConta(ARQUIVO_CONTAS, nick);
    await session.fromPartition(particaoDoJogo(nick)).clearStorageData().catch(() => {});
    janelasDoVoto.fechar(nick);
    // Logins da Twitch e da Kick feitos para esta conta: saem junto com ela.
    lives?.esquecerConta(nick);
    for (const p of [particaoDoVoto(nick), particaoDasLives('twitch', nick), particaoDasLives('kick', nick)]) await session.fromPartition(p).clearStorageData().catch(() => {});
    if (Array.isArray(reab.config.contas)) { reab.config.contas = reab.config.contas.filter((n) => n !== nick); salvarReab(); }
    reabPendentes.delete(nick);
    compraAuto.salvarConfig({ ...compraAuto.config, regras: compraAuto.config.regras.filter((r) => r.nick !== nick) });
    salvarCompraAuto();
    log(`Conta ${nick} removida do hub (${restantes} de 4). A conta no jogo não foi alterada.`);
    atualizarJanela().catch(() => {});
    return { ok: true, restantes };
  });
  ipcMain.handle('conta:pausar', (_e, nick) => hub.acaoConta(nick, 'pausar'));
  ipcMain.handle('conta:retomar', (_e, nick) => hub.acaoConta(nick, 'retomar'));
  ipcMain.handle('parar-tudo', () => { hub.pararTudo('botão Parar tudo'); return true; });
  ipcMain.handle('liberar', () => { hub.liberar(); return true; });

  const retomarSePausada = (nick) => setTimeout(() => { const s = hub.sessoes.get(nick); if (s?.status === 'pausada') s.retomar(); }, 1500);
  // A tela do jogo fechou: guarda o token novo da conta dela e retoma a conexão leve (dá tempo de o jogo soltar a outra).
  const devolverDaTela = (r) => {
    const s = r ? hub.sessoes.get(r.nick) : null;
    if (!s) return;
    if (r.token && r.token !== s.token) { s.token = r.token; atualizarToken(ARQUIVO_CONTAS, r.nick, r.token); }
    retomarSePausada(r.nick);
  };
  // Abre a tela do jogo de uma conta: a conexão leve dela pausa antes (o jogo aceita uma conexão por conta).
  const contaParaJogo = (nick) => {
    if (modoDemo) return process.env.HUB_DEMO_JOGO ? { nick, token: 'demo', dispositivo: 'demo', status: 'online', pausar() {}, retomar() {} } : null;
    return hub.sessoes.get(nick) ?? null;
  };
  const abrirTelaDoJogo = async (nick, opcoes) => {
    const s = contaParaJogo(nick);
    if (!s) return false;
    if (visor.aberto(nick)) return true;
    if (modoDemo) (await import('./demo.js')).jogoDemo(session.fromPartition(particaoDoJogo(nick)), nick);
    s.pausar('tela do jogo aberta no hub');
    try {
      await visor.abrir({ nick, token: s.token, dispositivo: s.dispositivo }, opcoes);
    } catch (erro) {
      if (!visor.aberto(nick)) return false; // fechada por você enquanto carregava: quem fechou já devolveu a conta
      // A tela não abriu (sem rede, endereço errado): a conta não pode ficar pausada por isso.
      log(`${nick}: a tela do jogo não abriu (${erro.message}); voltei para a conexão leve`);
      await visor.fechar(nick).catch(() => null);
      if (!modoDemo) retomarSePausada(nick);
      return false;
    }
    log(`${nick}: tela do jogo aberta (conexão leve pausada)`);
    return true;
  };
  const fecharTelaDoJogo = async (r) => {
    if (!r) return false;
    if (!modoDemo) devolverDaTela(r);
    log(`${r.nick}: tela do jogo fechada, conexão leve retomada`);
    return true;
  };
  ipcMain.handle('visor:abrir', async (_e, nick) => {
    rodadaDosQuadros++;
    // Uma por vez aqui: a de outra conta fecha, guarda o token dela e volta para a conexão leve.
    for (const r of await visor.fecharTodas(nick)) await fecharTelaDoJogo(r);
    return abrirTelaDoJogo(nick);
  });
  // Sem nick: fecha todas.
  ipcMain.handle('visor:fechar', async (_e, nick) => {
    if (typeof nick === 'string') return fecharTelaDoJogo(await visor.fechar(nick));
    rodadaDosQuadros++;
    const l = await visor.fecharTodas();
    for (const r of l) await fecharTelaDoJogo(r);
    return l.length > 0;
  });
  // As contas lado a lado (Visão geral > Jogos): abre o jogo de cada uma, com 1 s entre elas. Conta aberta em outro
  // lugar, sem personagem, excluída ou com a sessão vencida fica de fora (abrir derrubaria a outra ou não entraria).
  let rodadaDosQuadros = 0;
  const FORA_DOS_QUADROS = new Set(['aberta-em-outro-lugar', 'sem-nick', 'excluida', 'sessao-invalida', 'banida', 'bloqueada']);
  ipcMain.handle('quadros:abrir', async (_e, so) => {
    const minha = ++rodadaDosQuadros;
    const nicks = modoDemo ? (await import('./demo.js')).estadoDemo().contas.map((c) => c.nick) : [...hub.sessoes.keys()];
    const lista = typeof so === 'string' ? nicks.filter((n) => n === so) : nicks.filter((n) => !FORA_DOS_QUADROS.has(contaParaJogo(n)?.status));
    const opcoes = { quadro: true, modo: prefs.jogo.modoQuadros };
    const r = await Promise.all(lista.slice(0, 4).map(async (nick, i) => {
      await new Promise((ok) => setTimeout(ok, i * 1000));
      if (minha !== rodadaDosQuadros) return false;
      return abrirTelaDoJogo(nick, opcoes);
    }));
    atualizarJanela().catch(() => {});
    return { ok: true, abertas: r.filter(Boolean).length, fora: nicks.filter((n) => !lista.includes(n)) };
  });
  // Todas na conexão leve (1.2): fecha a tela do jogo (se aberta) e retoma as contas pausadas, uma a cada 2 s.
  // Conta aberta em outro lugar (celular, outro PC) fica como está: retomar derrubaria a outra sessão.
  ipcMain.handle('contas:todasLeves', async () => {
    if (modoDemo) return { ok: true, retomadas: ['Segunda'], puladas: [] };
    const retomadas = [];
    const puladas = [];
    rodadaDosQuadros++;
    const fechadas = await visor.fecharTodas();
    if (fechadas.length) await new Promise((ok) => setTimeout(ok, 1500));
    for (const r of fechadas) {
      const s = hub.sessoes.get(r.nick);
      if (!s) continue;
      if (r.token && r.token !== s.token) { s.token = r.token; atualizarToken(ARQUIVO_CONTAS, r.nick, r.token); }
      s.retomar();
      retomadas.push(s.nick);
    }
    for (const [nick, s] of hub.sessoes) {
      if (retomadas.includes(nick) || s.status === 'online' || s.status === 'conectando') continue;
      if (s.status === 'aberta-em-outro-lugar' || s.captcha) { puladas.push({ nick, motivo: s.captcha ? 'verificação de humano pendente' : 'aberta em outro lugar' }); continue; }
      if (!['pausada', 'parada'].includes(s.status)) continue;
      s.retomar();
      retomadas.push(nick);
      await new Promise((ok) => setTimeout(ok, 2000));
    }
    log(`Todas na conexão leve: ${retomadas.length ? retomadas.join(', ') : 'nenhuma precisava'}${puladas.length ? `; ficaram de fora: ${puladas.map((p) => `${p.nick} (${p.motivo})`).join(', ')}` : ''}`);
    atualizarJanela().catch(() => {});
    return { ok: true, retomadas, puladas };
  });
  ipcMain.on('visor:posicionar', (_e, mapa) => visor?.posicionar(mapa));
  ipcMain.handle('lives:entrar', (_e, plataforma, dono) => {
    if (!['twitch', 'kick'].includes(plataforma)) return false;
    const d = typeof dono === 'string' && dono && dono !== contaPrincipal() && lives.contasExtras[dono]?.ligada ? dono : null;
    lives.entrar(plataforma, d);
    return true;
  });
  // Liga ou desliga as lives numa conta que não é a principal (cada uma com o próprio login da Twitch/Kick).
  ipcMain.handle('lives:conta', (_e, nick, sim) => {
    if (typeof nick !== 'string' || !hub?.sessoes.has(nick) || nick === contaPrincipal()) return { ok: false, motivo: 'conta não está no hub' };
    if (sim) {
      const ligadas = Object.entries(lives.contasExtras).filter(([n, c]) => c.ligada && n !== nick).length;
      if ((ligadas + 2) * 4 > MAX_LIVES_PC) return { ok: false, motivo: `o limite é de ${MAX_LIVES_PC} lives no PC (4 contas)` };
    }
    lives.ligarConta(nick, !!sim);
    log(`Lives de ${nick}: ${sim ? 'ligadas por você' : 'desligadas por você'}`);
    return { ok: true };
  });
  ipcMain.handle('lives:prioridade', (_e, dono, plataforma, lista) => lives?.definirPrioridade(typeof dono === 'string' && dono ? dono : null, plataforma, lista) ?? false);
  ipcMain.handle('lives:mesmoCanal', (_e, sim) => { if (lives) lives.mesmoCanal = !!sim; return !!lives?.permitirMesmoCanal; });
  ipcMain.on('lives:posicionar', (_e, limites) => lives?.posicionar(limites));
  ipcMain.handle('lives:sub', (_e, { plataforma, canal, sim, dono } = {}) => lives?.marcarSub(plataforma, canal, !!sim, typeof dono === 'string' && dono ? dono : null) ?? false);
  ipcMain.handle('atualizacao:instalar', () => atualizacao?.instalarAgora() ?? false);
  ipcMain.handle('atualizacao:baixarPortatil', async () => (atualizacao ? atualizacao.baixarPortatil() : { ok: false }));
  ipcMain.handle('atualizacao:abrirPortatil', () => atualizacao?.abrirPortatil() ?? false);
  ipcMain.handle('atualizacao:pagina', () => { const u = atualizacao?.resumo()?.pagina; if (u && /^https:\/\/github\.com\//.test(u)) shell.openExternal(u); return !!u; });
  ipcMain.handle('lives:ligar', (_e, ligado) => { lives.ligadas = !!ligado; return lives.ligadas; });
  ipcMain.handle('lives:bau', (_e, ligado) => { lives.pegarBau = !!ligado; lives.salvarEscolhas(); return lives.pegarBau; });
  ipcMain.handle('lives:leve', (_e, ligado) => { lives.modoLeve = !!ligado; lives.salvarEscolhas(); return lives.modoLeve; });
  ipcMain.handle('lives:mostrarVideo', (_e, ligado) => { lives.mostrarVideo = !!ligado; return lives.mostrarVideo; });
  ipcMain.handle('lives:verVideo', (_e, lugar, sim) => lives.verVideo(Number(lugar), !!sim));
  ipcMain.handle('lives:resgatar', (_e, lugar) => lives.abrirResgate(Number(lugar)));
  ipcMain.handle('lives:assistir', (_e, lugar) => lives.assistir(Number(lugar)));
  // Apoie o projeto: a chave Pix do autor e o "Pix copia e cola" (o QR da janela é este mesmo texto).
  ipcMain.handle('apoio:dados', () => ({ chave: APOIO.chave, codigo: codigoPix() }));
  ipcMain.handle('apoio:copiar', (_e, qual) => { clipboard.writeText(qual === 'chave' ? APOIO.chave : codigoPix()); return true; });
  // Link de indicação do autor (fixo: o hub nunca abre outro endereço por aqui).
  ipcMain.handle('apoio:indicacao', (_e, acao) => {
    if (acao === 'abrir') { if (!process.env.HUB_TESTE_UI) shell.openExternal(LINK_INDICACAO); } else clipboard.writeText(LINK_INDICACAO);
    return true;
  });
  ipcMain.handle('icones:retrato', async (_e, lt) => (modoDemo ? (await import('./demo.js')).retratoDemo(lt) : imagens.retrato(lt)));
  ipcMain.handle('icones:reserva', async (_e, lt) => {
    if (prefs.icones?.reserva === false) return null;
    if (modoDemo) return (await import('./demo.js')).reservaDemo(lt);
    return imagens?.reserva(lt, caca?.jogo?.especies ?? null) ?? null;
  });
  ipcMain.handle('icones:ler', async () => {
    if (modoDemo) return (await import('./demo.js')).iconesDemo(AQUI);
    try { return await imagens.catalogo(caca.jogo?.especies, itensDoCatalogo()); } catch (e) { log(`Ícones: ${e.message}`); return null; }
  });
  ipcMain.handle('prefs:ler', () => ({ ...prefs, ...extrasDasPrefs(), idiomaDaTela: idiomaDaTela(), tipos: TIPOS_AVISO, discordSalvo: mascararWebhook(lerWebhook()), telegramSalvo: telegramSalvo(), abrirComWindowsReal: process.platform === 'win32' && !modoDemo ? app.getLoginItemSettings({ path: process.execPath, args: [app.getAppPath(), '--na-bandeja'] }).openAtLogin : prefs.bandeja.abrirComWindows }));
  ipcMain.handle('prefs:salvar', (_e, novas) => {
    const n = normalizarPrefs({ ...novas, contaPrincipal: prefs.contaPrincipal, bandeja: { ...novas?.bandeja, avisouBandeja: prefs.bandeja.avisouBandeja } });
    if (n.bandeja.abrirComWindows !== prefs.bandeja.abrirComWindows) {
      const real = abrirComWindows(n.bandeja.abrirComWindows);
      log(`Abrir com o Windows: ${real ? 'ligado (começa minimizado)' : 'desligado'}`);
    }
    const fpsMudou = n.leveza.fps !== prefs.leveza.fps;
    const gemasAntes = prefs.compras?.gemas === true;
    const dropsMudou = JSON.stringify(n.dropsDesligados) !== JSON.stringify(prefs.dropsDesligados ?? {});
    prefs = { ...n, regras: prefs.regras, flutuante: novas?.flutuante ? { ...prefs.flutuante, colunas: n.flutuante.colunas, porArea: n.flutuante.porArea } : prefs.flutuante, lateralAberta: novas?.lateralAberta === undefined ? prefs.lateralAberta : n.lateralAberta, visaoGeral: novas?.visaoGeral === undefined ? prefs.visaoGeral : n.visaoGeral, livesPainel: novas?.livesPainel === undefined ? prefs.livesPainel : n.livesPainel, compras: novas?.compras === undefined ? prefs.compras : n.compras, jogo: { ...prefs.jogo, zoom: novas?.jogo?.zoom === undefined ? prefs.jogo.zoom : n.jogo.zoom } };
    salvarPrefs();
    if (dropsMudou) { avisosDeEventos.mudarDrops(catalogoDrops, prefs.dropsDesligados); log(`Drops raros: ${catalogoDrops.filter((d) => prefs.dropsDesligados[d.id] === false).length} sem aviso`); }
    enviarFlutuante();
    if (hub) hub.guardiao.gemasLiberadas = prefs.compras?.gemas === true;
    if (gemasAntes !== (prefs.compras?.gemas === true)) log(`Compras no Mercado em Gemas: ${prefs.compras?.gemas ? 'liberadas (cada compra ainda pede o seu clique)' : 'desligadas'}`);
    atualizarBandeja();
    if (visor) { visor.modoJogo = prefs.economia.jogo; const antes = visor.zoomPadrao; visor.zoomPadrao = prefs.jogo.zoom / 100; if (antes !== visor.zoomPadrao) { visor.zoom = visor.zoomPadrao; visor.mudarZoom(0); } }
    if (hub && hub.economiaNoServidor !== prefs.economia.servidor) { hub.mudarEconomia(prefs.economia.servidor); log(`Economia na conexão leve: ${prefs.economia.servidor ? 'ligada' : 'desligada'}`); }
    if (fpsMudou) { visor?.aplicarFps(prefs.leveza.fps); log(`Leveza: tela do jogo ${prefs.leveza.fps ? `limitada a ${prefs.leveza.fps} quadros por segundo` : 'sem limite de quadros'}`); }
    return { ...prefs, ...extrasDasPrefs(), tipos: TIPOS_AVISO, idiomaDaTela: idiomaDaTela(), discordSalvo: mascararWebhook(lerWebhook()), telegramSalvo: telegramSalvo() };
  });
  // Regras do jogo (primeira abertura e ao adicionar conta): você confirmou ter lido esta versão.
  ipcMain.handle('regras:aceitar', () => { prefs.regras = { aceitas: REGRAS_VERSAO }; salvarPrefs(); log('Regras do jogo confirmadas por você'); return true; });
  // Barra lateral: com os nomes ou só os ícones (fica guardado).
  ipcMain.handle('lateral:salvar', (_e, aberta) => { prefs.lateralAberta = !!aberta; salvarPrefs(); return prefs.lateralAberta; });
  ipcMain.handle('visao:salvar', (_e, geral) => { prefs.visaoGeral = !!geral; salvarPrefs(); return prefs.visaoGeral; });
  // 1.3: esconder o painel das lives só tira as telinhas da tela; os players continuam tocando escondidos.
  ipcMain.handle('lives:painel', (_e, mostrar) => { prefs.livesPainel = !!mostrar; salvarPrefs(); lives?.ocultar(!prefs.livesPainel, 'painel-escondido'); return prefs.livesPainel; });
  // Discord: salvar, apagar e testar o webhook. O endereço nunca volta para a tela (só "webhook …1234").
  ipcMain.handle('discord:salvar', (_e, url) => {
    const limpo = String(url ?? '').trim();
    if (!webhookValido(limpo)) return { ok: false, erro: 'Endereço inválido: no Discord, copie o "URL do webhook" (Configurações do canal > Integrações > Webhooks).' };
    try { escreverSeguro(ARQUIVO_DISCORD, JSON.stringify({ webhook: cifrar(limpo) })); } catch (e) { return { ok: false, erro: e.message }; }
    log('Discord: webhook salvo no cofre');
    return { ok: true, salvo: mascararWebhook(limpo) };
  });
  ipcMain.handle('discord:apagar', () => {
    try { escreverSeguro(ARQUIVO_DISCORD, '{}'); } catch { /* sem disco */ }
    log('Discord: webhook apagado');
    return { ok: true, salvo: null };
  });
  ipcMain.handle('discord:testar', async () => {
    const url = lerWebhook();
    if (!url) return { ok: false, erro: 'Salve o endereço do webhook primeiro.' };
    const r = await envioDiscord.testar(url);
    log(`Discord: teste ${r.ok ? 'enviado' : `falhou (${r.erro ?? `status ${r.status}`})`}`);
    return { ok: r.ok, erro: r.ok ? null : (r.erro ?? `O Discord respondeu ${r.status}.`) };
  });
  // Telegram: salvar o token, descobrir o chat, testar e apagar. O token nunca volta para a tela (só "bot …1234").
  ipcMain.handle('telegram:salvar', (_e, token) => {
    const limpo = String(token ?? '').trim();
    if (!tokenValido(limpo)) return { ok: false, erro: 'Token inválido: no Telegram, fale com o @BotFather, crie o bot com /newbot e copie o token que ele mandar.' };
    try { gravarTelegram({ token: limpo, chat: null }); } catch (e) { return { ok: false, erro: e.message }; }
    log('Telegram: token do bot salvo no cofre');
    return { ok: true, salvo: telegramSalvo() };
  });
  ipcMain.handle('telegram:descobrir', async () => {
    const t = lerTelegram();
    const r = await envioTelegram.descobrirChat(t.token);
    if (!r.ok) return r;
    try { gravarTelegram({ token: t.token, chat: r.chat.id }); } catch (e) { return { ok: false, erro: e.message }; }
    log('Telegram: chat encontrado e salvo');
    return { ok: true, nome: r.chat.nome, salvo: telegramSalvo() };
  });
  ipcMain.handle('telegram:testar', async () => {
    const t = lerTelegram();
    const r = await envioTelegram.testar(t.token, t.chat);
    log(`Telegram: teste ${r.ok ? 'enviado' : `falhou (${r.erro ?? `status ${r.status}`})`}`);
    return { ok: r.ok, erro: r.ok ? null : (r.erro ?? `O Telegram respondeu ${r.status}.`) };
  });
  ipcMain.handle('telegram:apagar', () => {
    try { gravarTelegram({ token: null }); } catch { /* sem disco */ }
    log('Telegram: token apagado');
    return { ok: true, salvo: null };
  });
  ipcMain.on('icone:resposta', (_e, id, dataUrl) => {
    const f = pedidosIcone.get(id);
    if (!f) return;
    pedidosIcone.delete(id);
    const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl ?? ''));
    f(m && m[1].length < 3e6 ? Buffer.from(m[1], 'base64') : null);
  });
  // Atividade: a lista (e marca como vista).
  // Com `nick` (o número em cima da aba da conta), só os avisos daquela conta contam como vistos.
  ipcMain.handle('atividade:ler', async (_e, nick = null) => {
    const lista = modoDemo && !atividade.lista.length ? (await import('./demo.js')).atividadeDemo() : atividade.lista;
    atividade = typeof nick === 'string' && nick ? verConta(atividade, nick.slice(0, 40)) : { ...atividade, vistoEm: Date.now() };
    salvarAtividade();
    return { lista, vistoEm: atividade.vistoEm };
  });
  ipcMain.handle('atividade:limpar', () => { atividade = { ...atividade, lista: [], vistoEm: Date.now() }; salvarAtividade(); return true; });
  // A aba de uma conta foi aberta: os avisos novos dela contam como vistos (o número em cima da aba some).
  ipcMain.handle('atividade:verConta', (_e, nick) => {
    if (typeof nick !== 'string' || !nick) return false;
    const tinha = (modoDemo ? 1 : naoVistosPorConta(atividade)[nick] ?? 0) > 0;
    atividade = verConta(atividade, nick.slice(0, 40));
    if (tinha && !modoDemo) salvarAtividade();
    return true;
  });
  // Pontos das lives por dia.
  ipcMain.handle('pontos:resumo', (_e, { dias = 30, plataforma = 'todas' } = {}) => {
    const d = [7, 30, 90].includes(Number(dias)) ? Number(dias) : 30;
    const pl = ['todas', 'twitch', 'kick'].includes(plataforma) ? plataforma : 'todas';
    const comMetas = (r) => ({
      ...r,
      porCanal: (r.porCanal ?? []).map((c) => {
        const saldo = modoDemo ? c.saldo ?? null : lives?.historico?.[c.canal]?.at(-1)?.[1] ?? null;
        const porDia = r.diasComPontos ? c.pts / r.diasComPontos : 0;
        return { ...c, saldo, meta: progressoDaMeta({ meta: metasCanais[c.canal], saldo, porDia }) };
      }),
    });
    if (modoDemo) return import('./demo.js').then((m) => comMetas(m.pontosDemo(d, pl)));
    return comMetas(resumoDoPeriodo(lives?.porDia ?? {}, { dias: d, plataforma: pl }));
  });
  ipcMain.handle('pontos:meta', (_e, canal, valor) => {
    metasCanais = definirMeta(metasCanais, canal, valor);
    try { escreverSeguro(ARQUIVO_METAS, JSON.stringify(metasCanais)); } catch { /* sem disco */ }
    return metasCanais[String(canal).toLowerCase()] ?? null;
  });
  ipcMain.handle('vpn:conferir', () => conferirVpn('você pediu', { forcar: true }).then((r) => ({ vpn: r.vpn, motivos: r.motivos })));
  // Objetivos: lista, marcar e editar.
  const nicksDoHub = () => (modoDemo ? ['Treinador', 'Segunda'] : [...(hub?.sessoes.keys() ?? [])]);
  const quadroObjetivos = () => ({ quadro: quadroDeObjetivos(objetivos, nicksDoHub()), viradas: VIRADAS, sugestoes: SUGESTOES, contas: nicksDoHub() });
  ipcMain.handle('objetivos:ler', () => quadroObjetivos());
  ipcMain.handle('objetivos:marcar', (_e, id, nick, sim) => { objetivos = marcarObjetivo(objetivos, String(id), String(nick), !!sim); salvarObjetivos(); return quadroObjetivos(); });
  ipcMain.handle('objetivos:salvar', (_e, itens) => {
    objetivos = normalizarObjetivos({ itens, feitos: objetivos.feitos });
    salvarObjetivos();
    return quadroObjetivos();
  });
  // Voto do IdleHub: situação de cada conta e abrir a página do voto no navegador.
  ipcMain.handle('voto:ler', async (_e, forcar) => {
    if (modoDemo) return (await import('./demo.js')).votoDemo();
    const agora = Date.now();
    if (forcar) {
      for (const s of hub.sessoes.values()) {
        if (s.status !== 'online' || !precisaConsultarVoto(votos[s.nick], agora, true)) continue;
        votoConsultadoEm[s.nick] = agora;
        await consultarVoto(s);
      }
    }
    return [...hub.sessoes.keys()].map((nick) => ({ nick, ...situacaoDoVoto(votos[nick], agora) }));
  });
  // a página do voto abre numa janela do hub ligada à conta (sessão própria da conta, nick no
  // título e copiado). "No navegador" continua disponível como segunda opção.
  ipcMain.handle('voto:abrir', (_e, nick, ondeAbrir) => {
    nick = String(nick ?? '');
    if (!hub?.sessoes?.has(nick) && !modoDemo) return { ok: false, motivo: 'conta desconhecida' };
    const v = modoDemo ? { url: 'https://exemplo.invalid/voto', identificador: nick } : votos[nick];
    if (!v?.url) return { ok: false, motivo: 'o voto desta conta ainda não foi lido' };
    if (ondeAbrir === 'navegador') {
      if (!process.env.HUB_TESTE_UI) shell.openExternal(v.url);
      log(`${nick}: página do voto do IdleHub aberta no navegador`);
      return { ok: true, navegador: true };
    }
    if (process.env.HUB_TESTE_UI) return { ok: true, copiado: true, nova: true };
    return janelasDoVoto.abrir({ nick, url: v.url, identificador: v.identificador }, janela);
  });
  // Passe de Batalha: a trilha de cada conta e o resgate sozinho.
  ipcMain.handle('passe:ler', async () => (modoDemo ? (await import('./demo.js')).passeDemo(prefs.passe?.ligado === true) : { contas: quadroDoPasse(), ligado: prefs.passe?.ligado === true }));
  ipcMain.handle('passe:auto', (_e, ligar) => {
    prefs.passe = { ligado: !!ligar };
    salvarPrefs();
    log(`Passe de Batalha: resgate sozinho ${ligar ? 'ligado' : 'desligado'}`);
    return prefs.passe.ligado;
  });
  // Novidades desta versão: aparece uma vez depois de atualizar (na primeira instalação, não).
  ipcMain.handle('novidades:ler', () => {
    const atual = app.getVersion();
    if (!novidadesDaAbertura) {
      const arquivo = join(PASTA_DADOS, 'versao-vista.json');
      let vista = null;
      try { vista = JSON.parse(readFileSync(arquivo, 'utf8'))?.versao ?? null; } catch { /* primeira vez */ }
      // Sem o arquivo mas com o hub já usado: veio da 1.0.2 (a última versão sem as Novidades).
      if (!vista && hubJaUsado && !modoDemo) vista = '1.0.2';
      if (modoDemo && process.env.HUB_DEMO_VERSAO_VISTA) vista = process.env.HUB_DEMO_VERSAO_VISTA;
      novidadesDaAbertura = novidadesAoAbrir(vista, atual);
      if (novidadesDaAbertura.gravar) { try { escreverSeguro(arquivo, JSON.stringify({ versao: novidadesDaAbertura.gravar })); } catch { /* sem disco */ } }
      const entregue = novidadesDaAbertura.mostrar;
      novidadesDaAbertura = { ...novidadesDaAbertura, mostrar: [] };
      return { versao: atual, mostrar: entregue, todas: NOVIDADES };
    }
    return { versao: atual, mostrar: [], todas: NOVIDADES };
  });
  // Relatar um problema: o relatório de erro (sem segredos) que você salva e anexa no GitHub.
  ipcMain.handle('relatorio:montar', () => textoDoRelatorio());
  ipcMain.handle('relatorio:salvar', async () => {
    const texto = textoDoRelatorio();
    const nome = nomeDoRelatorio();
    let caminho;
    if (process.env.HUB_TESTE_UI) caminho = join(PASTA_DADOS, nome);
    else {
      const r = await dialog.showSaveDialog(janela, { title: 'Salvar o relatório de erro', defaultPath: join(app.getPath('downloads'), nome), filters: [{ name: 'Texto', extensions: ['txt'] }] });
      if (r.canceled || !r.filePath) return { ok: false };
      caminho = r.filePath;
    }
    try { writeFileSync(caminho, texto); } catch (e) { return { ok: false, motivo: e.message }; }
    relatorioSalvo = caminho;
    log('Relatório de erro salvo (sem sessões, senhas, webhook nem nicks)');
    return { ok: true, nome: caminho.split(/[\\/]/).pop() };
  });
  ipcMain.handle('relatorio:pasta', () => { if (relatorioSalvo && existsSync(relatorioSalvo)) shell.showItemInFolder(relatorioSalvo); });
  ipcMain.handle('relatorio:github', () => {
    const repo = repositorioDoGitHub(lerPacote(join(AQUI, '..'))) ?? 'andersonlucasmb/pokehubidle';
    if (!process.env.HUB_TESTE_UI) shell.openExternal(`https://github.com/${repo}/issues/new/choose`);
    return repo;
  });
  // Histórico da conta (7, 30 ou 90 dias) e a linha do tempo das quedas.
  // Finanças: extrato (livro-caixa + ouro da caça do histórico), lucro realizado e as contas lado a lado.
  const diasValidos = (d) => ([7, 30, 90].includes(Number(d)) ? Number(d) : 30);
  const ouroDaCaca = () => Object.fromEntries(Object.entries(historico.dias).map(([dia, contas]) => [dia, Object.fromEntries(Object.entries(contas).map(([n, v]) => [n, v.ouro]))]));
  ipcMain.handle('precos:meus', async (_e, nick) => {
    if (modoDemo) return (await import('./demo.js')).precificarDemo(nick);
    const n = typeof nick === 'string' && hub?.sessoes.has(nick) ? nick : contaPrincipal();
    return n ? precificarConta(n) : { ok: false, erro: 'Nenhuma conta online.' };
  });
  // Simulador de status e poder: só leitura, com as fórmulas públicas do jogo.
  const pokemonBruto = (nick, id) => (typeof nick === 'string' ? hub?.sessoes.get(nick)?.conta?.pokemons ?? [] : []).find((p) => String(p.id) === String(id)) ?? null;
  ipcMain.handle('poder:lista', async (_e, nick) => {
    if (modoDemo) return (await import('./demo.js')).poderListaDemo();
    const n = typeof nick === 'string' && hub?.sessoes.has(nick) ? nick : contaPrincipal();
    try {
      const jogo = await caca.dadosDoJogo();
      const conta = hub?.sessoes.get(n)?.conta;
      const papel = (p) => (p.id === conta.activeId ? 0 : p.slot != null ? 1 : 2);
      const todos = (Array.isArray(conta?.pokemons) ? conta.pokemons : []).filter((p) => jogo.especies.has(Number(p.speciesId)));
      const pokemons = todos.sort((a, b) => papel(a) - papel(b) || Number(b.level) - Number(a.level)).slice(0, 300)
        .map((p) => ({ id: p.id, nome: String(p.nome ?? jogo.especies.get(Number(p.speciesId)).name).slice(0, 40), nivel: Number(p.level) || 1, shiny: !!p.shiny, papel: ['ativo', 'equipe', null][papel(p)] }));
      return { ok: true, nick: n, pokemons, total: todos.length, especies: listaDeEspecies(jogo.especies) };
    } catch (erro) { return { ok: false, erro: `Não deu para carregar o catálogo do jogo: ${erro.message}` }; }
  });
  ipcMain.handle('poder:simular', async (_e, pedido) => {
    const q = pedido && typeof pedido === 'object' ? pedido : {};
    if (modoDemo) return (await import('./demo.js')).poderDemo(q);
    try {
      const jogo = await caca.dadosDoJogo();
      const bruto = q.id != null ? pokemonBruto(q.nick, q.id) : null;
      if (q.id != null && !bruto) return { ok: false, erro: 'Esse pokémon não está mais na conta.' };
      const looktypes = (p, e) => [p?.shiny ? e?.lookShiny : null, e?.looktype].map(Number).filter((x) => x > 1);
      const res = simular({
        bruto, speciesId: Number(q.speciesId) || null, mudancas: q.mudancas && typeof q.mudancas === 'object' ? q.mudancas : {},
        rival: q.rival && typeof q.rival === 'object' ? pokemonBruto(q.rival.nick, q.rival.id) : null,
        especies: jogo.especies, mod: jogo.mod, tabelaTipos: caca.porConta.get(q.nick)?.consts?.tabelaTipos ?? null,
        proximas: (id) => destinosDaCaptura({ speciesId: id }),
      });
      if (res.ok) res.depois.looktypes = looktypes(res.ficha, jogo.especies.get(res.ficha.speciesId));
      return res;
    } catch (erro) {
      log(`Simulador de pokémon: ${erro.message}`);
      return { ok: false, erro: `Não deu para calcular: ${erro.message}` };
    }
  });
  ipcMain.handle('precos:tendencias', async (_e, moeda) => (modoDemo ? (await import('./demo.js')).tendenciasDemo(moeda) : tendenciasDePreco(moeda)));
  ipcMain.handle('precos:simular', (_e, p = {}) => {
    const mod = modoDemo ? null : caca.jogo?.mod;
    const tipo = p?.tipo === 'item' ? 'item' : 'pokemon';
    const moeda = p?.moeda === 'orb' ? 'orb' : 'gold';
    const sim = simularAnuncio({ tipo, moeda, preco: Number(p?.preco) || 0, qtd: Number(p?.qtd) || 1, dias: Number(p?.dias) || 7, regras: modoDemo ? null : regrasDoMercadoAgora(), mod });
    const qtd = Math.max(1, Math.floor(Number(p?.qtd) || 1));
    const unit = Number(p?.receber) > 0 ? precoParaReceber({ liquido: Number(p.receber), tipo, moeda, qtd, mod }) : null;
    return { ...sim, paraReceber: unit != null ? { liquido: Math.floor(Number(p.receber)), preco: unit, total: tipo === 'item' ? unit * qtd : unit } : null };
  });
  ipcMain.handle('financas:extrato', async (_e, nick, dias) => {
    if (modoDemo) return (await import('./demo.js')).extratoDemo(nick, diasValidos(dias));
    const n = typeof nick === 'string' && hub?.sessoes.has(nick) ? nick : null;
    return { ok: true, contas: [...(hub?.sessoes.keys() ?? [])], nick: n, ...livro.extrato({ nick: n, dias: diasValidos(dias), ouroDaCaca: ouroDaCaca(), hoje: diaLocal() }) };
  });
  ipcMain.handle('financas:ligar', async (_e, vendaId, compraId) => {
    if (modoDemo) return { ok: true };
    const ok = livro.ligar(vendaId, compraId);
    if (ok) { livroMudou = true; gravarLivroEGaleria(); }
    return { ok };
  });
  ipcMain.handle('financas:comparar', async (_e, dias) => {
    const d = diasValidos(dias);
    if (modoDemo) return (await import('./demo.js')).comparativoDemo(d);
    const nicks = [...(hub?.sessoes.keys() ?? [])];
    const hoje = diaLocal();
    const ouroCaca = ouroDaCaca();
    return {
      ok: true, dias: d,
      contas: comparativoDasContas(historico, nicks, { dias: d, hoje }).map((c) => {
        const e = livro.extrato({ nick: c.nick, dias: d, ouroDaCaca: ouroCaca, hoje });
        const gasto = e.porCategoria.filter((x) => x.moeda === 'ouro' && x.total < 0).reduce((t, x) => t - x.total, 0);
        const vendas = e.porCategoria.filter((x) => x.moeda === 'ouro' && (x.cat === 'vendaMercado' || x.cat === 'vendaNpc')).reduce((t, x) => t + x.total, 0);
        return { ...c, gastoOuro: gasto, vendasOuro: vendas, resultadoOuro: e.porMoeda.ouro.saldo, gemas: e.porMoeda.gemas.saldo, diamantes: e.porMoeda.diamantes.saldo, principal: c.nick === contaPrincipal() };
      }),
    };
  });
  ipcMain.handle('galeria:ler', async (_e, filtro = {}) => {
    if (modoDemo) return (await import('./demo.js')).galeriaDemo(filtro);
    const f = filtro ?? {};
    return { ok: true, contas: [...(hub?.sessoes.keys() ?? [])], ...galeria.lista({ nick: typeof f.nick === 'string' && f.nick ? f.nick : null, tipo: ['shiny', 'ovo', 'drop'].includes(f.tipo) ? f.tipo : null, dias: [7, 30, 90, 365].includes(Number(f.dias)) ? Number(f.dias) : null, busca: typeof f.busca === 'string' ? f.busca.slice(0, 40) : '' }) };
  });
  ipcMain.handle('historico:ler', async (_e, nick, dias = 30) => {
    const d = [7, 30, 90].includes(Number(dias)) ? Number(dias) : 30;
    if (modoDemo) return (await import('./demo.js')).historicoDemo(d);
    if (typeof nick !== 'string' || !hub?.sessoes.has(nick)) return { ok: false, erro: 'conta desconhecida' };
    const r = resumoDoHistorico(historico, nick, { dias: d, hoje: diaLocal() });
    const nomeDaHunt = (slug) => { try { return caca.xpBaseDaHunt(nick, slug)?.nome ?? null; } catch { return null; } };
    return { ok: true, periodo: d, ...r, hunts: r.hunts.slice(0, 15).map((h) => ({ ...h, nome: nomeDaHunt(h.slug) })), quedas: quedasDaConta(historico, nick) };
  });
  // Monitor.
  ipcMain.handle('monitor:ler', () => ({ amostras: monitorAmostras, partes: PARTES }));
  // Relatório flutuante.
  ipcMain.handle('flutuante:alternar', (_e, abrir) => alternarFlutuante(abrir === undefined ? undefined : !!abrir));
  ipcMain.on('flutuante:abrir', (_e, alvo) => mostrarJanela(typeof alvo === 'string' ? alvo.slice(0, 40) : null));
  ipcMain.on('flutuante:fechar', () => alternarFlutuante(false));
  ipcMain.on('flutuante:modo', (_e, modo) => {
    prefs.flutuante = { ...prefs.flutuante, modo: modo === 'faixa' ? 'faixa' : 'janela' };
    salvarPrefs();
    if (flutuante && !flutuante.isDestroyed()) {
      const t = TAMANHO_FLUTUANTE[prefs.flutuante.modo];
      flutuante.setResizable(true);
      flutuante.setSize(t.width, t.height);
      flutuante.setResizable(false);
      enviarFlutuante();
    }
  });
  ipcMain.handle('avisos:testar', () => mostrarAviso({ tipo: 'teste', titulo: 'Aviso de teste do hub', texto: 'Se você está vendo isto, os avisos do Windows funcionam.', alvo: 'prefs' }, { forcar: true }));
  ipcMain.handle('conta:planejar', async (_e, nick, alvos) => {
    if (modoDemo) return (await import('./demo.js')).planejarDemo(alvos);
    try { return planejarConta(nick, alvos); } catch (e) { return { ok: false, erro: e.message }; }
  });
  // Botão de desligar: fecha tudo de verdade (conta, lives, chats, bandeja), mesmo com a bandeja ligada.
  ipcMain.on('hub:desligar', () => {
    log('Desligado pelo botão da janela');
    if (process.env.HUB_TESTE_UI) return; // o teste só confere a confirmação
    saindo = true;
    app.quit();
  });
  ipcMain.on('janela:visao', (_e, v) => { visao.registro = !!v?.registro; atualizarJanela().catch(() => {}); });
  // Um menu ou uma janela do hub abriu: as telinhas e o jogo ficam acima da página, então saem da frente. No lugar deles
  // fica uma foto, trocada a cada 2 s no caso do jogo, para dar para ver a caça ao fundo.
  let fotosPostas = null;
  const comPrazo = (promessa, ms, senao) => Promise.race([promessa, new Promise((ok) => setTimeout(() => ok(senao), ms))]);
  ipcMain.on('janela:fotosPostas', () => fotosPostas?.());
  ipcMain.on('janela:sobreposicao', async (_e, aberta) => {
    if (!!aberta === coberta) return;
    coberta = !!aberta;
    const minha = ++rodadaDaFoto;
    if (!coberta) {
      lives?.ocultar(false);
      visor?.ocultar(false);
      janela.webContents.send('fotos', null);
      return;
    }
    const [jogos, videos] = await Promise.all([comPrazo(visor?.fotos() ?? [], 400, []), comPrazo(lives?.fotos() ?? [], 400, [])]).catch(() => [[], []]);
    if (minha !== rodadaDaFoto) return;
    if (jogos.length || videos.length) {
      const pronto = new Promise((ok) => { fotosPostas = ok; });
      janela.webContents.send('fotos', { jogos, videos });
      await comPrazo(pronto, 250);
      if (minha !== rodadaDaFoto) return;
    }
    lives?.ocultar(true);
    visor?.ocultar(true);
    while (visor?.aberto()) {
      await new Promise((ok) => setTimeout(ok, 2000));
      if (minha !== rodadaDaFoto || janela.isDestroyed()) return;
      if (!janelaVisivel()) continue;
      const novas = await comPrazo(visor.fotos(), 1500, []).catch(() => []);
      if (minha !== rodadaDaFoto || janela.isDestroyed()) return;
      if (novas.length) janela.webContents.send('fotos', { jogos: novas });
    }
  });
  // Tela do jogo expandida: as lives somem para o jogo ocupar o espaço delas.
  ipcMain.on('janela:expandir', (_e, sim) => lives?.ocultar(!!sim, 'jogo-expandido'));
  ipcMain.handle('visor:zoom', (_e, passo, quadros) => {
    const z = visor?.mudarZoom(Number(passo) || 0, quadros === true) ?? 1;
    if (quadros === true && visor) { prefs.jogo = { ...prefs.jogo, zoomQuadros: Math.round(visor.zoomQuadros * 100) }; salvarPrefs(); }
    return z;
  });
  ipcMain.handle('visor:zoomAgora', (_e, quadros) => (quadros === true ? visor?.zoomDosQuadros() : visor?.zoom ?? visor?.zoomPadrao) ?? 1);
  // "Usar sempre": o zoom de agora vira o padrão, com que todo jogo abre.
  ipcMain.handle('visor:zoomPadrao', () => {
    if (!visor) return prefs.jogo.zoom;
    prefs.jogo = { ...prefs.jogo, zoom: Math.round((visor.zoom ?? visor.zoomPadrao) * 100) };
    visor.zoomPadrao = prefs.jogo.zoom / 100;
    salvarPrefs();
    log(`Tela do jogo: abre sempre em ${prefs.jogo.zoom}%`);
    return prefs.jogo.zoom;
  });
  ipcMain.handle('quadros:modo', (_e, modo) => {
    prefs.jogo = normalizarPrefs({ ...prefs, jogo: { ...prefs.jogo, modoQuadros: modo } }).jogo;
    salvarPrefs();
    return prefs.jogo.modoQuadros;
  });
  // Trocar de hunt: só com o seu clique, pela mesma mensagem da tela oficial, passando pelo Guardião.
  // Automações do próprio jogo (bola, poção e revive automáticos) e o VIP da conta.
  const catalogoDeAutomacoes = (nick) => {
    const cat = caca.catalogos(nick);
    return { catalogoBolas: cat.catalogoBolas ?? [], itens: [...(cat.itens?.itensDoJogo ?? []), ...(Array.isArray(cat.itens?.itensNossos) ? cat.itens.itensNossos : [])] };
  };
  ipcMain.handle('auto:ler', async (_e, nick) => {
    if (modoDemo) return (await import('./demo.js')).automacoesDemo();
    const s = hub.sessoes.get(nick);
    if (!s?.conta) return { ok: false, motivo: 'a conta ainda não mandou o estado' };
    return { ok: true, online: s.status === 'online', ...estadoAutomacoes(s.conta, catalogoDeAutomacoes(nick)) };
  });
  ipcMain.handle('auto:mudar', async (_e, nick, pedido) => {
    if (modoDemo) return (await import('./demo.js')).mudarAutomacoesDemo(pedido);
    const s = hub.sessoes.get(nick);
    if (!s?.conta) return { ok: false, motivo: 'conta desconhecida' };
    const atual = estadoAutomacoes(s.conta, catalogoDeAutomacoes(nick));
    const validos = { bolas: new Set(atual.bolas.map((b) => b.id)), revives: new Set(atual.revive.itens.map((i) => i.id)), pocoes: new Set(atual.pocao.itens.map((i) => i.id)) };
    const c = conferirMudanca(pedido, { vip: atual.vip.ativo, validos });
    if (!c.ok) return c;
    const enviadoEm = Date.now();
    const d = hub.comando(nick, pacoteAutoSet(s.conta.automation, c.patch));
    if (!d.ok) return { ok: false, motivo: d.motivo === 'conta não está online' ? 'a conexão leve está pausada (tela do jogo aberta?): mude pela tela do jogo' : d.motivo };
    // Confere no estado que o jogo aplicou.
    for (let i = 0; i < 12; i++) {
      await new Promise((ok) => setTimeout(ok, 400));
      const a = s.conta?.automation ?? {};
      if (Object.entries(c.patch).every(([k, v]) => JSON.stringify(a[k]) === JSON.stringify(v))) {
        log(`${nick}: automações do jogo mudadas pelo hub (${Object.keys(c.patch).join(', ')})`);
        return { ok: true, ...estadoAutomacoes(s.conta, catalogoDeAutomacoes(nick)) };
      }
      if (s.ultimoAviso && s.ultimoAviso.em >= enviadoEm) return { ok: false, motivo: `o jogo recusou: ${s.ultimoAviso.texto || 'sem motivo informado'}` };
    }
    return { ok: true, pendente: true, ...estadoAutomacoes(s.conta, catalogoDeAutomacoes(nick)) };
  });
  // Aplicar em todas as contas (1.2): copia as automações desta conta para as outras online, pelo mesmo
  // auto.set da tela do jogo, uma conta por vez. Só com o seu clique; sem VIP, a bola automática vai desligada.
  ipcMain.handle('auto:aplicarEmTodas', async (_e, nick) => {
    if (modoDemo) return { ok: true, resultado: [{ nick: 'Segunda', ok: true }] };
    const origem = hub.sessoes.get(nick)?.conta?.automation;
    if (!origem) return { ok: false, motivo: 'a conta ainda não mandou o estado' };
    const resultado = [];
    for (const [outro, s] of hub.sessoes) {
      if (outro === nick) continue;
      if (s.status !== 'online' || !s.conta) { resultado.push({ nick: outro, ok: false, motivo: 'fora da conexão leve' }); continue; }
      const atual = estadoAutomacoes(s.conta, catalogoDeAutomacoes(outro));
      const validos = { bolas: new Set(atual.bolas.map((b) => b.id)), revives: new Set(atual.revive.itens.map((i) => i.id)), pocoes: new Set(atual.pocao.itens.map((i) => i.id)) };
      const c = conferirMudanca(pedidoParaCopiar(origem, { vipDestino: atual.vip.ativo, validos }), { vip: atual.vip.ativo, validos });
      if (!c.ok) { resultado.push({ nick: outro, ok: false, motivo: c.motivo }); continue; }
      const d = hub.comando(outro, pacoteAutoSet(s.conta.automation, c.patch));
      resultado.push({ nick: outro, ok: d.ok, motivo: d.motivo, semBola: !atual.vip.ativo });
      await new Promise((ok) => setTimeout(ok, 600));
    }
    log(`Automações de ${nick} copiadas para: ${resultado.filter((r) => r.ok).map((r) => r.nick).join(', ') || 'nenhuma conta'}`);
    return { ok: true, resultado };
  });
  ipcMain.handle('caca:ir', async (_e, nick, slug) => {
    if (modoDemo) return { ok: true, demo: true };
    const s = hub.sessoes.get(nick);
    const conta = s?.conta;
    if (!s || !conta) return { ok: false, motivo: 'conta desconhecida' };
    const hunt = caca.porConta.get(nick)?.hunts.find((h) => h.slug === slug);
    if (!hunt) return { ok: false, motivo: 'hunt que o jogo não listou' };
    if ((hunt.nivel ?? 1) > (Number(conta.level) || 0)) return { ok: false, motivo: `precisa do treinador no nível ${hunt.nivel}` };
    if (conta.huntSlug === slug) return { ok: true, motivo: 'já está nessa hunt' };
    if (conta.boss?.arena || conta.mistico || conta.safari?.dentro || conta.casa?.dentro) return { ok: false, motivo: 'a conta está numa arena, no Místico, no Safari ou em casa: saia pelo jogo antes' };
    const enviadoEm = Date.now();
    const d = hub.comando(nick, { t: 'hunt.select', slug });
    if (!d.ok) return { ok: false, motivo: d.motivo === 'conta não está online' ? 'a conexão leve está pausada (tela do jogo aberta?): troque pela tela do jogo' : d.motivo };
    // Confere no estado que o jogo trocou mesmo (ele recusa durante a trava de combate).
    for (let i = 0; i < 20; i++) {
      await new Promise((ok) => setTimeout(ok, 500));
      if (s.conta?.huntSlug === slug) { log(`${nick}: foi para a hunt ${hunt.nome} pelo hub`); return { ok: true }; }
      if (s.ultimoAviso && s.ultimoAviso.em >= enviadoEm) return { ok: false, motivo: `o jogo recusou: ${s.ultimoAviso.texto || 'sem motivo informado'}` };
    }
    return { ok: false, motivo: 'o jogo não trocou (pode estar no meio de uma luta); tente de novo em alguns segundos' };
  });
  ipcMain.handle('mercado:ler', async () => {
    if (modoDemo) return (await import('./demo.js')).mercadoDemo();
    return estadoMercado();
  });
  ipcMain.handle('mercado:salvar', async (_e, config) => {
    if (modoDemo) {
      const d = (await import('./demo.js')).mercadoDemo();
      const c = normalizarMercado(config);
      d.config = c;
      d.observados = c.observados.map((o) => ({ ...o, linha: d.observados.find((x) => x.itemId === o.itemId)?.linha ?? null, revenda: d.observados.find((x) => x.itemId === o.itemId)?.revenda ?? null, abaixo: false }));
      return (await import('./demo.js')).mercadoDemo(); // refaz a lista na ordem nova
    }
    const antes = mercado.config.ativo;
    mercado.config = normalizarMercado(config);
    const ficam = new Set(mercado.config.observados.map((o) => String(o.itemId)));
    for (const id of Object.keys(mercado.precos.historico ?? {})) if (!ficam.has(id)) delete mercado.precos.historico[id];
    salvarMercado();
    if (antes !== mercado.config.ativo) log(`Monitor do mercado ${mercado.config.ativo ? `ligado (a cada ${mercado.config.aCadaMin} min)` : 'desligado'}`);
    return estadoMercado();
  });
  // "Ler agora" na aba Pokémon: outra leitura da vitrine, já, com o filtro escolhido.
  ipcMain.handle('mercado:lerVitrine', async (_e, filtro) => {
    if (modoDemo) { const d = (await import('./demo.js')).mercadoDemo(); d.potencial.filtro = normalizarFiltro(filtro); return { ok: true, filtro: d.potencial.filtro }; }
    if (!mercado.config.ativo) return { ok: false, motivo: 'ligue o monitor primeiro' };
    if (!caca.jogo?.especies) return { ok: false, motivo: 'o catálogo do jogo ainda está carregando' };
    if (!contasDoMercado().length) return { ok: false, motivo: 'nenhuma conta online' };
    const agora = Date.now();
    const nick = nickDoMercado(agora);
    const espera = INTERVALO_PK_MS - (agora - avaliador.ultimoEnvio);
    const msg = potencial.reiniciar(filtro, agora);
    log(`Mercado: lendo a vitrine de pokémon (${textoDoFiltro(potencial.filtro)})`);
    if (nick && espera <= 0 && !avaliador.emAndamento) varrerVitrine(nick, agora, msg);
    else potencial.esperando = null; // sai na próxima vez livre, em até 10 s
    try { escreverSeguro(ARQUIVO_POTENCIAL, JSON.stringify(potencial.paraSalvar())); } catch { /* sem disco */ }
    return { ok: true, filtro: potencial.filtro };
  });
  ipcMain.handle('mercado:atualizar', async () => {
    if (modoDemo) return { ok: true };
    if (Date.now() - mercado.pedidoEm < 30_000) return { ok: false, motivo: 'acabou de ler; espere uns segundos' };
    return pedirMercado();
  });
  ipcMain.handle('compraAuto:ler', async () => (modoDemo ? (await import('./demo.js')).compraAutoDemo() : estadoDaCompraAuto()));
  ipcMain.handle('compraAuto:salvar', async (_e, config) => (modoDemo ? (await import('./demo.js')).compraAutoDemo(config ?? {}) : salvarRegrasDaCompraAuto(config ?? {})));
  ipcMain.handle('compraAuto:recontar', async (_e, id) => {
    if (modoDemo) return (await import('./demo.js')).compraAutoDemo();
    compraAuto.zerarContador(String(id));
    salvarCompraAuto();
    return estadoDaCompraAuto();
  });
  // Compras pelo hub (Mercado da Comunidade e loja de ouro): cada uma sai só daqui, do seu clique.
  ipcMain.handle('compras:contexto', async () => (modoDemo ? (await import('./demo.js')).comprasDemo() : contextoDeCompras()));
  ipcMain.handle('compras:anuncio', async (_e, nick, id) => (modoDemo ? (await import('./demo.js')).compraDemo('anuncio') : comprarAnuncio(String(nick), id)));
  ipcMain.handle('compras:cotar', async (_e, nick, pedido) => (modoDemo ? (await import('./demo.js')).cotacaoDemo(pedido) : pedirCotacao(String(nick), pedido ?? {})));
  ipcMain.handle('compras:lote', async (_e, nick, seq) => (modoDemo ? (await import('./demo.js')).compraDemo('lote') : comprarLote(String(nick), seq)));
  ipcMain.handle('loja:comprar', async (_e, nick, pedido) => {
    if (modoDemo) return { ok: true };
    const r = comprarNaLoja(String(nick), pedido ?? {});
    return r.ok ? { ok: true, ...estadoReab(String(nick)) } : r;
  });
  // Diamantes do Discord: o resgate do código numa conta e o que o jogo disse sobre a tag IDLE.
  ipcMain.handle('resgate:ler', async (_e, nick) => (modoDemo ? (await import('./demo.js')).resgatesDemo(nick) : estadoDosResgates(String(nick))));
  // Detalhes de Treinadores online (pessoas únicas e o recorde): a mesma consulta da janela do jogo, só leitura,
  // por uma conta online, no máximo uma vez por minuto. A resposta chega pelo evento onlineUnicos.
  ipcMain.handle('online:detalhes', () => {
    if (modoDemo) return { ok: true, dados: { em: Date.now(), total: 1834, unicos: 911, porContas: [402, 233, 141, 135], paises: 9, recorde: { treinadores: { n: 2210, em: Date.now() - 86_400_000 }, unicos: { n: 1104, em: Date.now() - 86_400_000 } } } };
    if (onlineUnicos && Date.now() - onlineUnicos.em < 60_000) return { ok: true, dados: onlineUnicos };
    const s = [...(hub?.sessoes.values() ?? [])].find((x) => x.status === 'online' && !x.captcha);
    if (!s) return { ok: false, motivo: 'nenhuma conta online pela conexão leve' };
    const d = hub.comando(s.nick, { t: 'online.unicos' });
    return d.ok ? { ok: true, pedido: true, dados: onlineUnicos } : { ok: false, motivo: d.motivo };
  });
  ipcMain.handle('resgate:enviar', async (_e, nick, codigo, opcoes) => (modoDemo ? { ...(await import('./demo.js')).resgatesDemo(nick, true) } : resgatarCodigo(String(nick), codigo, { confirmado: opcoes?.confirmado === true })));
  ipcMain.handle('resgate:abrirDiscord', () => { if (!process.env.HUB_TESTE_UI) shell.openExternal(LINK_DISCORD); return true; });
  ipcMain.handle('reabastecer:ler', async (_e, nick) => {
    if (modoDemo) return (await import('./demo.js')).reabDemo();
    return estadoReab(nick);
  });
  ipcMain.handle('reabastecer:salvar', async (_e, nick, config) => {
    if (modoDemo) return (await import('./demo.js')).reabDemo(config);
    // O botão Ligado vale só para esta conta; regras e limites valem para todas.
    const antes = reabLigadoPara(nick);
    // Sem uma lista de regras, valem as salvas: nunca as de fábrica no lugar das suas.
    const nova = normalizarConfig({ ...config, regras: Array.isArray(config?.regras) ? config.regras : reab.config.regras });
    // Só itens que a loja de ouro vende; o nome vem do catálogo do jogo, não da tela.
    nova.regras = validarRegras(nova.regras, opcoesDeCompra(hub.sessoes.get(nick)?.conta ?? {}, caca.catalogos(nick)), reab.config.regras);
    const contas = new Set([...hub.sessoes.keys()].filter(reabLigadoPara));
    if (nova.ativo) contas.add(nick); else contas.delete(nick);
    reab.config = { ...nova, contas: [...contas], ativo: contas.size > 0 };
    reabFalhas.clear(); // regras revistas: as contagens de falha e as paradas por conta recomeçam
    reab.bloqueios = {};
    salvarReab();
    if (antes !== nova.ativo) log(`Reabastecer sozinho ${nova.ativo ? 'ligado' : 'desligado'} para ${nick}`);
    else log('Reabastecer: regras salvas');
    return estadoReab(nick);
  });
  ipcMain.handle('conta:detalhes', async (_e, nick) => {
    if (modoDemo) return { ...(await import('./demo.js')).detalhesDemo(), principal: nick === (prefs.contaPrincipal ?? 'Treinador') };
    try {
      const d = detalhesDaConta(nick);
      const s = hub.sessoes.get(nick);
      // Chance de captura e de Shiny agora (com boosts), na hunt em que a conta está.
      d.chances = s ? await caca.chancesAgora({ nick, conta: s.conta, metricas: s.metricas }).catch((e) => ({ erro: e.message })) : null;
      return d;
    } catch (e) { return { ok: false, erro: e.message }; }
  });
  // Links do menu: só seções do pokeidleguide.io, abertas no navegador de sempre.
  const SECOES_DO_GUIA = new Set(['pokedex', 'xp', 'mercado', 'vale-a-pena', 'precificar', 'wishlist', 'tier', 'guias', 'hunt']);
  ipcMain.handle('guia:abrir', (_e, secao) => {
    if (!SECOES_DO_GUIA.has(secao)) return false;
    if (process.env.HUB_TESTE_UI) return true; // no teste não abre navegador
    shell.openExternal(`https://pokeidleguide.io/#${secao}`);
    return true;
  });
  const contaBruta = (nick) => hub.sessoes.get(nick)?.conta ?? null;
  ipcMain.handle('caca:opcoes', async (_e, nick) => {
    if (modoDemo) return { ok: true, pokemons: (await import('./demo.js')).cacaDemo().pokemons };
    try { return { ok: true, pokemons: await caca.opcoes(nick, contaBruta(nick)) }; } catch (e) { return { ok: false, erro: e.message }; }
  });
  ipcMain.handle('caca:ranking', async (e, nick) => {
    if (modoDemo) return (await import('./demo.js')).rankingDemo();
    try {
      const r = await caca.ranking({
        nick, conta: contaBruta(nick),
        medidor: (slug, pk) => hub.sessoes.get(nick)?.ritmoMedido(slug, pk) ?? null,
        metricas: hub.sessoes.get(nick)?.metricas ?? null,
        aoPokemon: (feitos, total) => e.sender.send('ranking:progresso', { feitos, total }),
        aoPasso: async () => { await new Promise((ok) => setImmediate(ok)); },
      });
      return { ok: !r.erro, ...r };
    } catch (erro) {
      log(`Ranking da conta: ${erro.message}`);
      return { ok: false, erro: `Não deu para calcular: ${erro.message}` };
    }
  });
  ipcMain.handle('caca:consultar', async (e, nick, pedido = {}) => {
    if (modoDemo) return (await import('./demo.js')).cacaDemo(pedido.ordem).resultado;
    try {
      const r = await caca.consultar({
        nick, conta: contaBruta(nick), pokemonId: pedido.pokemonId ?? null, ordem: ['ouro', 'shiny', 'outland'].includes(pedido.ordem) ? pedido.ordem : 'xp',
        medidor: (slug, pk) => hub.sessoes.get(nick)?.ritmoMedido(slug, pk) ?? null,
        metricas: hub.sessoes.get(nick)?.metricas ?? null,
        aoPasso: async (feitas, total) => { e.sender.send('caca:progresso', feitas / total); await new Promise((ok) => setImmediate(ok)); },
      });
      const sessao = hub.sessoes.get(nick)?.resumo();
      return { ok: !r.erro, ...r, medidoAgora: sessao?.ritmo ?? null };
    } catch (erro) {
      log(`Onde caçar: ${erro.message}`);
      return { ok: false, erro: `Não deu para calcular: ${erro.message}` };
    }
  });
  ipcMain.handle('lives:escolher', (_e, lugar, escolha) => lives.escolher(Number(lugar), escolha ?? {}));
}

app.whenReady().then(() => {
  // Câmera, microfone, notificação etc.: negados em toda partição (session-created, lá em cima).
  if (process.platform !== 'win32') usarChaveiroDoSistema(safeStorage); // Windows usa a proteção de dados do próprio Windows
  imagens = new ImagensDoJogo({ pasta: join(PASTA_DADOS, 'jogo-cache'), log, reservaLigada: () => prefs.icones?.reserva !== false });
  imagens.registrarProtocolo(session.defaultSession);
  criarJanela();
  iniciarNucleo();
  atualizacao = new Atualizacao({ raiz: join(AQUI, '..'), log });
  if (!modoDemo && !process.env.HUB_TESTE_UI && !process.env.HUB_TESTE_RESP) atualizacao.iniciar().catch((e) => log(`Atualização: ${e.message}`));
  visor = new VisorDoJogo(janela);
  visor.fps = prefs.leveza.fps;
  visor.modoJogo = prefs.economia.jogo;
  visor.zoomPadrao = prefs.jogo.zoom / 100;
  visor.zoomQuadros = prefs.jogo.zoomQuadros / 100;
  // Pontos das lives só na principal: a tela do jogo das outras contas não abre o vínculo da Twitch/Kick.
  visor.podeVincularLives = (nick) => nick === contaPrincipal();
  const vinculoAvisado = new Map();
  visor.aoBloquearVinculo = (nick, plataforma) => {
    if (Date.now() - (vinculoAvisado.get(nick) ?? 0) < 10_000) return;
    vinculoAvisado.set(nick, Date.now());
    log(`${nick}: bloqueei o vínculo da ${plataforma} (o bônus das lives fica só na principal, ${contaPrincipal()})`);
    mostrarAviso({ tipo: 'conta', titulo: `Vínculo da ${plataforma} bloqueado em ${nick}`, texto: `Os pontos das lives ficam só na conta principal (${contaPrincipal()}). Para vincular nesta conta, torne-a principal antes.`, alvo: 'conta:conta' }, { forcar: true });
  };
  visor.aoCair = async (nick, motivo) => {
    log(`${nick}: a tela do jogo caiu (${motivo}); fechei e voltei para a conexão leve`);
    await visor.fechar(nick).catch(() => null);
    if (!modoDemo) setTimeout(() => hub.sessoes.get(nick)?.retomar(), 1500);
  };
  // Tela bloqueada, suspensão e volta ficam no registro: assim dá para ver se pontos e caçada seguiram.
  // (o Windows manda cada aviso duas vezes: a segunda, em menos de 5 s, não entra)
  const vistoEm = {};
  const anotar = (ev, texto) => powerMonitor.on(ev, () => {
    if (Date.now() - (vistoEm[ev] ?? 0) < 5000) return;
    vistoEm[ev] = Date.now();
    log(texto);
  });
  anotar('lock-screen', 'Windows: tela bloqueada');
  anotar('unlock-screen', 'Windows: tela desbloqueada');
  anotar('suspend', 'Windows: o PC vai suspender (caçada e lives param até ele voltar)');
  anotar('resume', 'Windows: o PC voltou da suspensão');
  // Outros processos do Chromium (vídeo, GPU, rede): o próprio Chromium sobe de novo; fica anotado.
  app.on('child-process-gone', (_e, d) => {
    if (d.reason !== 'clean-exit' && !saindo) log(`Processo ${d.name ?? d.type} caiu (${d.reason}); o Chromium sobe de novo sozinho`);
  });
  // Erro inesperado no núcleo: anota e segue (sem caixa de erro parada na tela de madrugada).
  if (!process.env.HUB_TESTE_UI) {
    process.on('uncaughtException', (e) => log(`Erro inesperado: ${e?.stack?.split('\n').slice(0, 3).join(' | ') ?? e}`));
    process.on('unhandledRejection', (e) => log(`Erro inesperado (promessa): ${String(e?.message ?? e).slice(0, 200)}`));
  }
  lives = new Lives(janela, { pastaDados: PASTA_DADOS, log });
  if (prefs.livesPainel === false) lives.ocultar(true, 'painel-escondido');
  // Demonstração: telinhas ligadas para os prints (o teste da tela desliga e confere o aviso de ligar).
  if (modoDemo && process.env.HUB_DEMO_LIVES !== 'off') lives._ligadas = true;
  if (modoDemo) lives.subs.twitch = ['rodil'];
  registrarAcoes();
  travaSono = powerSaveBlocker.start('prevent-app-suspension');
  setInterval(() => atualizarJanela().catch((e) => log(`Janela: ${e.message}`)), 1000);
  setInterval(() => { try { logicaDasLives(); } catch (e) { log(`Lives: ${e.message}`); } }, 5_000);
  if (process.platform === 'win32') app.setAppUserModelId(process.execPath); // avisos do Windows sem instalador
  if (!process.env.HUB_TESTE_UI && !process.env.HUB_TESTE_RESP && !process.env.HUB_PRINT) {
    try {
      bandeja = new Bandeja({
        pasta: AQUI,
        aoAbrir: () => mostrarJanela(),
        aoSair: () => { saindo = true; app.quit(); },
        aoConfigurar: () => mostrarJanela('prefs'),
        aoAlternarAvisos: (v) => { prefs.avisos.ligado = !!v; salvarPrefs(); log(`Avisos ${v ? 'ligados' : 'desligados'} pela bandeja`); },
      });
      janela.setIcon(bandeja.icone);
    } catch (e) { log(`Bandeja: ${e.message}`); }
  }
  setInterval(() => rodadaAvisos().catch((e) => log(`Avisos: ${e.message}`)), 30_000);
  // Treinadores online: o número público do jogo (GET /saude), a cada minuto, como a tela do jogo.
  const lerOnlineAgora = () => lerOnline({ buscar: (u, o) => net.fetch(u, o) }).then((o) => { if (o) online = o; }).catch(() => {});
  if (!modoDemo) { lerOnlineAgora(); setInterval(lerOnlineAgora, LER_ONLINE_A_CADA_MS); }
  setInterval(() => { try { conferirAbatesParados(); } catch (e) { log(`Abates parados: ${e.message}`); } }, 30_000);
  setInterval(() => rodadaHuntMelhorAgora().catch((e) => log(`Hunt melhor agora: ${e.message}`)), 5 * 60_000);
  // Lembrete de VPN: ao abrir (depois de 15 s) e a cada 5 min.
  setTimeout(() => conferirVpn('hub aberto').catch(() => {}), 15_000);
  setInterval(() => conferirVpn('rodada').catch(() => {}), 5 * 60_000);
  setInterval(() => rodadaLeiturasDoJogo().catch((e) => log(`Leituras do jogo: ${e.message}`)), 60_000);
  // Ao voltar a janela, desenha na hora (sem esperar o próximo segundo).
  for (const ev of ['restore', 'show', 'focus']) janela.on(ev, () => atualizarJanela().catch(() => {}));
  setInterval(contarOnline, 10_000);
  envioDiscord = new EnvioDiscord({ fetch: (url, opcoes) => net.fetch(url, opcoes), log });
  envioTelegram = new EnvioTelegram({ fetch: (url, opcoes) => net.fetch(url, opcoes), log });
  lerMonitor();
  setInterval(() => { try { lerMonitor(); } catch (e) { log(`Monitor: ${e.message}`); } }, 5_000);
  setInterval(() => { try { rodadaLeveza(); } catch (e) { log(`Leveza: ${e.message}`); } }, 60_000);
  setInterval(() => { try { enviarFlutuante(); } catch (e) { log(`Relatório flutuante: ${e.message}`); } }, 2_000);
  if (prefs.flutuante.aberto && !process.env.HUB_TESTE_UI && !process.env.HUB_TESTE_RESP) abrirFlutuante();
  setInterval(() => { try { rodadaReabastecer(); } catch (e) { log(`Reabastecer: ${e.message}`); } }, 30_000);
  setInterval(() => { try { rodadaCompras(); } catch (e) { log(`Compras: ${e.message}`); } }, 10_000);
  setInterval(() => { try { rodadaCompraAuto(); } catch (e) { log(`Compra automática: ${e.message}`); } }, 1_000);
  setInterval(() => { try { rodadaMercado(); } catch (e) { log(`Mercado: ${e.message}`); } }, 30_000);
  setInterval(() => { try { rodadaPrecosPk(); } catch (e) { log(`Tabela de Preços: ${e.message}`); } }, 2_000);
  setInterval(() => { try { rodadaVoltaHunt(); } catch (e) { log(`Volta à hunt: ${e.message}`); } }, 2_000);
  setInterval(() => { try { rodadaChocadeira(); } catch (e) { log(`Chocadeira: ${e.message}`); } }, 5_000);
  setInterval(() => { try { rodadaPasse(); } catch (e) { log(`Passe: ${e.message}`); } }, 10_000);
  setInterval(() => { try { rodadaVendaNpc(); } catch (e) { log(`Venda ao NPC: ${e.message}`); } }, 3_000);
  setInterval(() => { try { escreverSeguro(ARQUIVO_ONLINE, JSON.stringify(tempoOnline)); } catch { /* sem disco */ } }, 60_000);
  setInterval(gravarHistorico, 60_000);
  setInterval(() => gravarLivroEGaleria(), 60_000);
  log('Hub aberto');
  if (modoDemo) iniciarDemo();
  iniciarDiagnostico();
  // Teste de queda: derruba a página pedida e confere que o hub se recupera.
  if (process.env.HUB_TESTE_QUEDA) {
    setTimeout(() => {
      const alvo = process.env.HUB_TESTE_QUEDA;
      log(`Teste: derrubando ${alvo}`);
      if (alvo === 'tela') { janela.webContents.forcefullyCrashRenderer(); setTimeout(() => log(`Teste: telinhas escondidas depois da volta = ${!!lives.oculto}`), 8000); }
      if (alvo === 'player') lives.lugares.find((l) => l.player)?.player.webContents.forcefullyCrashRenderer();
      if (alvo === 'chat') lives.lugares.find((l) => l.leitor)?.leitor.view.webContents.forcefullyCrashRenderer();
    }, Number(process.env.HUB_TESTE_QUEDA_MS ?? 12000));
  }
  // Teste de fumaça: o mesmo caminho do X da janela.
  if (process.env.HUB_FECHAR_MS) setTimeout(() => { janela.close(); setTimeout(() => log(`Teste: janela ${janela.isDestroyed() ? 'destruída' : janela.isVisible() ? 'visível' : 'escondida'} depois do X`), 1000); }, Number(process.env.HUB_FECHAR_MS));
  // Teste de fumaça: clica em algo da própria janela depois de uns segundos (sem desligar a bandeja).
  if (process.env.HUB_CLIQUE) setTimeout(() => janela.webContents.executeJavaScript(process.env.HUB_CLIQUE).catch(() => {}), Number(process.env.HUB_CLIQUE_MS ?? 8000));
  if (process.env.HUB_TESTE_DESEMPENHO) {
    import('./teste-desempenho.js').then((m) => m.rodarTesteDesempenho(janela, { arquivo: process.env.HUB_TESTE_DESEMPENHO, minutos: Number(process.env.HUB_TESTE_MIN ?? 6) }))
      .catch((e) => log(`Teste de desempenho: ${e.stack ?? e.message}`)).finally(() => app.exit(0));
  }
  if (process.env.HUB_TESTE_RESP) {
    janela.setMinimumSize(1100, 700);
    import('./teste-resp.js').then((m) => m.rodarTesteResp(janela, { pasta: process.env.HUB_TESTE_RESP }))
      .catch((e) => log(`Teste de responsividade: ${e.stack ?? e.message}`)).finally(() => app.exit(0));
  }
  if (process.env.HUB_TESTE_UI) {
    const errosPrincipal = [];
    process.on('uncaughtException', (e) => errosPrincipal.push(`exceção: ${e.stack ?? e.message}`));
    process.on('unhandledRejection', (e) => errosPrincipal.push(`promessa: ${e?.stack ?? e}`));
    const linhasAntes = registros.length;
    import('./teste-ui.js')
      .then((m) => m.rodarTesteUI(janela, { arquivo: process.env.HUB_TESTE_UI, lives, visor }))
      .then(() => {
        const relatorio = JSON.parse(readFileSync(process.env.HUB_TESTE_UI, 'utf8'));
        relatorio.errosPrincipal = errosPrincipal;
        relatorio.registro = registros.slice(0, Math.max(0, registros.length - linhasAntes) + 5);
        writeFileSync(process.env.HUB_TESTE_UI, JSON.stringify(relatorio, null, 1));
      })
      .catch((e) => writeFileSync(process.env.HUB_TESTE_UI, JSON.stringify({ quebrou: e.stack ?? e.message, errosPrincipal })))
      .finally(() => app.exit(0));
  }
  if (process.env.HUB_PRINT) {
    if (process.env.HUB_PRINT_CACA) setTimeout(() => janela.webContents.executeJavaScript("document.getElementById('abrir-caca').click()"), 3500);
    if (process.env.HUB_PRINT_TAM) { const [w, h] = process.env.HUB_PRINT_TAM.split('x').map(Number); janela.setMinimumSize(800, 600); janela.setSize(w, h); }
    if (process.env.HUB_PRINT_CLIQUE) setTimeout(() => janela.webContents.executeJavaScript(process.env.HUB_PRINT_CLIQUE), 3500);
    setTimeout(async () => {
      const imagem = await janela.webContents.capturePage();
      const { writeFileSync } = await import('node:fs');
      writeFileSync(process.env.HUB_PRINT, imagem.toPNG());
      app.quit();
    }, Number(process.env.HUB_PRINT_MS ?? 9000));
  }

});

// Diagnóstico pela pasta dados/: o hub grava o estado (sem tokens) a cada 30 s e atende pedidos
// escritos em dados/pedido.txt: "print" (print da janela), "lives" (retrato das páginas das lives),
// "chat N" (print do chat escondido da live N). Serve para ajustar o hub sem precisar da sua tela.
function iniciarDiagnostico() {
  const arquivoPedido = join(PASTA_DADOS, 'pedido.txt');
  setInterval(async () => {
    try {
      const resumo = { ...hub.estadoParaPainel(), lives: lives.estado(), memoriaMB: memoriaMB(), em: new Date().toISOString() };
      writeFileSync(join(PASTA_DADOS, 'estado.json'), JSON.stringify(resumo, null, 1));
    } catch (e) { log(`Diagnóstico: ${e.message}`); }
  }, 30_000);
  setInterval(async () => {
    if (!existsSync(arquivoPedido)) return;
    const pedidos = readFileSync(arquivoPedido, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    writeFileSync(arquivoPedido, '');
    for (const p of pedidos) {
      try {
        if (p === 'print') {
          const img = await janela.webContents.capturePage();
          writeFileSync(join(PASTA_DADOS, 'print.png'), img.toPNG());
          log('Diagnóstico: print da janela gravado');
        } else if (p === 'lives') {
          writeFileSync(join(PASTA_DADOS, 'diag-lives.json'), JSON.stringify(await lives.diagnostico(), null, 1));
          log('Diagnóstico: retrato das lives gravado');
        } else if (p === 'jogo') {
          const nick = [...hub.sessoes.keys()][0];
          writeFileSync(join(PASTA_DADOS, 'diag-jogo.json'), JSON.stringify(caca.diagnostico(nick, hub.sessoes.get(nick)?.conta), null, 1));
          log('Diagnóstico: forma do welcome e do pokémon gravada');
        } else if (p === 'caca') {
          const nick = [...hub.sessoes.keys()][0];
          const r = await caca.consultar({ nick, conta: hub.sessoes.get(nick)?.conta, aoPasso: () => new Promise((ok) => setImmediate(ok)) });
          const curta = (l) => l && { slug: l.slug, nome: l.nome, nivel: l.nivel, abatesH: Math.round(l.abatesH), xpH: Math.round(l.xpH), ouroH: Math.round(l.ouroH), lutaS: l.lutaS, umHit: l.umHit, golpe: l.golpe };
          writeFileSync(join(PASTA_DADOS, 'diag-caca.json'), JSON.stringify(r.erro ? r : { pokemon: r.pokemon, liberadas: r.liberadas, top: r.linhas.slice(0, 8).map(curta), atual: curta(r.atual), posicaoAtual: r.atual?.posicao, medido: hub.sessoes.get(nick)?.resumo().ritmo }, null, 1));
          log('Diagnóstico: consulta de hunt gravada');
        } else if (p === 'inventario') {
          const nick = [...hub.sessoes.keys()][0];
          const conta = hub.sessoes.get(nick)?.conta ?? {};
          const forma = (v) => (Array.isArray(v) ? { lista: v.length, exemplo: v.slice(0, 3) } : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).slice(0, 25)) : v);
          const cat = caca.catalogos(nick);
          writeFileSync(join(PASTA_DADOS, 'diag-inventario.json'), JSON.stringify({
            balls: forma(conta.balls), items: forma(conta.items ?? conta.itens), automation: forma(conta.automation),
            metricas: { bolas: hub.sessoes.get(nick)?.metricas.bolas, pocoes: hub.sessoes.get(nick)?.metricas.pocoes, drops: hub.sessoes.get(nick)?.metricas.drops },
            precosPk: { especies: Object.keys(avaliador.cache), fila: avaliador.fila.map((x) => x.nome), emAndamento: avaliador.emAndamento?.nome ?? null, motivo: avaliador.motivo },
            catalogoBolas: cat.catalogoBolas, itens: Object.fromEntries(Object.entries(cat.itens ?? {}).map(([k, v]) => [k, forma(v)])),
            capturas: hub.sessoes.get(nick)?.capturas.slice(0, 3), detalhes: detalhesDaConta(nick),
          }, null, 1));
          log('Diagnóstico: estoque gravado');
        } else if (p === 'campos') {
          // Formato de campos do estado que o hub ainda não lê por inteiro (para conferir antes de usar).
          const nick = contaPrincipal();
          const conta = hub.sessoes.get(nick)?.conta ?? {};
          const corte = (v, prof = 0) => (v == null || typeof v !== 'object' ? v : prof > 3 ? '…' : Array.isArray(v) ? v.slice(0, 5).map((x) => corte(x, prof + 1)) : Object.fromEntries(Object.entries(v).slice(0, 30).map(([k, x]) => [k, corte(x, prof + 1)])));
          writeFileSync(join(PASTA_DADOS, 'diag-campos.json'), JSON.stringify({
            nick, agora: Date.now(), campos: Object.keys(conta),
            passe: corte(conta.passe), bonusXp: corte(conta.bonusXp), evento: corte(conta.evento), diaSazonal: corte(conta.diaSazonal),
            loja: corte(conta.loja), safari: corte(conta.safari),
          }, null, 1));
          log('Diagnóstico: campos do estado gravados');
        } else if (p === 'reab') {
          const nick = [...hub.sessoes.keys()][0];
          const conta = hub.sessoes.get(nick)?.conta;
          // Só lê: o que o reabastecer compraria agora, se estivesse ligado (não manda nada ao jogo).
          const simulado = planejar({ config: { ...reab.config, ativo: true }, conta, catalogos: caca.catalogos(nick), gastoHoje: gastoHoje(nick), pendentes: new Map() });
          writeFileSync(join(PASTA_DADOS, 'diag-reab.json'), JSON.stringify({ estado: estadoReab(nick), seEstivesseLigado: { compras: simulado.compras.map((c) => ({ ...c.msg, custo: c.custo, estoque: c.estoqueAntes })), avisos: simulado.avisos } }, null, 1));
          log('Diagnóstico: reabastecer (só leitura) gravado');
        } else if (p === 'imagens') {
          // Onde o jogo guarda as imagens: o que a tela oficial carregou + trechos do código público da página.
          const trechos = [];
          try {
            const html = await (await net.fetch('https://pokeidle.io/app')).text();
            const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => new URL(m[1], 'https://pokeidle.io/').href).filter((u) => u.startsWith('https://pokeidle.io/')).slice(0, 6);
            const css = [...html.matchAll(/<link[^>]+href="([^"]+\.css[^"]*)"/g)].map((m) => new URL(m[1], 'https://pokeidle.io/').href).slice(0, 3);
            trechos.push({ arquivo: 'app.html', scripts, css, html: (html.match(/[^"'\s]{0,60}\.(png|gif|webp)/g) ?? []).slice(0, 40) });
            for (const u of [...scripts, ...css]) {
              const txt = await (await net.fetch(u)).text();
              const achados = new Set();
              for (const m of txt.matchAll(/.{0,90}(\.png|\.gif|\.webp|looktype|\/sprites?\/|\/assets\/|\/img\/).{0,90}/g)) { achados.add(m[0]); if (achados.size >= 120) break; }
              trechos.push({ arquivo: new URL(u).pathname, tamanho: txt.length, achados: [...achados] });
            }
          } catch (e) { trechos.push({ erro: e.message }); }
          writeFileSync(join(PASTA_DADOS, 'diag-imagens.json'), JSON.stringify({ vistasNaTelaDoJogo: [...(visor.imagensVistas ?? [])], trechos }, null, 1));
          log('Diagnóstico: endereços das imagens do jogo gravados');
        } else if (/^derrubar (tela|jogo|player [1-4]|chat [1-4])$/.test(p)) {
          // Teste da recuperação automática: derruba de propósito uma página do hub.
          const [, alvo, n] = p.match(/^derrubar (\w+)(?: (\d))?$/);
          const l = n ? lives.lugares[Number(n) - 1] : null;
          const wc = alvo === 'tela' ? janela.webContents
            : alvo === 'jogo' ? visor.paginas()[0]
            : alvo === 'player' ? l?.player?.webContents
            : l?.leitor?.view.webContents;
          if (!wc) log(`Diagnóstico: nada para derrubar em "${p}" (página não está aberta)`);
          else { log(`Diagnóstico: derrubando ${p.slice(9)} (teste da recuperação)`); wc.forcefullyCrashRenderer(); }
        } else if (/^esconder \d+$/.test(p)) {
          // Teste: esconde a janela (como fechar para a bandeja) por N minutos e mostra de volta.
          const min = Math.min(30, Number(p.slice(9)));
          janela.hide();
          log(`Diagnóstico: janela escondida por ${min} min (teste da bandeja)`);
          setTimeout(() => { if (!janela.isVisible()) { janela.showInactive(); log('Diagnóstico: janela de volta'); } }, min * 60_000);
        } else if (p === 'memoria') {
          writeFileSync(join(PASTA_DADOS, 'diag-memoria.json'), JSON.stringify(memoriaPorPagina(), null, 1));
          log('Diagnóstico: memória por página gravada');
        } else if (p === 'cookies') {
          writeFileSync(join(PASTA_DADOS, 'diag-cookies.json'), JSON.stringify(await lives.cookiesParaDiagnostico(), null, 1));
          log('Diagnóstico: nomes dos cookies gravados');
        } else if (/^chat \d$/.test(p)) {
          const n = Number(p.slice(5));
          if (await lives.printDoChat(n, join(PASTA_DADOS, `chat-${n}.png`))) log(`Diagnóstico: print do chat ${n} gravado`);
        }
      } catch (e) { log(`Diagnóstico (${p}): ${e.message}`); }
    }
  }, 3000);
}

// Só para revisar o visual: dados de mentira e, se pedido, um print da janela.
async function iniciarDemo() {
  const { eventosDemo } = await import('./demo.js');
  setInterval(() => eventosPendentes.push(...eventosDemo()), 1200);
}

app.on('second-instance', () => mostrarJanela());
app.on('before-quit', (e) => {
  saindo = true;
  // Tela do jogo aberta: tira a sessão dela do navegador e guarda o token (o jogo pode ter renovado) antes de sair.
  if (!visor?.aberto()) return;
  e.preventDefault();
  Promise.race([visor.fecharTodas(), new Promise((ok) => setTimeout(() => ok([]), 3000))])
    .then((l) => { if (!modoDemo) for (const r of l) if (r.token) atualizarToken(ARQUIVO_CONTAS, r.nick, r.token); })
    .catch(() => {})
    .finally(() => app.quit());
});

// Limpeza ao fechar, por qualquer caminho: X (sem bandeja), botão Desligar, Sair da bandeja, desligar o PC.
// (Quando o fechamento vem do app.quit(), o Electron não manda 'window-all-closed': por isso o 'will-quit'.)
let encerrado = false;
function encerrarTudo() {
  if (encerrado) return;
  encerrado = true;
  try { contarOnline(); escreverSeguro(ARQUIVO_ONLINE, JSON.stringify(tempoOnline)); } catch { /* sem disco */ }
  gravarHistorico();
  gravarLivroEGaleria(true);
  hub?.encerrar();
  try { lives?.gravarPorDia(); } catch { /* sem disco */ }
  lives?.encerrar();
  fecharFlutuante();
  atualizacao?.encerrar();
  if (travaSono != null) powerSaveBlocker.stop(travaSono);
  log('Hub encerrado');
  bandeja?.destruir();
}
app.on('window-all-closed', () => {
  encerrarTudo();
  app.quit();
});
app.on('will-quit', encerrarTudo);
