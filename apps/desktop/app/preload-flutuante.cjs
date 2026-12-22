// Ponte do relatório flutuante: só recebe os números e pede para abrir uma tela do hub, mudar o modo ou fechar.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('flutuante', {
  aoDados: (fn) => ipcRenderer.on('flutuante:dados', (_e, d) => fn(d)),
  abrir: (alvo) => ipcRenderer.send('flutuante:abrir', alvo),
  modo: (m) => ipcRenderer.send('flutuante:modo', m),
  fechar: () => ipcRenderer.send('flutuante:fechar'),
});
