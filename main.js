// Recorte: processo principal do Electron
// - serve a interface (pasta app/) e os arquivos de mídia pelo protocolo app://
//   (mesma origem, então o canvas nunca fica "contaminado" e dá pra ler os pixels)
// - salva arquivos com a janela nativa do Windows
// - exporta vídeo com FFmpeg (H.264 MP4), recebendo os quadros do editor

const { app, BrowserWindow, protocol, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const { Readable } = require('stream');

let ffmpegPath = require('ffmpeg-static');
if (app.isPackaged) ffmpegPath = ffmpegPath.replace('app.asar', 'app.asar.unpacked');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
]);

const APP_DIR = path.join(__dirname, 'app');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mkv': 'video/x-matroska', '.ogv': 'video/ogg',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.opus': 'audio/ogg',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.wasm': 'application/wasm', '.bin': 'application/octet-stream',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2'
};

// Isolamento de origem: libera SharedArrayBuffer, que deixa a legenda automática usar vários núcleos
const ISO = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless', 'Cross-Origin-Resource-Policy': 'same-origin' };

// Entrega um arquivo, com suporte a "Range" (necessário pra avançar/voltar em vídeos)
function serveFile(fp, req) {
  const st = fs.statSync(fp);
  const type = MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream';
  const range = req.headers.get('range');
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
    let start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : st.size - 1;
    if (!m[1] && m[2]) { start = Math.max(0, st.size - +m[2]); end = st.size - 1; }
    end = Math.min(end, st.size - 1);
    if (start > end || start >= st.size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${st.size}` } });
    return new Response(Readable.toWeb(fs.createReadStream(fp, { start, end })), {
      status: 206,
      headers: { ...ISO, 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' }
    });
  }
  return new Response(Readable.toWeb(fs.createReadStream(fp)), {
    status: 200, headers: { ...ISO, 'Content-Type': type, 'Content-Length': String(st.size), 'Accept-Ranges': 'bytes' }
  });
}

function handleApp(req) {
  try {
    const u = new URL(req.url);
    if (u.pathname === '/media') {
      const p = u.searchParams.get('p');
      if (!p || !fs.existsSync(p) || !fs.statSync(p).isFile()) return new Response('Arquivo não encontrado', { status: 404 });
      return serveFile(p, req);
    }
    let rel = decodeURIComponent(u.pathname);
    if (!rel || rel === '/') rel = '/index.html';
    const fp = path.normalize(path.join(APP_DIR, rel));
    if (!fp.startsWith(APP_DIR)) return new Response('Proibido', { status: 403 });
    if (!fs.existsSync(fp)) return new Response('Não encontrado', { status: 404 });
    return serveFile(fp, req);
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
}

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1500, height: 950, minWidth: 1000, minHeight: 650,
    backgroundColor: '#0f1013', title: 'Recorte', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.loadURL('app://recorte/index.html');
  // links externos abrem no navegador
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  // F12 abre as ferramentas de desenvolvedor
  win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F12') win.webContents.toggleDevTools(); });
}

app.whenReady().then(() => {
  protocol.handle('app', handleApp);
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

/* ---------- arquivos ---------- */
const FILTERS = {
  mp4: [{ name: 'Vídeo MP4', extensions: ['mp4'] }],
  webm: [{ name: 'Vídeo WebM', extensions: ['webm'] }],
  srt: [{ name: 'Legenda SRT', extensions: ['srt'] }],
  recorte: [{ name: 'Projeto Recorte', extensions: ['recorte'] }]
};
function defaultDir(ext) {
  return app.getPath(ext === 'mp4' || ext === 'webm' ? 'videos' : 'documents');
}

ipcMain.handle('exists', (_e, p) => { try { return !!p && fs.existsSync(p); } catch { return false; } });

ipcMain.handle('save-file', async (_e, name, data) => {
  const ext = path.extname(name).slice(1).toLowerCase();
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(defaultDir(ext), name), filters: FILTERS[ext] || [] });
  if (r.canceled || !r.filePath) return null;
  await fs.promises.writeFile(r.filePath, Buffer.from(data));
  return r.filePath;
});

ipcMain.handle('show-in-folder', (_e, p) => { if (p) shell.showItemInFolder(p); });

/* ---------- exportação com FFmpeg ---------- */
const jobs = new Map();
let jobN = 0;

ipcMain.handle('export-begin', async (_e, o) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(defaultDir('mp4'), (o.name || 'meu-video') + '.mp4'), filters: FILTERS.mp4 });
  if (r.canceled || !r.filePath) return null;
  const out = r.filePath;
  let wav = null;
  if (o.audio) {
    wav = path.join(os.tmpdir(), `recorte-audio-${Date.now()}.wav`);
    await fs.promises.writeFile(wav, Buffer.from(o.audio));
  }
  const args = ['-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${o.w}x${o.h}`, '-r', String(o.fps), '-i', 'pipe:0'];
  if (wav) args.push('-i', wav);
  args.push('-map', '0:v');
  if (wav) args.push('-map', '1:a');
  args.push('-c:v', 'libx264', '-preset', o.preset || 'medium', '-crf', String(o.crf ?? 18), '-pix_fmt', 'yuv420p');
  if (wav) args.push('-c:a', 'aac', '-b:a', '192k');
  args.push('-movflags', '+faststart', out);

  const proc = spawn(ffmpegPath, args, { stdio: ['pipe', 'ignore', 'pipe'] });
  const job = { proc, out, wav, err: '', closed: false, code: null };
  proc.stderr.on('data', d => { job.err = (job.err + d.toString()).slice(-4000); });
  job.done = new Promise(res => proc.on('close', code => { job.closed = true; job.code = code; res(code); }));
  proc.stdin.on('error', () => {});
  const id = ++jobN;
  jobs.set(id, job);
  return { id, path: out };
});

ipcMain.handle('export-frame', async (_e, id, buf) => {
  const job = jobs.get(id);
  if (!job || job.closed) return { ok: false, err: job ? job.err : 'exportação não encontrada' };
  const ok = job.proc.stdin.write(Buffer.from(buf));
  if (!ok) await new Promise(r => job.proc.stdin.once('drain', r));
  return { ok: true };
});

ipcMain.handle('export-end', async (_e, id) => {
  const job = jobs.get(id);
  if (!job) return { ok: false, err: 'exportação não encontrada' };
  job.proc.stdin.end();
  const code = await job.done;
  jobs.delete(id);
  if (job.wav) fs.promises.unlink(job.wav).catch(() => {});
  return { ok: code === 0, path: job.out, err: job.err };
});

ipcMain.handle('export-cancel', async (_e, id) => {
  const job = jobs.get(id);
  if (!job) return;
  try { job.proc.stdin.destroy(); job.proc.kill(); } catch {}
  await job.done;
  jobs.delete(id);
  if (job.wav) fs.promises.unlink(job.wav).catch(() => {});
  fs.promises.unlink(job.out).catch(() => {});
});
