// Lives: 4 lugares fixos (2 Twitch + 2 Kick, porque cada plataforma só paga pontos em 2 ao mesmo tempo).
// Em cada lugar você escolhe a live (ou deixa no automático, ou desliga) e a qualidade do vídeo.
// Cada live tem, além do player, o chat aberto e escondido (o "leitor"): é dele que vêm o saldo e o baú.
// Twitch: o hub escuta os avisos que a Twitch manda para a página ("ganhou +10", "baú disponível",
// "gastou pontos") e clica no baú assim que ele aparece. Kick: o saldo é lido a cada minuto.

import { BrowserWindow, View, WebContentsView, app, session, shell } from 'electron';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { escreverSeguro } from '../src/arquivos.js';
import { join } from 'node:path';
import { distribuirEntreContas, distribuirLives } from './lives-regras.js';
import { amostrasRecentes, lerSaldo, ritmoDaLive } from './pontos.js';
import { precisaRecuperar, recuperacoesRecentes, anotarTempoDoVideo, videoParado } from '../src/saude-lives.js';
import { diaLocal, limparPorDia, porDiaDoHistorico, somarGanho } from '../src/pontos-dia.js';
import { MOSTRAR_VIDEO_PADRAO, scriptQualidadeKick } from '../src/lives-leves.js';
import { resgateNoSaldo } from '../src/painel-extras.js';

const PARTICAO = { twitch: 'persist:twitch', kick: 'persist:kick' };
// Lives nas outras contas (1.2): cada conta do jogo tem o próprio login da Twitch e da Kick, numa partição separada.
// A principal continua com as partições de antes (nada muda para quem já usava).
const slugDaConta = (nick) => String(nick ?? '').toLowerCase().replace(/[^a-z0-9_-]/g, '_').slice(0, 40);
export const particaoDe = (plataforma, dono = null) => (dono ? `persist:${plataforma}-${slugDaConta(dono)}` : PARTICAO[plataforma]);
// Memória média de uma live (player + chat), para a estimativa antes de ligar outra conta (medida no hub em 26/11).
export const MB_POR_LIVE = { twitch: 260, kick: 230 };
const listaDeCanais = (v) => (Array.isArray(v) ? v.filter((c) => typeof c === 'string' && /^[\w.-]{1,40}$/.test(c)).slice(0, 50) : []);
// Quadros de anúncio embutidos (só nas páginas escondidas do hub). O vídeo e os pontos não passam por eles.
export const QUADROS_DE_ANUNCIO = /^https?:\/\/([a-z0-9-]+\.)*amazon-adsystem\.com\//i;
// Quadros de pagamento (Stripe) que o chat da Kick embute: ~290 MB em dois processos (medido em 26/11).
// O chat escondido só lê o saldo; pagar/inscrever acontece na janela Assistir, onde nada é bloqueado.
export const QUADROS_DE_PAGAMENTO = /^https?:\/\/([a-z0-9-]+\.)*(stripe\.com|stripe\.network)\//i;
const LUGARES = ['twitch', 'twitch', 'kick', 'kick'];
// Kick no automático: antes de abrir ou trocar uma live, o hub espera um tempo sorteado entre 30 s e 2 min,
// para as trocas não acontecerem todas no mesmo instante. Não esconde nada da Kick: o player e a conta são os mesmos.
export const ESPERA_KICK_MS = [30_000, 120_000];
export const sortearEsperaKick = (aleatorio = Math.random) => Math.round(ESPERA_KICK_MS[0] + aleatorio() * (ESPERA_KICK_MS[1] - ESPERA_KICK_MS[0]));
// Telinhas e chats escondidos só navegam dentro da Twitch e da Kick. Nas janelas que você vê (Assistir, Resgatar),
// um link de fora abre no seu navegador; nas escondidas, ele é só bloqueado.
const HOSTS_DAS_LIVES = /(^|\.)(twitch\.tv|kick\.com)$/i;
export function urlDasLives(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && HOSTS_DAS_LIVES.test(u.hostname);
  } catch { return false; }
}
export function travarNavegacao(wc, { externo = false } = {}) {
  // Link de fora vai para o navegador: só https e no máximo um a cada 1,5 s (página não abre abas em série).
  let ultimo = 0;
  const deFora = (url) => {
    if (!externo || !/^https:\/\//i.test(url) || Date.now() - ultimo < 1500) return;
    ultimo = Date.now();
    shell.openExternal(url).catch(() => {});
  };
  wc.on('will-navigate', (e, url) => { if (!urlDasLives(url)) { e.preventDefault(); deFora(url); } });
  wc.on('will-redirect', (e, url) => { if (!urlDasLives(url)) e.preventDefault(); });
  wc.setWindowOpenHandler(({ url }) => { if (!urlDasLives(url)) deFora(url); return { action: 'deny' }; });
}
// Tamanho do player escondido (lives sem imagem): o de uma telinha comum, para a página montar como sempre.
const TAMANHO_ESCONDIDO = Object.freeze({ width: 400, height: 225 });
const LEITURA_A_CADA_MS = 60_000; // o saldo de cada live é conferido a cada minuto
const RECARREGAR_LEITOR_MS = 60 * 60_000; // o chat escondido é recarregado de hora em hora (memória)
// Modo leve: a Kick não tem baú, então o chat dela não precisa ficar aberto. O hub abre, lê o saldo e fecha,
// a cada 3 minutos. A Twitch segue com o chat aberto (é dele que sai o baú na hora). Economiza ~450 MB.
const LEITURA_LEVE_KICK_MS = 3 * 60_000;
const TEMPO_MAX_VISITA_LEVE_MS = 40_000;
// Regras públicas da Twitch para quem não é inscrito: +10 a cada 5 min assistindo e um baú de +50 a cada 15 min.
// A Kick não publica o ritmo; para ela o hub mostra só o que mediu.
const CICLO_TWITCH_MS = 5 * 60_000;
const CICLO_BAU_TWITCH_MS = 15 * 60_000;
const INTERVALO_MAX_FARMADO_MS = 20 * 60_000; // leituras mais espaçadas que isso não somam (o hub pode ter ficado fechado)

// Qualidades da Twitch (gravadas na página do player antes de o vídeo começar).
export const QUALIDADES_TWITCH = {
  '160p': '160p30', '360p': '360p30', '480p': '480p30', '720p': '720p60', maxima: 'chunked',
};

// O player fica com o som LIGADO dentro da página (player mudo pode não contar como assistindo);
// o silêncio vem do próprio hub, que silencia a "aba" inteira, como o botão de silenciar aba do navegador.
const urlPlayer = (plataforma, canal) => plataforma === 'twitch'
  ? `https://player.twitch.tv/?channel=${encodeURIComponent(canal)}&parent=twitch.tv&muted=false&autoplay=true`
  : `https://player.kick.com/${encodeURIComponent(canal)}?muted=false&autoplay=true`;

const urlCanal = (plataforma, canal) => plataforma === 'twitch'
  ? `https://www.twitch.tv/${encodeURIComponent(canal)}`
  : `https://kick.com/${encodeURIComponent(canal)}`;

const urlChat = (plataforma, canal) => plataforma === 'twitch'
  ? `https://www.twitch.tv/popout/${encodeURIComponent(canal)}/chat?popout=`
  : `https://kick.com/popout/${encodeURIComponent(canal)}/chat`;

// Procura o saldo de pontos e o baú na página do chat. Devolve candidatos para calibrar.
// Twitch: no resumo de pontos ao lado do campo de mensagem há dois números; o saldo de pontos
// do canal é o do botão cujo rótulo fala em pontos (o outro é outro contador).
// Kick: o saldo fica num painel que abre pelo botão de pontos no rodapé do chat.
const LER_CHAT = (plataforma, pegarBau) => `(async () => {
  const r = { saldo: null, bau: false, logado: false, candidatos: [] };
  const num = (t) => { const m = String(t || '').match(/\\d[\\d.,]*\\s*(mil|k|m)?/i); return m ? m[0] : null; };
  if (${JSON.stringify(plataforma)} === 'twitch') {
    const saldos = [...document.querySelectorAll('[data-test-selector="community-points-summary"] [data-test-selector*="balance"]')];
    for (const e of saldos) {
      const botao = e.closest('button');
      const rotulo = (botao && botao.getAttribute('aria-label')) || '';
      r.candidatos.push(('saldo: ' + e.textContent.trim() + ' | botão: ' + rotulo).slice(0, 120));
    }
    // Na tela atual da Twitch o primeiro número é outro contador e o saldo de pontos do canal é o último.
    const doCanal = saldos[saldos.length - 1];
    if (doCanal) r.saldo = num(doCanal.textContent);
    r.logado = !!document.querySelector('[data-a-target="chat-input"]') && !document.querySelector('[data-a-target="login-button"]');
    const bau = document.querySelector('.claimable-bonus__icon');
    if (bau && ${pegarBau ? 'true' : 'false'}) { (bau.closest('button') || bau).click(); r.bau = true; }
    return r;
  }
  // Kick: o saldo aparece no próprio botão de pontos, o primeiro do rodapé do chat (ex.: "190").
  const entrada = document.querySelector('[data-testid="chat-input"], [contenteditable="true"], textarea');
  r.logado = !!entrada;
  const rodape = [...document.querySelectorAll('button')]
    .filter((b) => { const q = b.getBoundingClientRect(); return q.top > innerHeight - 70 && q.width > 0; })
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
  for (const b of rodape) r.candidatos.push(('botão: ' + (b.getAttribute('aria-label') || b.getAttribute('data-testid') || b.textContent.trim() || '?')).slice(0, 80));
  const botaoPontos = rodape.find((b) => /point|ponto/i.test((b.getAttribute('aria-label') || '') + (b.getAttribute('data-testid') || '')))
    || rodape.find((b) => /^\s*\d[\d.,]*\s*(mil|k|m)?\s*$/i.test(b.textContent));
  if (botaoPontos) r.saldo = num(botaoPontos.textContent);
  return r;
})()`;

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Roda um script na página com tempo máximo: uma página que não responde nunca trava a rodada das lives.
function rodarNaPagina(wc, codigo, limiteMs = 10_000) {
  let timer;
  return Promise.race([
    wc.executeJavaScript(codigo, true),
    new Promise((_, falha) => { timer = setTimeout(() => falha(new Error('a página do chat não respondeu')), limiteMs); }),
  ]).finally(() => clearTimeout(timer));
}

// O número da tela vem arredondado ("9,6 mil"). O exato está no que a própria página recebe do site:
// a resposta inicial (saldo e id do canal) e os avisos em tempo real pelo websocket da Twitch.
// O hub escuta a página do chat e tira daí só pontos e baú (nada mais é guardado).
function escutarPagina(wc, aoAviso, canal = '') {
  const achado = { exato: null, canalId: null, bauDisponivel: false, candidatos: [], tiposWs: {}, login: String(canal).toLowerCase() };
  try { wc.debugger.attach('1.3'); } catch { return { achado, parar: () => {} }; }
  const pedidos = new Map();
  const ouvir = async (_ev, metodo, p) => {
    if (metodo === 'Network.responseReceived') {
      const u = p.response?.url ?? '';
      if (/gql\.twitch\.tv|kick\.com\/api/.test(u)) pedidos.set(p.requestId, u);
    } else if (metodo === 'Network.loadingFinished' && pedidos.has(p.requestId)) {
      const u = pedidos.get(p.requestId);
      pedidos.delete(p.requestId);
      try {
        const { body, base64Encoded } = await wc.debugger.sendCommand('Network.getResponseBody', { requestId: p.requestId });
        examinar(JSON.parse(base64Encoded ? Buffer.from(body, 'base64').toString('utf8') : body), new URL(u).pathname, achado);
      } catch { /* resposta que não é JSON */ }
    } else if (metodo === 'Network.webSocketFrameReceived') {
      const texto = p.response?.payloadData ?? '';
      if (!/point|claim|reward/i.test(texto)) return;
      for (const aviso of avisosDoFrame(texto)) {
        achado.tiposWs[aviso.type] = (achado.tiposWs[aviso.type] ?? 0) + 1;
        aoAviso(aviso);
      }
    }
  };
  wc.debugger.on('message', ouvir);
  // Buffer pequeno: só as respostas da API (saldo) precisam ficar guardadas, e por pouco tempo.
  wc.debugger.sendCommand('Network.enable', { maxTotalBufferSize: 4_000_000, maxResourceBufferSize: 1_000_000 }).catch(() => {});
  return { achado, parar: () => { wc.debugger.removeListener('message', ouvir); try { wc.debugger.detach(); } catch { /* já solto */ } } };
}

// Um frame do websocket pode trazer o aviso dentro de texto JSON dentro de JSON (pubsub dentro do envelope).
// Devolve os avisos de pontos: { type: 'points-earned' | 'points-spent' | 'claim-available' | 'claim-claimed', data }.
export function avisosDoFrame(texto) {
  const saida = [];
  const visitar = (v, prof = 0) => {
    if (prof > 6 || v == null) return;
    if (typeof v === 'string') {
      if (v.length > 2 && (v[0] === '{' || v[0] === '[')) { try { visitar(JSON.parse(v), prof + 1); } catch { /* não é JSON */ } }
      return;
    }
    if (typeof v !== 'object') return;
    if (typeof v.type === 'string' && /^(points-earned|points-spent|claim-available|claim-claimed)$/.test(v.type) && v.data) {
      saida.push({ type: v.type, data: v.data });
      return;
    }
    for (const x of Object.values(v)) visitar(x, prof + 1);
  };
  visitar(texto);
  return saida;
}

// Clica no baú assim que ele aparece no chat (a página avisa; o hub não fica consultando).
const AUTO_BAU = (pegar) => `(() => {
  window.__hubPegar = ${pegar ? 'true' : 'false'};
  if (window.__hubBau) return true;
  window.__hubBau = true;
  let marcado = false;
  const tentar = () => {
    marcado = false;
    if (!window.__hubPegar) return;
    const b = document.querySelector('.claimable-bonus__icon');
    if (b) (b.closest('button') || b).click();
  };
  new MutationObserver(() => { if (!marcado) { marcado = true; setTimeout(tentar, 400); } })
    .observe(document.body, { childList: true, subtree: true });
  tentar();
  return true;
})()`;

// Twitch: { communityPoints: { balance, availableClaim } }. Kick: o campo de pontos da resposta da API
// (o nome exato ainda é calibrado: os candidatos vão para o diagnóstico).
function examinar(no, caminho, achado, trilha = '', profundidade = 0) {
  if (!no || typeof no !== 'object' || profundidade > 12) return;
  if (Array.isArray(no)) { no.forEach((x, i) => examinar(x, caminho, achado, `${trilha}[${i}]`, profundidade + 1)); return; }
  // Qualquer resposta que traga o canal ({ id, login }) serve para saber o id dele.
  if (achado.canalId == null && achado.login && no.id && typeof no.login === 'string' && no.login.toLowerCase() === achado.login) achado.canalId = String(no.id);
  // ChannelPointsContext: channel { id, self { communityPoints { balance, availableClaim } } }
  if (no.self?.communityPoints && typeof no.self.communityPoints.balance === 'number' && no.id && achado.canalId == null) {
    achado.canalId = String(no.id);
    achado.exato = no.self.communityPoints.balance;
    achado.bauDisponivel = !!no.self.communityPoints.availableClaim;
  } else if (no.communityPoints && typeof no.communityPoints.balance === 'number' && achado.exato == null) {
    achado.exato = no.communityPoints.balance;
    achado.bauDisponivel = !!no.communityPoints.availableClaim;
  }
  for (const [chave, valor] of Object.entries(no)) {
    if (typeof valor === 'number' && /point|balance/i.test(chave) && /kick\.com|\/api\//.test(caminho) && !/gql/.test(caminho)) {
      if (achado.candidatos.length < 12) achado.candidatos.push(`${caminho} ${trilha}.${chave}=${valor}`);
    } else if (valor && typeof valor === 'object') examinar(valor, caminho, achado, `${trilha}.${chave}`, profundidade + 1);
  }
}

// Escolhe o saldo da Kick entre os candidatos da API: o que bate com o número da tela, ou o campo "points".
function saldoKickDaApi(candidatos, daTela) {
  const lidos = candidatos.map((c) => ({ c, v: Number(c.split('=').pop()) })).filter((x) => Number.isFinite(x.v));
  if (daTela != null) {
    const igual = lidos.find((x) => x.v === daTela) ?? lidos.find((x) => Math.abs(x.v - daTela) <= Math.max(100, daTela * 0.02));
    if (igual) return igual.v;
  }
  return lidos.find((x) => /\.points=|\.balance=/.test(x.c))?.v ?? null;
}

// Na Kick o hub só abre a live que você escolher: "automático" (de versões anteriores) vira "desligada".
function escolhaInicial(plataforma, salva) {
  const e = { canal: 'auto', qualidade: '160p', ...(salva ?? {}) };
  if (!Object.hasOwn(QUALIDADES_TWITCH, e.qualidade)) e.qualidade = '160p'; // a Kick antiga guardava 'auto' (sem efeito)
  return e;
}
const listaDeSubs = (v) => (Array.isArray(v) ? v.filter((c) => typeof c === 'string' && /^[\w.-]{1,40}$/.test(c)).slice(0, 50) : []);

export class Lives {
  constructor(janela, { pastaDados, log = () => {} }) {
    this.janela = janela;
    this.log = log;
    this.arquivoHistorico = join(pastaDados, 'pontos-historico.json');
    this.arquivoEscolhas = join(pastaDados, 'lives-escolhas.json');
    this.arquivoCanais = join(pastaDados, 'pontos-canais.json');
    // Por canal: total farmado no hub, baús e a última leitura.
    this.canais = lerJson(this.arquivoCanais, {});
    this.historico = lerJson(this.arquivoHistorico, {});
    // Pontos por dia e canal (histórico de 7/30/90 dias). Na primeira vez, sai das leituras já gravadas.
    this.arquivoPorDia = join(pastaDados, 'pontos-dia.json');
    this.porDia = limparPorDia(existsSync(this.arquivoPorDia) ? lerJson(this.arquivoPorDia, {}) : porDiaDoHistorico(this.historico));
    this.porDiaGravadoEm = 0;
    const temEscolhas = existsSync(this.arquivoEscolhas);
    const salvas = lerJson(this.arquivoEscolhas, {});
    // Lives desligadas por padrão: abrir lives por programa pode ser visto como acesso automatizado pelos termos
    // da Twitch e da Kick. Só ligam se a pessoa confirmar o aviso. Quem já usava (tem escolhas salvas de uma
    // versão anterior, sem esta chave) continua como estava.
    this._ligadas = typeof salvas.ligadas === 'boolean' ? salvas.ligadas : temEscolhas;
    // Desligado por padrão: pegar o baú sozinho é automação na Twitch (as regras de pontos de canal e as diretrizes
    // proíbem trapacear nos prêmios). Só liga se a pessoa marcar e confirmar o aviso.
    this._pegarBau = salvas.pegarBau ?? false;
    this._modoLeve = salvas.modoLeve ?? false;
    // Lives sem imagem (1.1.1): o player segue tocando escondido (é ele que conta como assistindo); a imagem só
    // aparece no lugar em que você apertar "Ver vídeo". Ver src/lives-leves.js.
    this._mostrarVideo = typeof salvas.mostrarVideo === 'boolean' ? salvas.mostrarVideo : MOSTRAR_VIDEO_PADRAO;
    // Último resgate de pontos que o hub viu (o saldo caiu de uma leitura para a outra): só para mostrar.
    this.ultimoResgate = salvas.ultimoResgate && typeof salvas.ultimoResgate === 'object' ? salvas.ultimoResgate : null;
    // Canais onde você é sub (marcados por você na telinha): no automático, eles vêm primeiro.
    this.subs = { twitch: listaDeSubs(salvas.subs?.twitch), kick: listaDeSubs(salvas.subs?.kick) };
    // Ordem dos canais que você escolheu para o automático da principal (depois dos subs).
    this.prioridade = { twitch: listaDeCanais(salvas.prioridade?.twitch), kick: listaDeCanais(salvas.prioridade?.kick) };
    // Lives nas outras contas: desligado em cada conta até você ligar. Um canal não vai para duas contas suas
    // ao mesmo tempo, a não ser que você libere.
    this.permitirMesmoCanal = salvas.permitirMesmoCanal === true;
    this.contasExtras = {};
    for (const [nick, c] of Object.entries(salvas.contasExtras ?? {})) {
      if (typeof nick !== 'string' || !/^[\w.-]{1,40}$/.test(nick) || !c || typeof c !== 'object') continue;
      this.contasExtras[nick] = {
        ligada: c.ligada === true,
        escolhas: LUGARES.map((p, i) => escolhaInicial(p, c.escolhas?.[i])),
        subs: { twitch: listaDeSubs(c.subs?.twitch), kick: listaDeSubs(c.subs?.kick) },
        prioridade: { twitch: listaDeCanais(c.prioridade?.twitch), kick: listaDeCanais(c.prioridade?.kick) },
      };
    }
    this.nicksDoHub = null; // as contas do hub (a principal fica de fora): só elas podem ter lives extras
    this.particoesFiltradas = new Set();
    this.sortearEspera = sortearEsperaKick;
    this.lugares = LUGARES.map((plataforma, i) => ({
      plataforma, dono: null,
      escolha: escolhaInicial(plataforma, salvas.lugares?.[i]),
      canal: null, qualidadeAplicada: null, player: null, leitor: null, substituto: false,
      saldo: null, saldoExato: false, amostras: [], bausSessao: 0, farmadoSessao: 0, logado: null, problema: null,
      ultimaLeitura: 0, candidatos: [], desde: 0, ultimoBau: 0, ultimoWatch: 0, bauPronto: false,
      canalId: null, eventos: false, assistindo: null, ultimoGanho: null, espera: null, timerEspera: null, moldura: null,
      verVideo: false, qualidadeKick: null,
    }));
    if (this._ligadas) this.log(`Lives ${this._mostrarVideo ? 'com imagem' : 'sem imagem (os players tocam escondidos)'}: qualidade da Kick: ${this.lugares.filter((l) => l.plataforma === 'kick').map((l) => l.escolha.qualidade).join(' e ')}`);
    this.limites = {};
    this.aoVivo = { twitch: [], kick: [] };
    this.avisosVistos = new Set();
    this.timer = setInterval(() => this.rodada(), 15_000);
    // Os chats escondidos não precisam de imagem, fonte nem vídeo (emotes, insígnias, avatares): corta esse peso.
    // Vale só para as páginas dos leitores; players e janelas que você vê carregam tudo normalmente.
    this.leitores = new Set(); // webContents.id dos chats escondidos
    // Players e chats que o hub abre (não a janela Assistir): os quadros de anúncio da Amazon que a Twitch
    // embute rodavam num processo próprio de ~110 MB (medido em 25/11) e não servem para nada aqui.
    this.paginasDoHub = new Set();
    for (const p of Object.values(PARTICAO)) this.filtrarParticao(p);
    this.montarExtras();
  }

  // Cada partição (a da principal e a de cada conta extra) corta anúncio e pagamento nas páginas do hub.
  filtrarParticao(p) {
    if (this.particoesFiltradas.has(p)) return;
    this.particoesFiltradas.add(p);
    session.fromPartition(p).webRequest.onBeforeRequest((d, responder) => {
      const doHub = this.paginasDoHub.has(d.webContentsId) || this.leitores.has(d.webContentsId);
      const leitor = this.leitores.has(d.webContentsId);
      const anuncio = doHub && d.resourceType === 'subFrame' && (QUADROS_DE_ANUNCIO.test(d.url) || (leitor && QUADROS_DE_PAGAMENTO.test(d.url)));
      responder({ cancel: anuncio || (leitor && ['image', 'media', 'font'].includes(d.resourceType)) });
    });
  }

  particao(plataforma, dono = null) {
    const p = particaoDe(plataforma, dono);
    this.filtrarParticao(p);
    return p;
  }

  novoLugar(plataforma, dono, escolha) {
    return {
      plataforma, dono, escolha,
      canal: null, qualidadeAplicada: null, player: null, leitor: null, substituto: false,
      saldo: null, saldoExato: false, amostras: [], bausSessao: 0, farmadoSessao: 0, logado: null, problema: null,
      ultimaLeitura: 0, candidatos: [], desde: 0, ultimoBau: 0, ultimoWatch: 0, bauPronto: false,
      canalId: null, eventos: false, assistindo: null, ultimoGanho: null, espera: null, timerEspera: null, moldura: null,
      verVideo: false, qualidadeKick: null,
    };
  }

  // As contas do hub (a principal fica de fora). Conta que saiu do hub perde as lives extras (o login fica guardado).
  definirContas(nicks = []) {
    this.nicksDoHub = new Set(nicks);
    this.montarExtras();
  }

  // Monta (ou desmonta) os 4 lugares de cada conta extra ligada, depois dos 4 da principal.
  montarExtras() {
    const querem = Object.entries(this.contasExtras).filter(([nick, c]) => c.ligada && (!this.nicksDoHub || this.nicksDoHub.has(nick))).map(([nick]) => nick);
    const atuais = [...new Set(this.lugares.filter((l) => l.dono).map((l) => l.dono))];
    for (const nick of atuais) {
      if (querem.includes(nick)) continue;
      for (const l of this.lugares.filter((x) => x.dono === nick)) { if (l.assistindo) { const j = l.assistindo; l.assistindo = null; j.close(); } this.limparEspera(l); this.trocar(l, null); try { if (l.moldura) this.janela.contentView.removeChildView(l.moldura); } catch { /* já removida */ } }
      this.lugares = this.lugares.filter((x) => x.dono !== nick);
      this.log(`Lives de ${nick}: desligadas`);
    }
    for (const nick of querem) {
      if (atuais.includes(nick)) continue;
      const c = this.contasExtras[nick];
      LUGARES.forEach((plataforma, i) => this.lugares.push(this.novoLugar(plataforma, nick, c.escolhas[i])));
      this.particao('twitch', nick);
      this.particao('kick', nick);
      this.log(`Lives de ${nick}: ligadas (login próprio da Twitch e da Kick)`);
    }
  }

  extra(dono) { return dono ? this.contasExtras[dono] ?? null : null; }

  /** Liga ou desliga as lives numa conta que não é a principal. */
  ligarConta(nick, sim) {
    if (typeof nick !== 'string' || !/^[\w.-]{1,40}$/.test(nick)) return false;
    const c = (this.contasExtras[nick] ??= { ligada: false, escolhas: LUGARES.map((p) => escolhaInicial(p, null)), subs: { twitch: [], kick: [] }, prioridade: { twitch: [], kick: [] } });
    c.ligada = !!sim;
    this.salvarEscolhas();
    this.montarExtras();
    this.aplicar();
    return true;
  }

  /** A conta saiu do hub: fecha as lives dela e esquece as escolhas (o login é limpo por quem chamou). */
  esquecerConta(nick) {
    if (!this.contasExtras[nick]) return;
    this.contasExtras[nick].ligada = false;
    this.montarExtras();
    delete this.contasExtras[nick];
    this.salvarEscolhas();
  }

  /** Ordem dos canais no automático de uma conta (dono null = a principal). */
  definirPrioridade(dono, plataforma, lista) {
    if (!['twitch', 'kick'].includes(plataforma)) return false;
    const alvo = dono ? this.extra(dono)?.prioridade : this.prioridade;
    if (!alvo) return false;
    alvo[plataforma] = listaDeCanais(lista);
    this.salvarEscolhas();
    this.aplicar();
    return true;
  }

  set mesmoCanal(v) { this.permitirMesmoCanal = !!v; this.salvarEscolhas(); this.aplicar(); }

  /** Memória estimada das lives (MB): as abertas e o que entraria ligando mais uma conta (4 lugares). */
  memoriaEstimada() {
    const porLugar = (l) => MB_POR_LIVE[l.plataforma] ?? 250;
    const abertas = this.lugares.filter((l) => l.canal).reduce((t, l) => t + porLugar(l), 0);
    const porConta = LUGARES.reduce((t, p) => t + (MB_POR_LIVE[p] ?? 250), 0);
    return { abertasMB: abertas, porContaMB: porConta };
  }

  get ligadas() { return this._ligadas; }
  set ligadas(v) {
    if (this._ligadas === !!v) return;
    this._ligadas = !!v;
    this.log(this._ligadas ? 'Lives ligadas (você confirmou o aviso sobre os termos da Twitch e da Kick)' : 'Lives desligadas: telinhas e chats fechados');
    this.salvarEscolhas();
    this.aplicar();
  }

  get pegarBau() { return this._pegarBau; }
  set pegarBau(v) {
    this._pegarBau = !!v;
    for (const l of this.lugares) if (l.leitor && l.plataforma === 'twitch') l.leitor.view.webContents.executeJavaScript(AUTO_BAU(this._pegarBau), true).catch(() => {});
  }

  get modoLeve() { return this._modoLeve; }
  set modoLeve(v) {
    if (this._modoLeve === !!v) return;
    this._modoLeve = !!v;
    // Ligou: fecha os chats da Kick (passam a ser visitados). Desligou: a próxima rodada reabre.
    if (this._modoLeve) for (const l of this.lugares) if (l.plataforma === 'kick') this.fecharLeitor(l);
    this.log(`Modo leve ${this._modoLeve ? 'ligado: chat da Kick só abre para ler o saldo, a cada 3 min' : 'desligado: chats sempre abertos, Kick lida a cada minuto'}`);
  }

  // Lives sem imagem: ligado (padrão), cada player toca escondido e a imagem só aparece no lugar com "Ver vídeo".
  get mostrarVideo() { return this._mostrarVideo; }
  set mostrarVideo(v) {
    if (this._mostrarVideo === !!v) return;
    this._mostrarVideo = !!v;
    if (!this._mostrarVideo) for (const l of this.lugares) l.verVideo = false;
    this.log(this._mostrarVideo ? 'Lives com imagem: as telinhas aparecem de novo' : 'Lives sem imagem: os players seguem tocando escondidos, sem desenhar o vídeo');
    this.salvarEscolhas();
    this.aplicarLimites();
  }

  // "Ver vídeo" / "Esconder vídeo" de um lugar (só vale com as lives sem imagem; não fica salvo).
  verVideo(indice, sim) {
    const l = this.lugares[indice];
    if (!l) return false;
    l.verVideo = !!sim;
    this.aplicarLimites();
    return l.verVideo;
  }

  // A imagem deste lugar aparece? (com as lives sem imagem, só com "Ver vídeo")
  videoVisivel(l) { return !l.dono && (this._mostrarVideo || !!l.verVideo); }

  // Este lugar está no modo de visita (abre, lê e fecha)?
  visitado(l) { return this._modoLeve && l.plataforma === 'kick'; }

  salvarEscolhas() {
    try {
      for (const l of this.lugares) { const c = this.extra(l.dono); if (c) c.escolhas[this.lugares.filter((x) => x.dono === l.dono).indexOf(l)] = l.escolha; }
      escreverSeguro(this.arquivoEscolhas, JSON.stringify({
        ligadas: this._ligadas, pegarBau: this._pegarBau, modoLeve: this._modoLeve, mostrarVideo: this._mostrarVideo, ultimoResgate: this.ultimoResgate,
        subs: this.subs, prioridade: this.prioridade, permitirMesmoCanal: this.permitirMesmoCanal, contasExtras: this.contasExtras,
        lugares: this.lugares.filter((l) => !l.dono).map((l) => l.escolha),
      }, null, 1));
    } catch { /* sem disco */ }
  }

  // "Sou sub neste canal": marcado por você na telinha. Muda a ordem do automático na hora.
  marcarSub(plataforma, canal, sim, dono = null) {
    const subs = dono ? this.extra(dono)?.subs : this.subs;
    if (!subs?.[plataforma] || typeof canal !== 'string' || !/^[\w.-]{1,40}$/.test(canal)) return false;
    const lista = subs[plataforma].filter((c) => c !== canal);
    if (sim) lista.push(canal);
    subs[plataforma] = lista.slice(-50);
    this.log(`${plataforma === 'twitch' ? 'Twitch' : 'Kick'} ${canal}${dono ? ` (${dono})` : ''}: ${sim ? 'marcado como sub' : 'não é mais sub'}`);
    this.salvarEscolhas();
    this.aplicar();
    return true;
  }

  salvarCanais() {
    try { escreverSeguro(this.arquivoCanais, JSON.stringify(this.canais, null, 1)); } catch { /* sem disco */ }
  }

  // Consultado pela tela a cada segundo: a resposta vale por 30 s (o login não muda sozinho a cada instante).
  async logado(plataforma, { fresco = false, dono = null } = {}) {
    this.cacheLogado ??= {};
    const k = `${plataforma}|${dono ?? ''}`;
    const c = this.cacheLogado[k];
    if (!fresco && c && Date.now() - c.em < 30_000) return c.ok;
    const ok = await this.lerLogado(plataforma, dono);
    this.cacheLogado[k] = { ok, em: Date.now() };
    return ok;
  }

  async lerLogado(plataforma, dono = null) {
    const cookies = await session.fromPartition(this.particao(plataforma, dono)).cookies.get({});
    if (plataforma === 'twitch') return cookies.some((c) => c.name === 'auth-token' && c.domain.includes('twitch.tv'));
    // A Kick cria um cookie de sessão até para quem não entrou; o de login de verdade é o session_token.
    return cookies.some((c) => c.name === 'session_token' && c.domain.includes('kick.com') && c.value.length > 10);
  }

  // Só nomes e domínios dos cookies (nunca os valores), para conferir o login de cada plataforma.
  async cookiesParaDiagnostico() {
    const saida = {};
    for (const p of ['twitch', 'kick']) {
      const cookies = await session.fromPartition(PARTICAO[p]).cookies.get({});
      saida[p] = cookies.map((c) => ({ nome: c.name, dominio: c.domain, temValor: c.value.length > 0, expira: c.expirationDate ? new Date(c.expirationDate * 1000).toISOString().slice(0, 10) : 'sessão' }));
    }
    return saida;
  }

  entrar(plataforma, dono = null) {
    const janela = new BrowserWindow({
      parent: this.janela, width: 1000, height: 760, autoHideMenuBar: true, backgroundColor: '#0f1326',
      title: `${plataforma === 'twitch' ? 'Entrar na Twitch' : 'Entrar na Kick'}${dono ? ` (lives de ${dono})` : ''}`,
      webPreferences: { partition: this.particao(plataforma, dono), sandbox: true, contextIsolation: true },
    });
    janela.loadURL(plataforma === 'twitch' ? 'https://www.twitch.tv/login' : 'https://kick.com/');
    janela.on('closed', async () => {
      const ok = await this.logado(plataforma, { fresco: true, dono });
      this.log(`${plataforma === 'twitch' ? 'Twitch' : 'Kick'}${dono ? ` (${dono})` : ''}: ${ok ? 'login confirmado' : 'janela fechada SEM login'}`);
      for (const l of this.lugares) {
        if (l.plataforma !== plataforma || (l.dono ?? null) !== dono) continue;
        if (l.player) l.player.webContents.reload();
        if (l.leitor) this.abrirLeitor(l);
      }
    });
  }

  // Resgate é escolha sua: abre o chat da live numa janela visível, já logado, e você resgata lá.
  // Os pontos gastos chegam como aviso (Twitch) ou na leitura seguinte (Kick) e não descontam do farmado.
  abrirResgate(indice) {
    const l = this.lugares[indice];
    if (!l?.canal) return false;
    const janela = new BrowserWindow({
      parent: this.janela, width: 440, height: 760, autoHideMenuBar: true, backgroundColor: '#0f1326',
      title: `Resgatar pontos: ${l.plataforma === 'twitch' ? 'Twitch' : 'Kick'} ${l.canal}`,
      webPreferences: { partition: this.particao(l.plataforma, l.dono), sandbox: true, contextIsolation: true, backgroundThrottling: false },
    });
    travarNavegacao(janela.webContents, { externo: true });
    janela.loadURL(urlChat(l.plataforma, l.canal)).catch(() => {});
    janela.on('closed', () => { l.ultimaLeitura = 0; });
    this.log(`Janela de resgate aberta: ${l.plataforma} ${l.canal}`);
    return true;
  }

  // Assistir de verdade: a página do canal numa janela normal, com som e chat, já logada.
  // Para não ter buraco no tempo assistido, a telinha segue rodando escondida até o vídeo da janela começar
  // (20 s depois de a página carregar); aí ela fecha, para não ficar a mesma live aberta duas vezes.
  // Quando você fecha a janela, a telinha volta na hora.
  assistir(indice) {
    const l = this.lugares[indice];
    if (!l?.canal) return false;
    if (l.assistindo) { l.assistindo.focus(); return true; }
    const janela = new BrowserWindow({
      width: 1280, height: 800, autoHideMenuBar: true, backgroundColor: '#0a0d1b',
      title: `${l.plataforma === 'twitch' ? 'Twitch' : 'Kick'}: ${l.canal}`,
      webPreferences: { partition: this.particao(l.plataforma, l.dono), sandbox: true, contextIsolation: true },
    });
    travarNavegacao(janela.webContents, { externo: true });
    janela.loadURL(urlCanal(l.plataforma, l.canal)).catch(() => {});
    const canal = l.canal;
    l.assistindo = janela;
    this.aplicarLimites();
    let fecharTelinha = null;
    janela.webContents.once('did-finish-load', () => {
      fecharTelinha = setTimeout(() => {
        if (l.assistindo !== janela || !l.player) return;
        try { l.moldura?.removeChildView(l.player); } catch { /* já removido */ }
        l.player.webContents.close();
        l.player = null;
      }, 20_000);
    });
    janela.on('closed', () => {
      clearTimeout(fecharTelinha);
      if (l.assistindo !== janela) return;
      l.assistindo = null;
      if (l.canal === canal && !l.player) this.trocar(l, canal); // a telinha volta (o chat escondido continua o mesmo)
      this.aplicarLimites();
      this.log(`Parou de assistir: ${l.plataforma} ${canal}`);
    });
    this.log(`Assistindo com som: ${l.plataforma} ${canal}`);
    return true;
  }

  // Escolha feita na tela: canal ('auto', 'off' ou o nome do canal) e qualidade.
  escolher(indice, { canal, qualidade }) {
    const l = this.lugares[indice];
    if (!l) return false;
    if (typeof canal === 'string' && canal !== l.escolha.canal) {
      this.log(`Lugar ${indice + 1} (${l.plataforma}): você escolheu ${canal === 'auto' ? 'automático' : canal === 'off' ? 'desligar' : canal}`);
      l.escolha.canal = canal;
    }
    if (qualidade && Object.hasOwn(QUALIDADES_TWITCH, qualidade) && qualidade !== l.escolha.qualidade) {
      l.escolha.qualidade = qualidade;
      // Kick: troca a qualidade no player que já está tocando (a Twitch recarrega o player com a nova).
      if (l.plataforma === 'kick' && l.player) this.aplicarQualidadeKick(l, l.player);
    }
    this.salvarEscolhas();
    this.aplicar();
    return true;
  }

  // Lista de oficiais ao vivo, vinda da conta do jogo: { twitch: [{canal, nome}], kick: [...] }.
  definirAoVivo(aoVivo) {
    this.aoVivo = { twitch: aoVivo.twitch ?? [], kick: aoVivo.kick ?? [] };
    this.aplicar();
  }

  // Quem vai em cada lugar: ver distribuirLives (lives-regras.js).
  aplicar() {
    const plano = this._ligadas ? this.planoDasLives() : this.lugares.map(() => ({ destino: null, substituto: false }));
    const agora = Date.now();
    this.lugares.forEach((l, i) => {
      let { destino: d, substituto } = plano[i];
      d = this.comEspera(l, d, agora);
      const eraSubstituto = l.substituto;
      l.substituto = substituto;
      // "Voltou ao ar" só quando é a mesma live que tinha saído; se você trocou a escolha, não é volta.
      if (substituto && !eraSubstituto) { l.saiuDoAr = l.escolha.canal; this.log(`${l.plataforma} ${l.escolha.canal} saiu do ar: no lugar dela, ${d}`); }
      if (!substituto && eraSubstituto) {
        if (d === l.saiuDoAr) this.log(`${l.plataforma} ${d} voltou ao ar`);
        l.saiuDoAr = null;
      }
      const qualidadeMudou = l.plataforma === 'twitch' && l.qualidadeAplicada !== l.escolha.qualidade;
      if (d !== l.canal || (d && qualidadeMudou)) this.trocar(l, d);
    });
    this.aplicarLimites();
  }

  // Sem contas extras: as regras de sempre, com a prioridade da principal. Com elas: distribuirEntreContas (o canal
  // onde só uma conta é sub fica com ela; um canal não vai para duas contas, a não ser que você libere).
  planoDasLives() {
    const donos = [null, ...new Set(this.lugares.filter((l) => l.dono).map((l) => l.dono))];
    if (donos.length === 1) return distribuirLives(this.lugares, this.aoVivo, { subs: this.subs, prioridade: this.prioridade });
    const grupos = donos.map((dono) => ({
      dono: dono ?? '',
      lugares: this.lugares.filter((l) => (l.dono ?? null) === dono),
      subs: dono ? this.extra(dono)?.subs ?? {} : this.subs,
      prioridade: dono ? this.extra(dono)?.prioridade ?? {} : this.prioridade,
    }));
    const r = distribuirEntreContas(grupos, this.aoVivo, { permitirMesmoCanal: this.permitirMesmoCanal });
    const fila = Object.fromEntries(grupos.map((g) => [g.dono, [...(r[g.dono] ?? [])]]));
    return this.lugares.map((l) => fila[l.dono ?? ''].shift() ?? { destino: null, substituto: false });
  }

  // Kick no automático: a live nova só abre depois da espera sorteada. Enquanto espera, o lugar fica vazio
  // (a live anterior já saiu do ar ou cedeu o lugar). Escolha sua (live fixa) abre na hora.
  comEspera(l, d, agora) {
    const automatico = l.plataforma === 'kick' && l.escolha.canal === 'auto';
    if (!automatico || !d || d === l.canal) { this.limparEspera(l); return d; }
    if (l.espera?.canal !== d) {
      this.limparEspera(l);
      const ms = this.sortearEspera();
      l.espera = { canal: d, ate: agora + ms };
      l.timerEspera = setTimeout(() => { l.timerEspera = null; this.aplicar(); }, ms + 50);
      this.log(`Kick: ${d} abre em ${Math.round(ms / 1000)} s (espera do automático)`);
    }
    if (agora < l.espera.ate) return l.canal && this.aoVivo.kick.some((o) => o.canal === l.canal) ? l.canal : null;
    this.limparEspera(l);
    return d;
  }

  limparEspera(l) {
    clearTimeout(l.timerEspera);
    l.timerEspera = null;
    l.espera = null;
  }

  // Cada telinha fica dentro de uma moldura do tamanho da parte visível da coluna: o que passa da borda é
  // cortado, sem espremer o vídeo (antes a telinha encolhia e a página da live se redesenhava achatada).
  molduraDe(l) {
    if (!l.moldura) {
      l.moldura = new View();
      this.janela.contentView.addChildView(l.moldura);
    }
    return l.moldura;
  }

  trocar(l, canal) {
    if (l.assistindo && canal !== l.canal) {
      const j = l.assistindo;
      l.assistindo = null;
      j.close();
    }
    if (l.player) {
      try { l.moldura?.removeChildView(l.player); } catch { /* já removido */ }
      l.player.webContents.close();
      l.player = null;
    }
    const mudouCanal = l.canal !== canal;
    if (mudouCanal) {
      this.fecharLeitor(l);
      Object.assign(l, {
        saldo: null, saldoExato: false, amostras: [], bausSessao: 0, farmadoSessao: 0, problema: null, ultimaLeitura: 0,
        candidatos: [], desde: canal ? Date.now() : 0, ultimoBau: 0, ultimoWatch: 0, bauPronto: false, canalId: null, eventos: false, ultimoGanho: null,
        recuperacoes: [],
      });
    }
    if (mudouCanal && canal) l.amostras = amostrasRecentes(this.historico[this.chaveDoCanal(l, canal)], { agora: Date.now(), maxBuraco: INTERVALO_MAX_FARMADO_MS });
    l.canal = canal;
    l.qualidadeAplicada = l.escolha.qualidade;
    clearTimeout(l.timerQualidadeKick);
    l.qualidadeKick = null;
    l.qualidadeKickEm = 0;
    if (!canal) return;
    if (l.assistindo) return; // assistindo na janela: a telinha volta quando a janela fechar
    const player = new WebContentsView({
      webPreferences: {
        partition: this.particao(l.plataforma, l.dono), sandbox: true, contextIsolation: true, backgroundThrottling: false,
        autoplayPolicy: 'no-user-gesture-required', // deixa o vídeo começar com som (que o hub silencia por fora)
      },
    });
    player.setBackgroundColor('#0F1E20');
    player.webContents.setAudioMuted(true);
    travarNavegacao(player.webContents);
    const idPlayer = player.webContents.id;
    this.paginasDoHub.add(idPlayer);
    player.webContents.once('destroyed', () => this.paginasDoHub.delete(idPlayer));
    this.molduraDe(l).addChildView(player);
    l.player = player;
    this.vigiarPlayer(l, player);
    if (l.plataforma === 'twitch') {
      // Grava a qualidade e o mudo na página do player e recarrega uma vez, antes de o vídeo pesar.
      const qualidade = QUALIDADES_TWITCH[l.escolha.qualidade] ?? '160p30';
      let gravou = false;
      player.webContents.on('did-finish-load', () => {
        if (gravou) return;
        gravou = true;
        player.webContents.executeJavaScript(
          `localStorage.setItem('video-quality', JSON.stringify({ default: ${JSON.stringify(qualidade)} }));` +
          "localStorage.setItem('video-muted', JSON.stringify({ default: false }));" +
          "localStorage.setItem('volume', '0.5'); location.reload(); true", true).catch(() => {});
      });
    }
    if (l.plataforma === 'kick') {
      player.webContents.on('did-finish-load', () => {
        // Em 4 s a live pode ter sido trocada (o player já foi fechado): só mexe se ainda é este player.
        setTimeout(() => {
          const wc = player.webContents;
          if (l.player !== player || !wc || wc.isDestroyed()) return;
          wc.executeJavaScript(
            "(() => { const v = document.querySelector('video'); if (v) { v.muted = false; if (v.volume === 0) v.volume = 0.5; } return true; })()", true).catch(() => {});
          this.aplicarQualidadeKick(l, player);
        }, 4000);
      });
    }
    player.webContents.loadURL(urlPlayer(l.plataforma, canal)).catch(() => { /* sem rede: a telinha tenta de novo na próxima troca */ });
    if ((mudouCanal || !l.leitor) && !this.visitado(l)) this.abrirLeitor(l);
    this.log(`Live no lugar ${this.lugares.indexOf(l) + 1}: ${l.plataforma} ${canal}`);
  }

  // Qualidade da Kick (ver src/lives-leves.js): o player ainda pode estar montando, então tenta de novo algumas vezes.
  aplicarQualidadeKick(l, player, tentativa = 0) {
    const wc = player?.webContents;
    if (l.plataforma !== 'kick' || l.player !== player || !wc || wc.isDestroyed()) return;
    clearTimeout(l.timerQualidadeKick);
    l.qualidadeKickEm = Date.now();
    const lugar = `Lugar ${this.lugares.indexOf(l) + 1} (kick ${l.canal})`;
    wc.executeJavaScript(scriptQualidadeKick(l.escolha.qualidade ?? '160p'), true).then((r) => {
      if (l.player !== player) return;
      if (r?.ok) {
        const nova = r.auto ? 'auto' : r.aplicada;
        if (nova !== l.qualidadeKick) this.log(`${lugar}: qualidade ${r.auto ? 'automática da Kick' : r.aplicada} (a Kick oferece ${r.nomes.join(', ')})`);
        l.qualidadeKick = nova;
        l.qualidadeKickFalha = null;
      } else if (tentativa < 8) {
        // O player da Kick às vezes demora a listar as qualidades: tenta por ~2 min antes de desistir.
        l.timerQualidadeKick = setTimeout(() => this.aplicarQualidadeKick(l, player, tentativa + 1), 15_000);
      } else if (l.qualidadeKickFalha !== r?.motivo) {
        l.qualidadeKickFalha = r?.motivo ?? 'sem resposta';
        this.log(`${lugar}: não consegui escolher a qualidade (${l.qualidadeKickFalha}); fica a que a Kick escolher`);
      }
    }).catch(() => {});
  }

  // A cada 5 min confere se a Kick não voltou sozinha para outra qualidade (o player pode se recarregar).
  conferirQualidadeKick(agora = Date.now()) {
    for (const l of this.lugares) {
      if (l.plataforma === 'kick' && l.player && !l.assistindo && agora - (l.qualidadeKickEm ?? 0) > 5 * 60_000) this.aplicarQualidadeKick(l, l.player);
    }
  }

  // ---------- o chat escondido de cada live ----------
  // Player caiu ou travou: recarrega só aquele lugar.
  vigiarPlayer(l, player) {
    const wc = player.webContents;
    let travado = null;
    wc.on('render-process-gone', (_e, d) => {
      if (l.player !== player || d.reason === 'clean-exit') return;
      setTimeout(() => { if (l.player === player) this.recuperar(l, `o player caiu (${d.reason})`); }, 3000);
    });
    wc.on('unresponsive', () => {
      clearTimeout(travado);
      travado = setTimeout(() => { if (l.player === player) this.recuperar(l, 'o player ficou 1 min sem responder'); }, 60_000);
    });
    wc.on('responsive', () => clearTimeout(travado));
    wc.once('destroyed', () => clearTimeout(travado));
  }

  // Recarrega o player (e o chat, quando ele fica sempre aberto) de um lugar, sem trocar de live.
  recuperar(l, motivo) {
    if (!l.canal || l.assistindo) return;
    const agora = Date.now();
    l.recuperacoes = [...recuperacoesRecentes(l.recuperacoes ?? [], agora), agora];
    const chat = !this.visitado(l);
    this.log(`Lugar ${this.lugares.indexOf(l) + 1} (${l.plataforma} ${l.canal}): ${motivo}; recarreguei o player${chat ? ' e o chat' : ''} (${l.recuperacoes.length}ª vez em 2 h)`);
    this.trocar(l, l.canal);
    if (chat) this.abrirLeitor(l);
    this.aplicarLimites();
  }

  // A cada rodada: live no ar sem ganhar ponto há tempo demais → recarrega (ver src/saude-lives.js).
  conferirSaude(agora = Date.now()) {
    this.conferirVideos(agora);
    for (const l of this.lugares) {
      const r = precisaRecuperar({
        plataforma: l.plataforma, canal: l.canal, assistindo: !!l.assistindo, logado: l.logado,
        desde: l.desde, ultimoGanhoEm: l.ultimoGanho?.em ?? 0, ultimaRecuperacaoEm: l.recuperacoes?.at(-1) ?? 0, agora,
      });
      if (r) this.recuperar(l, `${r.minutosSemPontos} min sem ganhar ponto`);
    }
  }

  // Vídeo parado: lê o tempo do vídeo de cada player (só o número, nada da página) e recarrega o que ficou
  // 90 s parado, com espera crescente se travar de novo (src/saude-lives.js).
  conferirVideos(agora = Date.now()) {
    for (const l of this.lugares) {
      const player = l.player;
      const wc = player?.webContents;
      if (!l.canal || l.assistindo || !wc || wc.isDestroyed()) { l.marcaVideo = null; continue; }
      if (l.marcaVideoDe !== player) { l.marcaVideoDe = player; l.marcaVideo = null; l.playerAbertoEm = agora; }
      wc.executeJavaScript("(() => { const v = document.querySelector('video'); return v ? v.currentTime : null; })()", true)
        .then((t) => { if (l.player === player) l.marcaVideo = anotarTempoDoVideo(l.marcaVideo, t, Date.now()); })
        .catch(() => {});
      const r = videoParado({ canal: l.canal, assistindo: !!l.assistindo, abertoEm: l.playerAbertoEm, marca: l.marcaVideo, recargas: l.recargasVideo ?? [], agora });
      if (!r) continue;
      l.recargasVideo = [...(l.recargasVideo ?? []).filter((t) => agora - t <= 30 * 60_000), agora];
      this.recuperar(l, `o vídeo ficou ${r.segundos} s parado`);
    }
  }

  abrirLeitor(l) {
    this.fecharLeitor(l);
    if (!l.canal) return;
    const view = new WebContentsView({
      webPreferences: { partition: this.particao(l.plataforma, l.dono), sandbox: true, contextIsolation: true, backgroundThrottling: false },
    });
    view.webContents.setAudioMuted(true);
    travarNavegacao(view.webContents);
    // Fica fora da área visível da janela, mas "desenhado", para a página montar o saldo e o baú.
    this.janela.contentView.addChildView(view);
    view.setBounds({ x: -2000, y: 0, width: 400, height: 700 });
    const escuta = escutarPagina(view.webContents, (aviso) => this.aoAviso(aviso, l.dono ?? null), l.plataforma === 'twitch' ? l.canal : '');
    const idDaPagina = view.webContents.id;
    this.leitores.add(idDaPagina);
    view.webContents.once('destroyed', () => this.leitores.delete(idDaPagina));
    const leitor = { view, escuta, abertoEm: Date.now() };
    l.leitor = leitor;
    // Chat escondido caiu: fecha; a próxima rodada (15 s) abre de novo.
    view.webContents.on('render-process-gone', (_e, d) => {
      if (l.leitor !== leitor || d.reason === 'clean-exit') return;
      this.log(`Lugar ${this.lugares.indexOf(l) + 1} (${l.plataforma} ${l.canal}): o chat escondido caiu (${d.reason}); abro de novo`);
      this.fecharLeitor(l);
    });
    if (l.plataforma === 'twitch') {
      view.webContents.on('did-finish-load', () => {
        if (l.leitor === leitor) view.webContents.executeJavaScript(AUTO_BAU(this._pegarBau), true).catch(() => {});
      });
    }
    view.webContents.loadURL(urlChat(l.plataforma, l.canal)).catch((e) => { l.problema = `não consegui abrir o chat (${e.message.slice(0, 60)})`; });
  }

  fecharLeitor(l) {
    const leitor = l.leitor;
    if (!leitor) return;
    l.leitor = null;
    leitor.escuta.parar();
    try { this.janela.contentView.removeChildView(leitor.view); } catch { /* já removido */ }
    try { leitor.view.webContents.close(); } catch { /* já fechado */ }
  }

  // Avisos da Twitch: chegam para todas as páginas abertas da mesma conta, então cada um conta uma vez só.
  aoAviso({ type, data }, dono = null) {
    // O id do canal vem da resposta inicial da página; pega já, para não perder um aviso que chegue antes da 1ª leitura.
    for (const x of this.lugares) if (x.leitor?.escuta.achado.canalId) x.canalId = x.leitor.escuta.achado.canalId;
    const canalId = String(data?.balance?.channel_id ?? data?.point_gain?.channel_id ?? data?.claim?.channel_id ?? data?.channel_id ?? '');
    // Cada conta tem o próprio login: o aviso vale só para os lugares da conta cuja página ouviu.
    const l = this.lugares.find((x) => x.plataforma === 'twitch' && (x.dono ?? null) === dono && x.canalId && x.canalId === canalId);
    if (!l) return;
    const id = `${dono ?? ''}|${type}|${canalId}|${data?.timestamp ?? ''}|${data?.point_gain?.total_points ?? ''}|${data?.claim?.id ?? ''}|${data?.balance?.balance ?? ''}`;
    if (this.avisosVistos.has(id)) return;
    this.avisosVistos.add(id);
    if (this.avisosVistos.size > 2000) this.avisosVistos = new Set([...this.avisosVistos].slice(-500));
    const agora = Date.now();
    l.eventos = true;
    if (typeof data?.balance?.balance === 'number') { l.saldo = data.balance.balance; l.saldoExato = true; l.problema = null; }
    if (type === 'points-earned') {
      const pts = Number(data?.point_gain?.total_points) || 0;
      const motivo = String(data?.point_gain?.reason_code ?? '');
      const reg = this.registroDoCanal(l);
      reg.farmado += pts;
      l.farmadoSessao += pts;
      this.anotarGanhoDoDia(l, pts, motivo === 'CLAIM', agora);
      l.ultimoGanho = { em: agora, pts, motivo };
      if (motivo === 'CLAIM') {
        reg.baus++; l.bausSessao++; l.ultimoBau = agora; l.bauPronto = false;
        this.log(`twitch ${l.canal}: baú +${pts}`);
      }
      if (motivo === 'WATCH') l.ultimoWatch = agora;
      if (l.saldo != null) reg.ultimo = { em: agora, saldo: l.saldo, exato: true };
      this.anotarSaldo(l, reg, agora);
    } else if (type === 'claim-available') {
      l.bauPronto = true;
      if (this._pegarBau && l.leitor) l.leitor.view.webContents.executeJavaScript(AUTO_BAU(true), true).catch(() => {});
    } else if (type === 'claim-claimed') {
      l.bauPronto = false;
    } else if (type === 'points-spent' && l.saldo != null) {
      const reg = this.registroDoCanal(l);
      reg.ultimo = { em: agora, saldo: l.saldo, exato: true };
      this.anotarSaldo(l, reg, agora);
    }
  }

  // Leituras gravadas deste canal nas últimas 3 h, só o trecho contínuo mais recente (sem buraco > 20 min),
  // para o ritmo de pontos não recomeçar do zero cada vez que o hub abre.
  amostrasRecentes(plataforma, canal, agora = Date.now()) {
    return amostrasRecentes(this.historico[`${plataforma}:${canal}`], { agora, maxBuraco: INTERVALO_MAX_FARMADO_MS });
  }

  // Soma no dia de hoje (grava no máximo uma vez por minuto; o resto vai junto na próxima).
  anotarGanhoDoDia(l, pts, bau, agora = Date.now()) {
    somarGanho(this.porDia, { dia: diaLocal(agora), canal: this.chaveDoCanal(l), pts, bau });
    if (agora - this.porDiaGravadoEm >= 60_000) this.gravarPorDia(agora);
  }

  gravarPorDia(agora = Date.now()) {
    this.porDiaGravadoEm = agora;
    this.porDia = limparPorDia(this.porDia, diaLocal(agora));
    try { escreverSeguro(this.arquivoPorDia, JSON.stringify(this.porDia)); } catch { /* sem disco */ }
  }

  // Processos de cada live (player e chat), para o monitor separar a memória da Twitch e da Kick.
  processosPorParte() {
    const dono = new Map();
    for (const l of this.lugares) {
      for (const v of [l.player, l.leitor?.view]) {
        try { const pid = v?.webContents?.getOSProcessId?.(); if (pid) dono.set(pid, l.plataforma); } catch { /* fechando */ }
      }
    }
    return dono;
  }

  // Recarga programada (Preferências > Leveza): um lugar por vez, com 20 s entre eles, sem trocar de live.
  // Não conta como "travada" (isso é só para quando o player cai de verdade).
  recarregarTodas() {
    const lugares = this.lugares.filter((l) => l.canal && !l.assistindo);
    if (!lugares.length) return 0;
    this.log(`Leveza: recarregando as ${lugares.length} lives, uma a cada 20 s, para liberar memória`);
    lugares.forEach((l, i) => setTimeout(() => {
      if (!l.canal || l.assistindo) return;
      this.trocar(l, l.canal);
      if (!this.visitado(l)) this.abrirLeitor(l);
      this.aplicarLimites();
    }, i * 20_000));
    return lugares.length;
  }

  // Chave do canal: a principal usa a de sempre; uma conta extra tem o próprio saldo (outro login), então vai com @conta.
  chaveDoCanal(l, canal = l.canal) { return `${l.plataforma}:${canal}${l.dono ? `@${l.dono}` : ''}`; }

  registroDoCanal(l) {
    return (this.canais[this.chaveDoCanal(l)] ??= { farmado: 0, baus: 0, ultimo: null });
  }

  anotarSaldo(l, reg, agora) {
    this.salvarCanais();
    l.amostras.push({ em: agora, saldo: l.saldo });
    l.amostras = l.amostras.filter((a) => agora - a.em <= 3 * 3_600_000);
    const k = this.chaveDoCanal(l);
    // Só com as duas leituras exatas (a Kick às vezes mostra "123 mil", e o arredondamento não é resgate).
    const exatas = !!l.saldoExato && l.leituraAnteriorExata === `${k}`;
    l.leituraAnteriorExata = l.saldoExato ? k : null;
    const resgate = exatas ? resgateNoSaldo(this.historico[k]?.at(-1), [agora, l.saldo]) : null;
    if (resgate) {
      this.ultimoResgate = { plataforma: l.plataforma, canal: l.canal, pts: resgate.pts, em: agora, ...(l.dono ? { dono: l.dono } : {}) };
      this.log(`${l.plataforma === 'twitch' ? 'Twitch' : 'Kick'} ${l.canal}: resgate de ${resgate.pts.toLocaleString('pt-BR')} pontos`);
      this.salvarEscolhas();
    }
    (this.historico[k] ??= []).push([agora, l.saldo]);
    this.historico[k] = this.historico[k].slice(-2000);
    // O histórico é só para consulta: grava no máximo uma vez por minuto (os totais já foram gravados acima).
    if (agora - (this.historicoGravadoEm ?? 0) >= 60_000) {
      this.historicoGravadoEm = agora;
      try { escreverSeguro(this.arquivoHistorico, JSON.stringify(this.historico)); } catch { /* sem disco */ }
    }
  }

  // A cada 15 s. Chat sempre aberto: primeira leitura 8 s depois de abrir, depois a cada minuto, e recarrega a cada hora.
  // Modo leve (Kick): abre o chat a cada 3 min, lê assim que der e fecha.
  async rodada() {
    if (this.rodando) return;
    this.rodando = true;
    try {
      this.conferirSaude();
      for (const l of this.lugares) {
        const agora = Date.now();
        if (!l.canal) continue;
        if (this.visitado(l)) {
          if (!l.leitor) {
            if (agora - l.ultimaLeitura >= LEITURA_LEVE_KICK_MS) this.abrirLeitor(l);
            continue;
          }
          if (agora - l.leitor.abertoEm < 8000) continue;
          const leu = await this.ler(l).catch(() => false);
          if (leu || Date.now() - (l.leitor?.abertoEm ?? 0) > TEMPO_MAX_VISITA_LEVE_MS) { l.ultimaLeitura = Date.now(); this.fecharLeitor(l); }
          continue;
        }
        if (!l.leitor) { this.abrirLeitor(l); continue; }
        if (agora - l.leitor.abertoEm > RECARREGAR_LEITOR_MS + this.lugares.indexOf(l) * 120_000) { this.abrirLeitor(l); continue; }
        if (agora - l.leitor.abertoEm < 8000) continue;
        const jaLeuEsta = l.ultimaLeitura >= l.leitor.abertoEm;
        if (jaLeuEsta && agora - l.ultimaLeitura < LEITURA_A_CADA_MS) continue;
        l.ultimaLeitura = agora;
        await this.ler(l).catch(() => false);
      }
      this.conferirQualidadeKick();
    } finally { this.rodando = false; }
  }

  async ler(l) {
    const leitor = l.leitor;
    if (!leitor) return;
    let r = null;
    try {
      r = await rodarNaPagina(leitor.view.webContents, LER_CHAT(l.plataforma, this._pegarBau));
      leitor.semResposta = 0;
    } catch {
      // Chat travado: depois de 3 tentativas seguidas sem resposta, abre de novo.
      leitor.semResposta = (leitor.semResposta ?? 0) + 1;
      if (leitor.semResposta >= 3 && l.leitor === leitor && !this.visitado(l)) { this.log(`${l.plataforma} ${l.canal}: chat sem resposta, reabrindo`); this.abrirLeitor(l); }
      return false;
    }
    if (!r || l.leitor !== leitor) return false;
    l.logado = r.logado;
    const achado = leitor.escuta.achado;
    l.candidatos = [...(r.candidatos ?? []), ...achado.candidatos.map((c) => `api: ${c}`), ...Object.entries(achado.tiposWs).map(([t, n]) => `ws: ${t} ×${n}`)];
    if (achado.canalId) l.canalId = achado.canalId;
    const reg = this.registroDoCanal(l);
    const agora = Date.now();
    // Baú clicado pela leitura: só conta aqui se os avisos da Twitch não estiverem chegando (senão o aviso conta).
    if (r.bau && !l.eventos) { l.bausSessao++; reg.baus++; l.ultimoBau = agora; this.log(`${l.plataforma} ${l.canal}: baú coletado`); }
    if (l.plataforma === 'twitch' && l.eventos && l.saldoExato) { this.salvarCanais(); return true; } // os avisos já mantêm o saldo exato
    const daTela = lerSaldo(r.saldo);
    const arredondado = /mil|k|m/i.test(String(r.saldo ?? ''));
    // Twitch sem avisos: a tela só mostra o arredondado; recarregar o chat a cada 5 min traz o exato de novo.
    if (l.plataforma === 'twitch' && !l.eventos && arredondado && achado.usado && Date.now() - leitor.abertoEm > 5 * 60_000) {
      this.abrirLeitor(l);
      return false;
    }
    const daApi = l.plataforma === 'twitch' ? (achado.usado ? null : achado.exato) : saldoKickDaApi(achado.candidatos, daTela);
    const apiConfere = daApi != null && (daTela == null || Math.abs(daApi - daTela) <= Math.max(150, daTela * 0.03));
    // A resposta inicial da Twitch vale uma vez por carregamento do chat (depois ela envelhece).
    const saldo = apiConfere ? daApi : (daTela ?? daApi);
    if (l.plataforma === 'twitch' && apiConfere) achado.usado = true;
    const exato = (saldo === daApi && apiConfere) || (daTela != null && saldo === daTela && !/mil|k|m/i.test(String(r.saldo)));
    if (saldo == null) {
      l.problema = r.logado ? 'saldo não encontrado na página do chat' : `entre na ${l.plataforma === 'twitch' ? 'Twitch' : 'Kick'} pelo hub`;
      return false;
    }
    l.problema = null;
    l.saldo = saldo;
    l.saldoExato = exato;
    // Farmado (quando não há avisos): soma só as subidas entre duas leituras exatas e próximas.
    const u = reg.ultimo;
    if (u && exato && u.exato && agora - u.em <= INTERVALO_MAX_FARMADO_MS && saldo > u.saldo) {
      reg.farmado += saldo - u.saldo;
      l.farmadoSessao += saldo - u.saldo;
      this.anotarGanhoDoDia(l, saldo - u.saldo, false, agora);
      l.ultimoGanho = { em: agora, pts: saldo - u.saldo, motivo: 'leitura' };
    }
    reg.ultimo = { em: agora, saldo, exato };
    this.anotarSaldo(l, reg, agora);
    return true;
  }

  posicionar(limites) {
    this.limites = limites ?? {};
    this.aplicarLimites();
  }

  // Esconde as telinhas enquanto um painel do hub está aberto por cima (elas ficam acima da página).
  // Mais de um motivo pode esconder as telinhas ao mesmo tempo (painel aberto, jogo expandido).
  ocultar(sim, motivo = 'painel') {
    this.motivosOcultar ??= new Set();
    if (sim) this.motivosOcultar.add(motivo); else this.motivosOcultar.delete(motivo);
    this.oculto = this.motivosOcultar.size > 0;
    this.aplicarLimites();
  }

  // Foto de cada telinha à vista, para ficar no lugar dela enquanto um menu está aberto. Só vai para a tela do hub.
  async fotos() {
    if (this.oculto) return [];
    const l = await Promise.all(this.lugares.map(async (l, lugar) => {
      const r = this.limites?.[lugar];
      if (!l.player || l.assistindo || !r || !this.videoVisivel(l)) return null;
      try {
        const img = await l.player.webContents.capturePage();
        return img.isEmpty() ? null : { lugar, url: `data:image/jpeg;base64,${img.toJPEG(65).toString('base64')}` };
      } catch { return null; }
    }));
    return l.filter(Boolean);
  }

  aplicarLimites() {
    this.lugares.forEach((l, i) => {
      if (!l.player) { l.moldura?.setVisible(false); return; }
      const r = this.limites[i];
      const corte = r?.corte ?? r;
      if (!this.videoVisivel(l)) {
        // Sem imagem: o player segue tocando escondido, num tamanho de telinha normal (a página monta igual).
        l.moldura?.setVisible(false);
        l.player.setVisible(false);
        l.player.setBounds({ x: 0, y: 0, width: TAMANHO_ESCONDIDO.width, height: TAMANHO_ESCONDIDO.height });
        return;
      }
      if (this.oculto || l.assistindo || !r || !corte || corte.width < 10 || corte.height < 10) { l.moldura?.setVisible(false); l.player.setVisible(false); return; }
      const m = this.molduraDe(l);
      m.setVisible(true);
      m.setBounds({ x: Math.round(corte.x), y: Math.round(corte.y), width: Math.round(corte.width), height: Math.round(corte.height) });
      l.player.setVisible(true);
      l.player.setBounds({ x: Math.round(r.x - corte.x), y: Math.round(r.y - corte.y), width: Math.round(r.width), height: Math.round(r.height) });
    });
  }

  // Diagnóstico: print do chat escondido de um lugar.
  async printDoChat(indice, arquivo) {
    const l = this.lugares[indice];
    if (!l?.leitor) return false;
    const view = l.leitor.view;
    view.setBounds({ x: 0, y: 0, width: 400, height: 700 });
    await esperar(800);
    try { writeFileSync(arquivo, (await view.webContents.capturePage()).toPNG()); } finally { view.setBounds({ x: -2000, y: 0, width: 400, height: 700 }); }
    return true;
  }

  async diagnostico() {
    const metricas = new Map(app.getAppMetrics().map((m) => [m.pid, Math.round((m.memory?.workingSetSize ?? 0) / 1024)]));
    const mem = (wc) => { try { return metricas.get(wc.getOSProcessId()) ?? null; } catch { return null; } };
    return {
      em: new Date().toISOString(),
      logado: { twitch: await this.logado('twitch'), kick: await this.logado('kick') },
      memoriaPorProcessoMB: app.getAppMetrics().map((m) => ({ tipo: m.type, mb: Math.round((m.memory?.workingSetSize ?? 0) / 1024) })),
      lugares: this.lugares.map((l) => ({
        plataforma: l.plataforma, escolha: l.escolha, canal: l.canal, substituto: l.substituto, saldo: l.saldo, saldoExato: l.saldoExato,
        eventos: l.eventos, temCanalId: !!l.canalId, ultimoGanho: l.ultimoGanho, problema: l.problema, candidatos: l.candidatos,
        memoriaPlayerMB: l.player ? mem(l.player.webContents) : null, memoriaChatMB: l.leitor ? mem(l.leitor.view.webContents) : null,
      })),
    };
  }

  // Quando caem os próximos pontos. Twitch: +10 a cada 5 min assistindo; com os avisos o hub sabe a hora do
  // último, sem eles conta de quando a telinha abriu. Baú: 15 min depois do último. Kick: a próxima leitura.
  proximos(l, agora = Date.now()) {
    const proximaLeituraEm = l.ultimaLeitura ? l.ultimaLeitura + (this.visitado(l) ? LEITURA_LEVE_KICK_MS : LEITURA_A_CADA_MS) : null;
    if (l.plataforma !== 'twitch' || !l.desde) return { proximosPontosEm: null, proximoBauEm: null, proximaLeituraEm, estimado: true };
    const base = l.ultimoWatch || l.desde;
    const ciclos = Math.max(1, Math.ceil((agora - base) / CICLO_TWITCH_MS));
    const proximosPontosEm = base + ciclos * CICLO_TWITCH_MS;
    let proximoBauEm = l.bauPronto ? null : (l.ultimoBau || l.desde) + CICLO_BAU_TWITCH_MS;
    if (proximoBauEm && proximoBauEm < agora) proximoBauEm = null;
    return { proximosPontosEm, proximoBauEm, proximaLeituraEm, estimado: !l.ultimoWatch };
  }

  estado() {
    const agora = Date.now();
    return this.lugares.map((l) => {
      const reg = l.canal ? this.canais[this.chaveDoCanal(l)] : null;
      const ritmo = ritmoDaLive(l.amostras);
      const subs = l.dono ? this.extra(l.dono)?.subs ?? { twitch: [], kick: [] } : this.subs;
      return {
        indice: this.lugares.indexOf(l),
        plataforma: l.plataforma,
        dono: l.dono ?? null,
        canal: l.canal,
        escolha: l.escolha,
        substituto: l.substituto,
        espera: l.espera ? { canal: l.espera.canal, emS: Math.max(0, Math.ceil((l.espera.ate - agora) / 1000)) } : null,
        sub: !!l.canal && subs[l.plataforma].includes(l.canal),
        saldo: l.saldo,
        saldoExato: l.saldoExato,
        pontosH: ritmo?.pontosH ?? null,
        horasDoRitmo: ritmo?.horas ?? 0,
        comBau: l.plataforma === 'twitch' ? !!this._pegarBau : false,
        farmado: reg?.farmado ?? 0,
        farmadoSessao: l.farmadoSessao,
        baus: reg?.baus ?? 0,
        bausSessao: l.bausSessao,
        bauPronto: l.bauPronto,
        aoVivoAgora: !!l.eventos,
        ultimoGanho: l.ultimoGanho,
        logado: l.logado,
        problema: l.problema,
        lido: l.ultimaLeitura > 0 || l.saldo != null,
        assistindo: !!l.assistindo,
        video: this.videoVisivel(l),
        verVideo: !!l.verVideo,
        qualidadeKick: l.plataforma === 'kick' ? l.qualidadeKick : null,
        leve: this.visitado(l),
        recuperacoes: recuperacoesRecentes(l.recuperacoes ?? []).length,
        ultimaRecuperacao: l.recuperacoes?.at(-1) ?? null,
        ...this.proximos(l, agora),
      };
    });
  }

  encerrar() {
    clearInterval(this.timer);
    try { escreverSeguro(this.arquivoHistorico, JSON.stringify(this.historico)); } catch { /* sem disco */ }
    for (const l of this.lugares) if (l.assistindo) { const j = l.assistindo; l.assistindo = null; j.close(); }
    for (const l of this.lugares) { this.limparEspera(l); this.trocar(l, null); }
  }
}

function lerJson(arquivo, padrao) {
  try { return existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, 'utf8')) : padrao; } catch { return padrao; }
}
