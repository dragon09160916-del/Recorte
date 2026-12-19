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
  encProbe: () => ipcRenderer.invoke('enc-probe'),
  exportCancel: id => ipcRenderer.invoke('export-cancel', id),
  // prévia leve (proxy)
  proxyMake: (id, src, h) => ipcRenderer.invoke('proxy-make', id, src, h),
  proxyCancel: id => ipcRenderer.invoke('proxy-cancel', id),
  proxySize: () => ipcRenderer.invoke('proxy-size'),
  proxyClear: () => ipcRenderer.invoke('proxy-clear'),
  onProxyProgress: cb => ipcRenderer.on('proxy-progress', (_e, id, p) => cb(id, p)),
  // projeto aberto com dois cliques no Windows
  appVersion: () => ipcRenderer.invoke('app-version'),
  // atualização automática
  updCheck: () => ipcRenderer.invoke('upd-check'),
  updDownload: () => ipcRenderer.invoke('upd-download'),
  updInstall: () => ipcRenderer.invoke('upd-install'),
  onUpd: cb => ipcRenderer.on('upd', (_e, ev, d) => cb(ev, d)),
  // recuperação de projeto
  verPut: (pid, ts, why, json) => ipcRenderer.invoke('ver-put', pid, ts, why, json),
  verList: pid => ipcRenderer.invoke('ver-list', pid),
  verGet: (pid, ts) => ipcRenderer.invoke('ver-get', pid, ts),
  verDel: pid => ipcRenderer.invoke('ver-del', pid),
  verProjects: () => ipcRenderer.invoke('ver-projects'),
  pickDir: () => ipcRenderer.invoke('pick-dir'),
  findMedia: (dir, wants) => ipcRenderer.invoke('find-media', dir, wants),
  // antes de fechar: a interface salva e avisa que terminou
  onFlush: cb => ipcRenderer.on('flush', async () => { try { await cb(); } catch {} ipcRenderer.send('flushed'); }),
  // IA (Gemini): a chave nunca vem pra cá; só o status e as respostas
  aiStatus: () => ipcRenderer.invoke('ai-status'),
  aiSetKey: k => ipcRenderer.invoke('ai-set-key', k),
  aiSetModel: m => ipcRenderer.invoke('ai-set-model', m),
  aiClear: () => ipcRenderer.invoke('ai-clear'),
  aiGen: o => ipcRenderer.invoke('ai-gen', o),
  takeOpenFile: () => ipcRenderer.invoke('take-open-file'),
  onOpenFile: cb => ipcRenderer.on('open-file', (_e, p) => cb(p))
});
