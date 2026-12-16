// Ponte segura entre a interface (app/index.html) e o Electron.
// A interface só enxerga o que está aqui em window.native.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('native', {
  platform: process.platform,
  // caminho real de um arquivo escolhido ou arrastado
  pathFor: f => { try { return webUtils.getPathForFile(f) || ''; } catch { return ''; } },
  // endereço pra tocar um arquivo do disco dentro do editor
  mediaUrl: p => 'app://recorte/media?p=' + encodeURIComponent(p),
  exists: p => ipcRenderer.invoke('exists', p),
  saveFile: (name, data) => ipcRenderer.invoke('save-file', name, data),
  showInFolder: p => ipcRenderer.invoke('show-in-folder', p),
  exportBegin: o => ipcRenderer.invoke('export-begin', o),
  exportFrame: (id, buf) => ipcRenderer.invoke('export-frame', id, buf),
  exportEnd: id => ipcRenderer.invoke('export-end', id),
  exportCancel: id => ipcRenderer.invoke('export-cancel', id)
});
