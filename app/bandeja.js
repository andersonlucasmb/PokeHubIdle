// Ícone perto do relógio do Windows e avisos do sistema.
import { Menu, Notification, Tray, nativeImage } from 'electron';
import { join } from 'node:path';

export function iconeDoHub(pasta) {
  const img = nativeImage.createFromPath(join(pasta, 'icone.png'));
  const grande = nativeImage.createFromPath(join(pasta, 'icone@2x.png'));
  if (!grande.isEmpty()) img.addRepresentation({ scaleFactor: 2, buffer: grande.toPNG() });
  return img;
}

export class Bandeja {
  constructor({ pasta, aoAbrir, aoSair, aoConfigurar, aoAlternarAvisos }) {
    this.icone = iconeDoHub(pasta);
    this.tray = new Tray(this.icone);
    this.acoes = { aoAbrir, aoSair, aoConfigurar, aoAlternarAvisos };
    this.tray.setToolTip('PokeIdle Hub');
    this.tray.on('click', () => aoAbrir());
    this.tray.on('double-click', () => aoAbrir());
    this.assinatura = '';
    this.atualizar({ linhas: [], avisosLigados: true });
  }

  // Refaz o menu só quando o texto muda (o Windows pisca o menu aberto se ele for trocado à toa).
  atualizar({ dica = 'PokeIdle Hub', linhas = [], avisosLigados = true }) {
    if (this.tray.isDestroyed()) return; // o hub está fechando: uma rodada atrasada não mexe mais na bandeja
    const assinatura = JSON.stringify([dica, linhas, avisosLigados]);
    if (assinatura === this.assinatura) return;
    this.assinatura = assinatura;
    this.tray.setToolTip(dica.slice(0, 127));
    const { aoAbrir, aoSair, aoConfigurar, aoAlternarAvisos } = this.acoes;
    this.tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Abrir o hub', click: () => aoAbrir() },
      { type: 'separator' },
      ...linhas.map((l) => ({ label: l, enabled: false })),
      ...(linhas.length ? [{ type: 'separator' }] : []),
      { label: 'Avisos ligados', type: 'checkbox', checked: avisosLigados, click: (item) => aoAlternarAvisos(item.checked) },
      { label: 'Preferências…', click: () => aoConfigurar() },
      { type: 'separator' },
      { label: 'Sair do hub (para tudo)', click: () => aoSair() },
    ]));
  }

  // Balão da bandeja: reserva para quando a notificação do Windows não sai.
  balao(titulo, texto) {
    if (this.tray.isDestroyed()) return;
    try { this.tray.displayBalloon({ title: titulo, content: texto, iconType: 'info', respectQuietTime: true }); } catch { /* sem balão */ }
  }

  destruir() {
    try { this.tray.destroy(); } catch { /* já foi */ }
  }
}

// Notificação do Windows. Devolve como saiu ('windows' ou 'balão').
export function notificar({ titulo, texto, icone, aoClicar, bandeja }) {
  if (!Notification.isSupported()) {
    bandeja?.balao(titulo, texto);
    return 'balão';
  }
  const n = new Notification({ title: titulo, body: texto, icon: icone, silent: false });
  n.on('click', () => aoClicar?.());
  n.on('failed', () => bandeja?.balao(titulo, texto));
  n.show();
  return 'windows';
}
