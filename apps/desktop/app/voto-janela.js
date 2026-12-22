// Janela do voto do IdleHub ligada à conta (1.3.2). Antes, "Abrir a página do voto" mandava o endereço
// para o navegador padrão: a página abria sem saber de qual conta era, e as contas dividiam os mesmos cookies.
// Agora cada conta tem a sua janela do voto dentro do hub, com a sessão de navegação dela (partição própria,
// guardada entre aberturas), o nick no título e copiado para colar na página. Votar continua sendo você:
// o hub não preenche nem clica nada na página. Sem Electron aqui (as peças vêm de quem chama), para testar.

// Nome da partição: o nick só com letras sem acento, números, _ e -, mais uma marca curta do nick inteiro
// (para "José" e "Jos", ou "Ana.B" e "AnaB", não dividirem a mesma sessão).
function marca(texto) {
  let h = 2166136261;
  for (const ch of String(texto)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}
const segura = (texto) => {
  const t = String(texto ?? '');
  const limpo = t.replace(/[^\w-]/g, '').slice(0, 40);
  return limpo === t && limpo ? limpo : `${limpo || 'conta'}-${marca(t)}`;
};

/** Sessão de navegação do voto de cada conta (separada da tela do jogo, para não mexer nela). */
export const particaoDoVoto = (nick) => `persist:voto-${segura(nick)}`;

/** Só https, sem usuário/senha no endereço. */
export function enderecoSeguro(url) {
  try {
    const u = new URL(String(url ?? ''));
    return u.protocol === 'https:' && !u.username && !u.password ? u : null;
  } catch { return null; }
}

/** Mesmo site do voto: o mesmo host do endereço do voto ou um subdomínio dele (nunca o "domínio de cima",
 *  para sufixos públicos como com.br, co.uk ou github.io não liberarem sites de terceiros). */
export function mesmoSite(url, base) {
  const u = enderecoSeguro(url), b = enderecoSeguro(base);
  if (!u || !b) return false;
  return u.hostname === b.hostname || u.hostname.endsWith(`.${b.hostname}`);
}

export const tituloDoVoto = (nick) => `Voto no IdleHub — ${String(nick ?? '').slice(0, 40)}`;

/** Opções da janela: isolada (sandbox, sem Node, sem preload) e com a partição da conta. */
export function opcoesDaJanela(nick, pai = null) {
  return {
    parent: pai ?? undefined, width: 1000, height: 760, title: tituloDoVoto(nick), autoHideMenuBar: true, backgroundColor: '#16292C',
    webPreferences: { partition: particaoDoVoto(nick), sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true },
  };
}

export class JanelasDoVoto {
  /**
   * @param {object} p
   * @param {(opcoes: object) => any} p.criarJanela  new BrowserWindow(opcoes)
   * @param {(texto: string) => void} [p.copiar]      clipboard.writeText
   * @param {(url: string) => void} [p.abrirFora]     shell.openExternal (só para janelas novas de outro site)
   * @param {(texto: string) => void} [p.log]
   */
  constructor({ criarJanela, copiar = () => {}, abrirFora = () => {}, log = () => {} }) {
    Object.assign(this, { criarJanela, copiar, abrirFora, log });
    this.janelas = new Map();
  }

  aberta(nick) {
    const j = this.janelas.get(nick);
    return !!j && !j.isDestroyed();
  }

  /** Ganchos de segurança de uma janela do voto (a principal e as que o próprio site abrir). */
  vigiar(j, nick, alvo) {
    const wc = j.webContents;
    // O título fica sempre com o nick da conta (a página não troca).
    j.on?.('page-title-updated', (e) => { e.preventDefault?.(); });
    j.setTitle?.(tituloDoVoto(nick));
    // Navegar: só dentro do site do voto. Outro site https vai para o navegador; o resto é bloqueado.
    const guarda = (e, destino) => {
      if (mesmoSite(destino, alvo)) return;
      e.preventDefault?.();
      if (enderecoSeguro(destino)) this.abrirFora(destino);
    };
    wc.on('will-navigate', guarda);
    wc.on('will-redirect', guarda);
    // Janelas novas: do mesmo site ficam no hub (mesma sessão da conta e os mesmos ganchos).
    wc.setWindowOpenHandler(({ url: destino }) => {
      if (mesmoSite(destino, alvo)) return { action: 'allow', overrideBrowserWindowOptions: opcoesDaJanela(nick, j) };
      if (enderecoSeguro(destino)) this.abrirFora(destino);
      return { action: 'deny' };
    });
    wc.on('did-create-window', (filha) => this.vigiar(filha, nick, alvo));
  }

  /** Abre (ou traz para a frente) a janela do voto da conta. Devolve { ok, motivo?, copiado? }. */
  abrir({ nick, url, identificador }, pai = null) {
    const endereco = enderecoSeguro(url);
    if (!nick || !endereco) return { ok: false, motivo: 'endereço do voto inválido' };
    const alvo = endereco.toString();
    const nickDaPagina = String(identificador || nick).slice(0, 40);
    let copiado = false;
    try { this.copiar(nickDaPagina); copiado = true; } catch { /* sem área de transferência */ }
    if (this.aberta(nick)) {
      // Já aberta: só traz para a frente (não recarrega, para não perder um voto em andamento).
      const j = this.janelas.get(nick);
      j.show?.();
      j.focus?.();
      this.log(`${nick}: janela do voto trazida para a frente`);
      return { ok: true, copiado, nova: false };
    }
    const j = this.criarJanela(opcoesDaJanela(nick, pai));
    this.janelas.set(nick, j);
    this.vigiar(j, nick, alvo);
    // Nada de câmera, microfone, notificações, local, downloads etc. para a página do voto.
    const sessao = j.webContents.session;
    sessao?.setPermissionRequestHandler?.((_wc, _permissao, responder) => responder(false));
    sessao?.setPermissionCheckHandler?.(() => false);
    sessao?.on?.('will-download', (e) => e.preventDefault?.());
    j.on('closed', () => { if (this.janelas.get(nick) === j) this.janelas.delete(nick); });
    j.loadURL(alvo);
    this.log(`${nick}: página do voto aberta na janela da conta`);
    return { ok: true, copiado, nova: true };
  }

  /** Conta removida: fecha a janela do voto dela. A sessão em disco quem limpa é quem chama (particaoDoVoto). */
  fechar(nick) {
    const j = this.janelas.get(nick);
    if (j && !j.isDestroyed()) j.close();
    this.janelas.delete(nick);
  }

  fecharTodas() {
    for (const j of this.janelas.values()) if (!j.isDestroyed()) j.close();
    this.janelas.clear();
  }
}
