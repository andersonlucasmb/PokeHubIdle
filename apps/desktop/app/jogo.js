// Duas janelas do jogo de verdade, ambas isoladas do seu navegador:
// 1) Entrar: você faz login (com captcha) numa janela própria; o hub pega a sessão sozinho e fecha a janela.
// 2) Ver o jogo: mostra a tela oficial da conta dentro do hub (uma, ou as das contas lado a lado). Enquanto ela está
//    aberta, a conexão sem navegador daquela conta fica pausada (o jogo só aceita uma conexão por conta).

import { BrowserWindow, WebContentsView } from 'electron';
import { tokenDaConta } from './ipc-seguro.js';
import { ZOOM_MIN, chavesDoModo, zoomDoQuadro } from '../src/tela-do-jogo.js';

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
      autoHideMenuBar: true, backgroundColor: '#0f1326',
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

// As telas do jogo abertas dentro do hub, uma por conta. Quem diz onde cada uma fica é a página (posicionar): a que
// não está na lista fica aberta, só que escondida. Assim trocar de conta nunca deixa um jogo por cima da outra.
export class VisorDoJogo {
  constructor(janela) {
    this.janela = janela;
    this.telas = new Map(); // nick -> { nick, view, limites, quadro }
    this.zoomPadrao = 1;
    this.zoomQuadros = 0; // 0 = automático
  }

  aberto(nick) {
    return nick === undefined ? this.telas.size > 0 : this.telas.has(nick);
  }

  nicks() { return [...this.telas.keys()]; }

  paginas() { return [...this.telas.values()].map((t) => t.view.webContents).filter((w) => w && !w.isDestroyed()); }

  async abrir({ nick, token, dispositivo }, { quadro = false, modo = this.modoJogo } = {}) {
    if (this.telas.has(nick)) return;
    if (!quadro) this.zoom = this.zoomPadrao;
    const view = new WebContentsView({
      webPreferences: { partition: particaoDoJogo(nick), sandbox: true, contextIsolation: true, backgroundThrottling: false },
    });
    const tela = { nick, view, limites: null, quadro };
    this.telas.set(nick, tela);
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
      if (this.telas.get(nick) === tela && d.reason !== 'clean-exit') this.aoCair?.(nick, d.reason);
    });
    // Janelas que a tela abre (entrar com Twitch/Kick): só páginas https.
    view.webContents.setWindowOpenHandler(({ url }) => ({ action: /^(https:\/\/|about:blank$)/i.test(url) ? 'allow' : 'deny' }));
    view.webContents.on('will-navigate', (e, url) => { if (!/^https:\/\//i.test(url)) e.preventDefault(); });
    view.setBackgroundColor('#E4E8CF');
    // Nasce escondida: só aparece quando a página disser o lugar dela.
    view.setVisible(false);
    view.setBounds({ x: 0, y: 0, width: 1280, height: 800 });
    this.janela.contentView.addChildView(view);
    this.arrumar(tela);
    // Página leve do mesmo site só para gravar a sessão; depois abre o jogo.
    await view.webContents.loadURL(`${ORIGEM}/terms`);
    // A sessão só é escrita se a página for mesmo a do jogo (sem redirecionamento para fora).
    if (new URL(view.webContents.getURL()).origin !== ORIGEM) { await this.fechar(nick); throw new Error('a página do jogo não abriu no endereço certo'); }
    await view.webContents.executeJavaScript(
      `localStorage.setItem('sessao', ${JSON.stringify(JSON.stringify({ nick, token }))});` +
      `localStorage.setItem('id-dispositivo', ${JSON.stringify(dispositivo)});` + chavesDoModo(modo) + ' true', true);
    // O zoom vale a cada página que carregar.
    view.webContents.on('did-finish-load', () => this.aplicarZoom(tela));
    // E o limite de quadros.
    view.webContents.on('dom-ready', () => { if (this.fps) view.webContents.executeJavaScript(SCRIPT_FPS(this.fps), true).catch(() => {}); });
    await view.webContents.loadURL(`${ORIGEM}/app`);
  }

  // Zoom da página do jogo (cabe mais coisa na telinha). Toda vez que o jogo abre, começa no padrão das Preferências;
  // o passo 0 volta para ele. Nos quadros lado a lado o zoom é outro, e o passo 0 volta para o automático.
  mudarZoom(passo, quadros = false) {
    if (quadros) {
      const atual = this.zoomDosQuadros();
      this.zoomQuadros = passo === 0 ? 0 : Math.min(1.5, Math.max(ZOOM_MIN, Math.round((atual + passo * 0.05) * 20) / 20));
    } else {
      const atual = this.zoom ?? this.zoomPadrao;
      this.zoom = passo === 0 ? this.zoomPadrao : Math.min(1.5, Math.max(0.5, Math.round((atual + passo * 0.1) * 10) / 10));
    }
    for (const t of this.telas.values()) this.aplicarZoom(t);
    return quadros ? this.zoomDosQuadros() : this.zoom;
  }

  zoomDosQuadros() {
    const larguras = [...this.telas.values()].filter((t) => t.quadro && t.limites).map((t) => t.limites.width);
    return zoomDoQuadro(larguras.length ? Math.min(...larguras) : 0, this.zoomQuadros, this.zoomPadrao);
  }

  aplicarZoom(tela) {
    const w = tela.view.webContents;
    if (!w || w.isDestroyed()) return;
    const z = tela.quadro ? zoomDoQuadro(tela.limites?.width ?? 1280, this.zoomQuadros, this.zoomPadrao) : (this.zoom ?? this.zoomPadrao);
    if (tela.zoomPosto !== z || Math.abs(w.getZoomFactor() - z) > 0.001) { tela.zoomPosto = z; w.setZoomFactor(z); }
  }

  // Muda o limite de quadros na hora (0 = sem limite).
  aplicarFps(fps) {
    this.fps = Math.max(0, Math.round(Number(fps) || 0));
    for (const w of this.paginas()) w.executeJavaScript(SCRIPT_FPS(this.fps), true).catch(() => {});
  }

  // Esconde as telas do jogo enquanto um painel do hub está aberto por cima.
  ocultar(sim) {
    this.oculto = !!sim;
    for (const t of this.telas.values()) this.arrumar(t);
  }

  // `mapa`: { nick: { x, y, width, height, quadro } }. Quem não está nele fica escondido.
  posicionar(mapa) {
    this.mapa = mapa && typeof mapa === 'object' ? mapa : {};
    for (const t of this.telas.values()) this.arrumar(t);
  }

  arrumar(tela) {
    const l = this.mapa?.[tela.nick];
    const r = (v) => Math.max(0, Math.round(Number(v) || 0));
    const cabe = l && r(l.width) >= 40 && r(l.height) >= 40;
    if (cabe) {
      tela.limites = { x: r(l.x), y: r(l.y), width: r(l.width), height: r(l.height) };
      tela.quadro = l.quadro === true;
      tela.view.setBounds(tela.limites);
      this.aplicarZoom(tela);
    }
    tela.aVista = !!cabe && !this.oculto;
    tela.view.setVisible(tela.aVista);
  }

  // Uma foto de cada jogo à vista: fica no lugar dele enquanto um menu está aberto (o jogo fica acima da página, e
  // um menu nunca apareceria por cima dele). Só vai para a tela do hub; não é gravada.
  async fotos() {
    const telas = [...this.telas.values()].filter((t) => t.limites && this.mapa?.[t.nick]);
    const l = await Promise.all(telas.map(async (t) => {
      try {
        const img = await t.view.webContents.capturePage(undefined, { stayHidden: false });
        return img.isEmpty() ? null : { nick: t.nick, url: `data:image/jpeg;base64,${img.toJPEG(72).toString('base64')}` };
      } catch { return null; }
    }));
    return l.filter(Boolean);
  }

  // Devolve { nick, token } com o token mais novo (o jogo pode ter renovado enquanto a tela estava aberta), ou
  // token null quando não deu para ler ou quando você entrou com OUTRA conta nesta tela (a sessão dela não é desta).
  async fechar(nick) {
    const tela = this.telas.get(nick);
    if (!tela) return null;
    this.telas.delete(nick);
    const { view } = tela;
    let s = null;
    try {
      view.setVisible(false);
      s = await view.webContents.executeJavaScript(LER_SESSAO, true);
      await view.webContents.executeJavaScript("localStorage.removeItem('sessao')", true);
    } catch { /* página fechada */ }
    if (!this.janela.isDestroyed()) this.janela.contentView.removeChildView(view);
    view.webContents?.close();
    return { nick, token: tokenDaConta(s, nick) };
  }

  // Fecha todas (menos `exceto`) e devolve o { nick, token } de cada uma.
  async fecharTodas(exceto = null) {
    const l = await Promise.all(this.nicks().filter((n) => n !== exceto).map((n) => this.fechar(n).catch(() => ({ nick: n, token: null }))));
    return l.filter(Boolean);
  }
}
