// Porta do IPC: cada pedido só vale vindo da janela certa. As páginas de fora (jogo, Twitch, Kick, voto) não têm
// preload, então hoje não falam com o hub; esta conferência garante que continue assim se algo mudar.
// `podeEnviar(canal, evento)` diz se quem mandou é a janela dona daquele canal.
export function ipcConferido(ipc, podeEnviar, aoRecusar = () => {}) {
  const pode = (canal, e) => { const ok = podeEnviar(canal, e) === true; if (!ok) aoRecusar(canal); return ok; };
  return {
    handle: (canal, fn) => ipc.handle(canal, (e, ...a) => { if (!pode(canal, e)) throw new Error('pedido recusado'); return fn(e, ...a); }),
    on: (canal, fn) => ipc.on(canal, (e, ...a) => { if (pode(canal, e)) fn(e, ...a); }),
  };
}

// O que uma página de fora pode pedir: tela cheia, copiar texto e o armazenamento de sempre. O resto (câmera, microfone,
// localização, notificação, abrir outro programa…) é negado em toda partição, inclusive nas criadas depois.
export const PERMISSOES_LIVRES = new Set(['fullscreen', 'clipboard-sanitized-write', 'storage-access', 'top-level-storage-access']);
// Na checagem silenciosa, só o que é sensível é negado: negar o resto poderia parar um player de live.
export const PERMISSOES_SENSIVEIS = new Set(['media', 'camera', 'microphone', 'geolocation', 'notifications', 'midi', 'midiSysex', 'hid', 'serial', 'usb', 'bluetooth', 'clipboard-read', 'idle-detection', 'openExternal', 'display-capture', 'window-management']);
export function negarPermissoes(sessao) {
  sessao.setPermissionRequestHandler((_wc, permissao, responder) => responder(PERMISSOES_LIVRES.has(permissao)));
  sessao.setPermissionCheckHandler((_wc, permissao) => !PERMISSOES_SENSIVEIS.has(permissao));
}

/** O token lido na tela do jogo, só se for da mesma conta. */
export const tokenDaConta = (s, nick) => (s?.token && String(s.nick).toLowerCase() === String(nick).toLowerCase() ? s.token : null);
