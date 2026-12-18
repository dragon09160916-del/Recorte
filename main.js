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

// Abrir projeto .recorte com dois cliques: uma janela só; se o Recorte já estiver aberto, o projeto vai pra ela
const recArg = argv => argv.slice(1).find(a => /\.recorte$/i.test(a) && fs.existsSync(a)) || null;
let pendingOpen = recArg(process.argv);
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', (_e, argv) => {
  const fp = recArg(argv);
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); if (fp) win.webContents.send('open-file', fp); }
});
ipcMain.handle('app-version', () => app.getVersion());

/* ---------- atualização automática (GitHub Releases) ---------- */
// Só no Recorte instalado (no "npm start" não faz sentido atualizar). Procura a release mais nova em
// github.com/dragon09160916-del/recorde, baixa só o que mudou (blockmap) e instala ao reiniciar.
let updater = null;
const updTest = !!process.env.RECORTE_UPDATE_TEST; // usado só nos testes
const canUpdate = () => (app.isPackaged && process.platform === 'win32') || updTest;
function getUpdater() {
  if (updater !== null) return updater;
  try { updater = require('electron-updater').autoUpdater; } catch { updater = false; return false; }
  updater.autoDownload = false; updater.autoInstallOnAppQuit = true; updater.logger = null;
  // o endereço vai fixo aqui (além do app-update.yml que o instalador grava), pra não depender daquele arquivo
  if (updTest) updater.forceDevUpdateConfig = true;
  updater.setFeedURL({ provider: 'github', owner: 'dragon09160916-del', repo: 'recorde', releaseType: 'release' });
  const send = (ev, d) => { try { if (win && !win.isDestroyed()) win.webContents.send('upd', ev, d || {}); } catch {} };
  const notes = n => typeof n === 'string' ? n : Array.isArray(n) ? n.map(x => x.note || '').join('\n') : '';
  updater.on('update-available', i => send('available', { version: i.version, notes: notes(i.releaseNotes) }));
  updater.on('update-not-available', i => send('none', { version: i.version }));
  updater.on('download-progress', p => send('progress', { p: (p.percent || 0) / 100 }));
  updater.on('update-downloaded', i => send('ready', { version: i.version }));
  updater.on('error', er => send('error', { msg: String((er && er.message) || er).split('\n')[0] }));
  return updater;
}
ipcMain.handle('upd-check', async () => {
  if (!canUpdate()) return { ok: false, err: 'dev' };
  const u = getUpdater(); if (!u) return { ok: false, err: 'O módulo de atualização não está instalado.' };
  try { const r = await u.checkForUpdates(); return { ok: true, version: r && r.updateInfo ? r.updateInfo.version : null, current: app.getVersion() }; }
  catch (er) { return { ok: false, err: String(er.message || er).split('\n')[0] }; }
});
ipcMain.handle('upd-download', async () => { const u = getUpdater(); if (!u) return false; try { await u.downloadUpdate(); return true; } catch { return false; } });
ipcMain.handle('upd-install', () => { const u = getUpdater(); if (u) setImmediate(() => u.quitAndInstall(false, true)); return true; });
ipcMain.handle('take-open-file', () => { const p = pendingOpen; pendingOpen = null; return p; });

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

/* ---------- prévia leve (proxy) ---------- */
// Cria uma cópia pequena e fácil de decodificar do vídeo, só pra editar.
// A exportação sempre usa o arquivo original.
const crypto = require('crypto');
const proxyDir = () => path.join(app.getPath('userData'), 'proxies');
const proxies = new Map();
function proxyName(src, h) {
  const st = fs.statSync(src);
  return crypto.createHash('sha1').update(`${src}|${st.size}|${st.mtimeMs}|${h}`).digest('hex').slice(0, 20) + '.mp4';
}
ipcMain.handle('proxy-make', async (e, id, src, h = 540) => {
  try {
    if (!src || !fs.existsSync(src)) return { ok: false, err: 'arquivo original não encontrado' };
    await fs.promises.mkdir(proxyDir(), { recursive: true });
    const out = path.join(proxyDir(), proxyName(src, h));
    if (fs.existsSync(out) && fs.statSync(out).size > 0) return { ok: true, path: out, cached: true };
    const tmp = out + '.part.mp4';
    const sc = `scale='if(gt(iw,ih),-2,${h})':'if(gt(iw,ih),${h},-2)'`;
    const args = ['-y', '-hide_banner', '-nostats', '-progress', 'pipe:1', '-i', src, '-map', '0:v:0', '-map', '0:a:0?',
      '-vf', sc, '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'fastdecode', '-crf', '26', '-g', '12', '-bf', '0', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', tmp];
    const proc = spawn(ffmpegPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    proxies.set(id, proc);
    let dur = 0, err = '', last = 0;
    proc.stderr.on('data', d => {
      const t = d.toString(); err = (err + t).slice(-3000);
      const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(t); if (m && !dur) dur = +m[1] * 3600 + +m[2] * 60 + +m[3];
    });
    proc.stdout.on('data', d => {
      const m = /out_time_us=(\d+)/.exec(d.toString()); if (!m || !dur) return;
      const p = Math.min(.99, +m[1] / 1e6 / dur), now = Date.now();
      if (now - last > 250) { last = now; try { e.sender.send('proxy-progress', id, p); } catch {} }
    });
    const code = await new Promise(res => proc.on('close', res));
    proxies.delete(id);
    if (code !== 0) { fs.promises.rm(tmp, { force: true }).catch(() => {}); return { ok: false, err: code === null ? 'cancelado' : (err.trim().split('\n').pop() || 'erro no FFmpeg') }; }
    await fs.promises.rename(tmp, out);
    return { ok: true, path: out };
  } catch (er) { return { ok: false, err: String(er.message || er) }; }
});
ipcMain.handle('proxy-cancel', (_e, id) => { const p = proxies.get(id); if (p) p.kill('SIGKILL'); });
ipcMain.handle('proxy-size', async () => {
  try { let n = 0, b = 0; for (const f of await fs.promises.readdir(proxyDir())) { if (!f.endsWith('.mp4')) continue; n++; b += (await fs.promises.stat(path.join(proxyDir(), f))).size; } return { n, b }; }
  catch { return { n: 0, b: 0 }; }
});
ipcMain.handle('proxy-clear', async () => {
  for (const p of proxies.values()) p.kill('SIGKILL');
  await fs.promises.rm(proxyDir(), { recursive: true, force: true }).catch(() => {}); return true;
});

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
  args.push('-c:v', 'libx264', '-preset', o.preset || 'medium', '-profile:v', 'high', '-pix_fmt', 'yuv420p');
  if (o.vb) args.push('-b:v', `${Math.round(o.vb)}k`, '-maxrate', `${Math.round(o.vb * 1.25)}k`, '-bufsize', `${Math.round(o.vb * 2)}k`); // tamanho-alvo (WhatsApp, Discord)
  else { args.push('-crf', String(o.crf ?? 18)); if (o.maxrate) args.push('-maxrate', `${Math.round(o.maxrate)}k`, '-bufsize', `${Math.round(o.maxrate * 2)}k`); }
  if (wav) args.push('-c:a', 'aac', '-b:a', `${o.ab || 192}k`);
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
  let size = 0; try { size = fs.statSync(job.out).size; } catch {}
  return { ok: code === 0, path: job.out, err: job.err, size };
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
