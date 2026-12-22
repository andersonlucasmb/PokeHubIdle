// Duas janelas do jogo de verdade, ambas isoladas do seu navegador:
// 1) Entrar: você faz login (com captcha) numa janela própria; o hub pega a sessão sozinho e fecha a janela.
// 2) Ver o jogo: mostra a tela oficial da conta dentro do hub. Enquanto ela está aberta,
//    a conexão sem navegador daquela conta fica pausada (o jogo só aceita uma conexão por conta).

import { BrowserWindow, WebContentsView } from 'electron';
import { tokenDaConta } from './ipc-seguro.js';

const ORIGEM = 'https://pokeidle.io';
const LER_SESSAO = `(() => {
  try {
    if (location.origin !== '${ORIGEM}') return null; // só na página do jogo
    const s = JSON.parse(localStorage.getItem('sessao') || 'null');
    if (!s || !s.token || !s.nick) return null;
    return { nick: s.nick, token: s.token, dispositivo: localStorage.getItem('id-dispositivo') };
  } catch { return null; }
})()`;

// Páginas de vínculo da Twitch e da Kick (OAuth). O bônus de live vale só para a conta principal, e pelos
// Termos (seção 8) o vínculo da Kick não se desfaz: por isso a tela do jogo de outra conta não abre essas páginas.
export const VINCULO_LIVES = ['https://id.twitch.tv/oauth2/*', 'https://id.kick.com/oauth/*'];

const segura = (texto) => String(texto).replace(/[^\w-]/g, '').slice(0, 40) || 'conta';
// Partição (cookies e dados do site) da tela do jogo de cada conta.
export const particaoDoJogo = (nick) => `persist:jogo-${segura(nick)}`;

export function entrarNoPokeIdle(pai) {
  return new Promise((resolve, reject) => {
    const janela = new BrowserWindow({
      parent: pai, modal: false, width: 1100, height: 780, title: 'Entrar no PokeIdle',
      autoHideMenuBar: true, backgroundColor: '#16292C',
      webPreferences: { partition: 'persist:pokeidle-entrada', sandbox: true, contextIsolation: true },
    });
    let terminou = false;
    const vigia = setInterval(async () => {
      if (janela.isDestroyed()) return;
      try {
        const s = await janela.webContents.executeJavaScript(LER_SESSAO, true);
        if (s?.token && s?.dispositivo) {
          terminou = true;
          clearInterval(vigia);
          // Tira a sessão desta janela: daqui em diante só o hub fica conectado.
          await janela.webContents.executeJavaScript("localStorage.removeItem('sessao')", true).catch(() => {});
          janela.destroy();
          resolve(s);
        }
      } catch { /* página ainda carregando */ }
    }, 1500);
    janela.on('closed', () => {
      clearInterval(vigia);
      if (!terminou) reject(new Error('Janela fechada antes do login.'));
    });
    janela.loadURL(`${ORIGEM}/app`);
  });
}

// Limite de quadros por segundo da tela do jogo (Preferências > Leveza): segura o requestAnimationFrame da página
// até dar o intervalo do limite. Só muda o desenho; a conta, a caçada e os números seguem iguais. 0 = sem limite.
export const SCRIPT_FPS = (fps) => `(() => {
  const n = ${Math.max(0, Math.round(Number(fps) || 0))};
  const w = window;
  if (!w.__hubFps) {
    const raf = w.requestAnimationFrame.bind(w);
    const caf = w.cancelAnimationFrame.bind(w);
    const st = { n: 0, ultimo: 0, seq: 0, esperas: new Map() };
    w.__hubFps = st;
    w.requestAnimationFrame = (cb) => {
      if (!st.n) return raf(cb);
      const id = -(++st.seq);
      const falta = Math.max(0, 1000 / st.n - (performance.now() - st.ultimo));
      st.esperas.set(id, setTimeout(() => { st.esperas.delete(id); raf((t) => { st.ultimo = performance.now(); cb(t); }); }, falta));
      return id;
    };
    w.cancelAnimationFrame = (id) => {
      if (id < 0) { clearTimeout(st.esperas.get(id)); st.esperas.delete(id); } else caf(id);
    };
  }
  w.__hubFps.n = n;
  return n;
})()`;

// Como a tela do jogo abre (1.3): ULTRA Economia (só uma caixa com os números, a cada 10 s), Economia (sem
// cena) ou como o próprio jogo deixou. São as mesmas chaves que o jogo grava em Configurações > Desempenho.
export function chavesDoModo(modo) {
  if (modo === 'ultra') return "localStorage.setItem('cfg-ultra','1');localStorage.setItem('cfg-economia','0');";
  if (modo === 'economia') return "localStorage.setItem('cfg-ultra','0');localStorage.setItem('cfg-economia','1');";
  return '';
}

export class VisorDoJogo {
  constructor(janela) {
    this.janela = janela;
    this.view = null;
    this.nick = null;
  }

  aberto() {
    return !!this.view;
  }

  async abrir({ nick, token, dispositivo }, limites) {
    if (this.view) await this.fechar();
    this.nick = nick;
    const view = new WebContentsView({
      webPreferences: { partition: `persist:jogo-${segura(nick)}`, sandbox: true, contextIsolation: true, backgroundThrottling: false },
    });
    this.view = view;
    // Anota os endereços (só o caminho, sem parâmetros) das imagens que a tela oficial carrega: é assim que
    // o hub descobre onde ficam os desenhos dos pokémons e os ícones dos itens, sem chutar.
    this.imagensVistas ??= new Set();
    if (!this.vigiandoImagens?.has(view.webContents.session)) {
      (this.vigiandoImagens ??= new Set()).add(view.webContents.session);
      view.webContents.session.webRequest.onCompleted({ urls: ['https://pokeidle.io/*'] }, (d) => {
        if (d.resourceType !== 'image' || this.imagensVistas.size >= 600) return;
        try { this.imagensVistas.add(new URL(d.url).pathname); } catch { /* endereço estranho */ }
      });
    }
    // Vincular Twitch/Kick: só na conta principal (vale também para janelas que a tela abrir, que usam a mesma sessão).
    if (!this.vigiandoVinculo?.has(view.webContents.session)) {
      (this.vigiandoVinculo ??= new Set()).add(view.webContents.session);
      view.webContents.session.webRequest.onBeforeRequest({ urls: VINCULO_LIVES }, (d, responder) => {
        const pode = this.podeVincularLives ? this.podeVincularLives(nick) : true;
        if (!pode) this.aoBloquearVinculo?.(nick, d.url.includes('kick') ? 'Kick' : 'Twitch');
        responder({ cancel: !pode });
      });
    }
    // A página do jogo caiu: quem abriu decide o que fazer (o hub volta para a conexão leve).
    view.webContents.on('render-process-gone', (_e, d) => {
      if (this.view === view && d.reason !== 'clean-exit') this.aoCair?.(nick, d.reason);
    });
    // Janelas que a tela abre (entrar com Twitch/Kick): só páginas https.
    view.webContents.setWindowOpenHandler(({ url }) => ({ action: /^(https:\/\/|about:blank$)/i.test(url) ? 'allow' : 'deny' }));
    view.webContents.on('will-navigate', (e, url) => { if (!/^https:\/\//i.test(url)) e.preventDefault(); });
    view.setBackgroundColor('#E4E8CF');
    this.janela.contentView.addChildView(view);
    this.posicionar(limites);
    // Página leve do mesmo site só para gravar a sessão; depois abre o jogo.
    await view.webContents.loadURL(`${ORIGEM}/terms`);
    // A sessão só é escrita se a página for mesmo a do jogo (sem redirecionamento para fora).
    if (new URL(view.webContents.getURL()).origin !== ORIGEM) { await this.fechar(); throw new Error('a página do jogo não abriu no endereço certo'); }
    await view.webContents.executeJavaScript(
      `localStorage.setItem('sessao', ${JSON.stringify(JSON.stringify({ nick, token }))});` +
      `localStorage.setItem('id-dispositivo', ${JSON.stringify(dispositivo)});` + chavesDoModo(this.modoJogo) + ' true', true);
    // O zoom escolhido vale também quando a tela abre de novo.
    view.webContents.on('did-finish-load', () => view.webContents.setZoomFactor(this.zoom ?? 1));
    // E o limite de quadros (vale a cada página que carregar).
    view.webContents.on('dom-ready', () => { if (this.fps) view.webContents.executeJavaScript(SCRIPT_FPS(this.fps), true).catch(() => {}); });
    await view.webContents.loadURL(`${ORIGEM}/app`);
  }

  // Zoom da página do jogo (cabe mais coisa na telinha). Fica guardado enquanto o hub está aberto.
  mudarZoom(passo) {
    const atual = this.zoom ?? 1;
    this.zoom = passo === 0 ? 1 : Math.min(1.5, Math.max(0.5, Math.round((atual + passo * 0.1) * 10) / 10));
    this.view?.webContents.setZoomFactor(this.zoom);
    return this.zoom;
  }

  // Muda o limite de quadros na hora (0 = sem limite).
  aplicarFps(fps) {
    this.fps = Math.max(0, Math.round(Number(fps) || 0));
    this.view?.webContents.executeJavaScript(SCRIPT_FPS(this.fps), true).catch(() => {});
  }

  // Esconde a tela do jogo enquanto um painel do hub está aberto por cima.
  ocultar(sim) {
    this.oculto = !!sim;
    this.view?.setVisible(!this.oculto);
  }

  posicionar(limites) {
    if (!this.view || !limites) return;
    const r = (v) => Math.max(0, Math.round(v));
    this.view.setBounds({ x: r(limites.x), y: r(limites.y), width: r(limites.width), height: r(limites.height) });
  }

  // Devolve { nick, token } com o token mais novo (o jogo pode ter renovado enquanto a tela estava aberta), ou
  // token null quando não deu para ler ou quando você entrou com OUTRA conta nesta tela (a sessão dela não é desta).
  async fechar() {
    if (!this.view) return null;
    const view = this.view;
    this.view = null;
    let s = null;
    try {
      s = await view.webContents.executeJavaScript(LER_SESSAO, true);
      await view.webContents.executeJavaScript("localStorage.removeItem('sessao')", true);
    } catch { /* página fechada */ }
    if (!this.janela.isDestroyed()) this.janela.contentView.removeChildView(view);
    view.webContents?.close();
    const nick = this.nick;
    this.nick = null;
    return { nick, token: tokenDaConta(s, nick) };
  }
}
