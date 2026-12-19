// Recorte: processo principal do Electron
// - serve a interface (pasta app/) e os arquivos de mídia pelo protocolo app://
//   (mesma origem, então o canvas nunca fica "contaminado" e dá pra ler os pixels)
// - salva arquivos com a janela nativa do Windows
// - exporta vídeo com FFmpeg (H.264 MP4), recebendo os quadros do editor

const { app, BrowserWindow, protocol, ipcMain, dialog, shell, safeStorage } = require('electron');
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
  guardWindow(win);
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
  mov: [{ name: 'Vídeo QuickTime (ProRes)', extensions: ['mov'] }],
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

/* ---------- codificadores de placa de vídeo ---------- */
// Testa de verdade (codifica 5 quadros) cada codificador que o FFmpeg tem: ter na lista não garante placa e driver.
const GPU_ENC = [
  { id: 'nvenc', enc: 'h264_nvenc', hevc: 'hevc_nvenc', name: 'NVIDIA (NVENC)', pix: 'yuv420p' },
  { id: 'qsv', enc: 'h264_qsv', hevc: 'hevc_qsv', name: 'Intel (Quick Sync)', pix: 'nv12' },
  { id: 'amf', enc: 'h264_amf', hevc: 'hevc_amf', name: 'AMD (AMF)', pix: 'nv12' },
];
let encCache = null;
const runFF = (args, ms) => new Promise(res => {
  let out = '', done = false; const p = spawn(ffmpegPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  const t = setTimeout(() => { if (!done) { try { p.kill('SIGKILL'); } catch {} } }, ms);
  p.on('error', () => { done = true; clearTimeout(t); res({ code: -1, out }); });
  p.on('close', code => { done = true; clearTimeout(t); res({ code, out }); });
});
async function probeEncoders() {
  if (encCache) return encCache;
  const list = (await runFF(['-hide_banner', '-encoders'], 8000)).out, ok = [];
  for (const g of GPU_ENC) {
    if (!new RegExp(`\\s${g.enc}\\s`).test(list)) continue;
    const r = await runFF(['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=1280x720:r=30', '-frames:v', '5', '-c:v', g.enc, '-pix_fmt', g.pix, '-f', 'null', '-'], 10000);
    if (r.code !== 0) continue;
    let hevc = false; // HEVC na mesma placa (placas antigas só fazem H.264)
    if (new RegExp(`\\s${g.hevc}\\s`).test(list)) hevc = (await runFF(['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=1280x720:r=30', '-frames:v', '5', '-c:v', g.hevc, '-pix_fmt', g.pix, '-f', 'null', '-'], 10000)).code === 0;
    ok.push({ id: g.id, name: g.name, hevc });
  }
  return (encCache = ok);
}
ipcMain.handle('enc-probe', () => probeEncoders());
// argumentos do vídeo pra cada codificador (qualidade "crf" ou tamanho-alvo "vb", em kbps)
// Formatos de saída. alpha = sai com fundo transparente (os quadros já chegam em RGBA)
const FMT = {
  h264: { ext: 'mp4', gpu: true },
  hevc: { ext: 'mp4', gpu: true },
  prores: { ext: 'mov' },
  prores4444: { ext: 'mov', alpha: true },
  vp9a: { ext: 'webm', alpha: true }
};
const fmtOf = o => FMT[o.fmt] ? o.fmt : 'h264';
// a placa escolhida serve pra esse formato? (ProRes e VP9 são sempre no processador)
function gpuFor(o) {
  const f = fmtOf(o), g = GPU_ENC.find(x => x.id === o.enc);
  if (!g || !FMT[f].gpu) return null;
  if (f === 'hevc' && encCache && !encCache.some(x => x.id === g.id && x.hevc)) return null;
  return g;
}
function videoArgs(o) {
  const f = fmtOf(o);
  if (f === 'hevc') return hevcArgs(o);
  if (f === 'prores' || f === 'prores4444') { // 0 Proxy, 1 LT, 2 422, 3 HQ, 4 4444, 5 4444 XQ
    const q = o.crf ?? 18, prof = f === 'prores4444' ? (q <= 14 ? 5 : 4) : q >= 23 ? 1 : q >= 20 ? 2 : 3;
    return ['-c:v', 'prores_ks', '-profile:v', String(prof), '-vendor', 'apl0', '-pix_fmt', f === 'prores4444' ? 'yuva444p10le' : 'yuv422p10le', ...(f === 'prores4444' ? ['-alpha_bits', '16'] : [])];
  }
  if (f === 'vp9a') { // VP9 com canal alfa: o fundo transparente que navegador, OBS e editores entendem
    const cu = { veryfast: 5, medium: 3, slow: 1 }[o.preset] ?? 3;
    return ['-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-crf', String(Math.min(50, (o.crf ?? 18) + 12)), '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', String(cu), '-auto-alt-ref', '0'];
  }
  return h264Args(o);
}
// HEVC (H.265): mesma qualidade com ~metade do tamanho. tag hvc1 = abre no iPhone/Mac/QuickTime
function hevcArgs(o) {
  const g = gpuFor(o), crf = (o.crf ?? 18) + 4, vb = o.vb && Math.round(o.vb), mr = o.maxrate && Math.round(o.maxrate);
  const rate = v => ['-b:v', `${v}k`, '-maxrate', `${Math.round(v * 1.25)}k`, '-bufsize', `${Math.round(v * 2)}k`];
  const sp = { veryfast: 0, medium: 1, slow: 2 }[o.preset] ?? 1;
  let a;
  if (!g) {
    a = ['-c:v', 'libx265', '-preset', o.preset || 'medium', '-pix_fmt', 'yuv420p', '-x265-params', 'log-level=error'];
    if (vb) a.push(...rate(vb)); else { a.push('-crf', String(crf)); if (mr) a.push('-maxrate', `${mr}k`, '-bufsize', `${mr * 2}k`); }
  } else if (g.id === 'nvenc') {
    a = ['-c:v', 'hevc_nvenc', '-preset', ['p3', 'p5', 'p7'][sp], '-tune', 'hq', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-rc', 'vbr'];
    if (vb) a.push(...rate(vb)); else { a.push('-cq', String(crf + 1), '-b:v', '0'); if (mr) a.push('-maxrate', `${mr}k`, '-bufsize', `${mr * 2}k`); }
  } else if (g.id === 'qsv') {
    a = ['-c:v', 'hevc_qsv', '-preset', ['veryfast', 'medium', 'slow'][sp], '-profile:v', 'main', '-pix_fmt', 'nv12'];
    if (vb) a.push(...rate(vb)); else a.push('-global_quality', String(crf + 2));
  } else {
    a = ['-c:v', 'hevc_amf', '-quality', ['speed', 'balanced', 'quality'][sp], '-profile:v', 'main', '-pix_fmt', 'nv12'];
    if (vb) a.push('-rc', 'vbr_peak', ...rate(vb)); else { const q = String(crf + 2); a.push('-rc', 'cqp', '-qp_i', q, '-qp_p', q); }
  }
  return [...a, '-tag:v', 'hvc1'];
}
function h264Args(o) {
  const g = GPU_ENC.find(x => x.id === o.enc), crf = o.crf ?? 18, vb = o.vb && Math.round(o.vb), mr = o.maxrate && Math.round(o.maxrate);
  const rate = v => ['-b:v', `${v}k`, '-maxrate', `${Math.round(v * 1.25)}k`, '-bufsize', `${Math.round(v * 2)}k`];
  if (!g) { // processador (x264)
    const a = ['-c:v', 'libx264', '-preset', o.preset || 'medium', '-profile:v', 'high', '-pix_fmt', 'yuv420p'];
    if (vb) a.push(...rate(vb)); else { a.push('-crf', String(crf)); if (mr) a.push('-maxrate', `${mr}k`, '-bufsize', `${mr * 2}k`); }
    return a;
  }
  const sp = { veryfast: 0, medium: 1, slow: 2 }[o.preset] ?? 1;
  if (g.id === 'nvenc') {
    const a = ['-c:v', 'h264_nvenc', '-preset', ['p3', 'p5', 'p7'][sp], '-tune', 'hq', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-rc', 'vbr'];
    if (vb) a.push(...rate(vb)); else { a.push('-cq', String(crf + 1), '-b:v', '0'); if (mr) a.push('-maxrate', `${mr}k`, '-bufsize', `${mr * 2}k`); }
    return a;
  }
  if (g.id === 'qsv') {
    const a = ['-c:v', 'h264_qsv', '-preset', ['veryfast', 'medium', 'slow'][sp], '-profile:v', 'high', '-pix_fmt', 'nv12'];
    if (vb) a.push(...rate(vb)); else a.push('-global_quality', String(crf + 2));
    return a;
  }
  const a = ['-c:v', 'h264_amf', '-quality', ['speed', 'balanced', 'quality'][sp], '-profile:v', 'high', '-pix_fmt', 'nv12'];
  if (vb) a.push('-rc', 'vbr_peak', ...rate(vb)); else { const q = String(crf + 2); a.push('-rc', 'cqp', '-qp_i', q, '-qp_p', q, '-qp_b', q); }
  return a;
}

ipcMain.handle('export-begin', async (_e, o) => {
  let out = o.path; // na nova tentativa (placa falhou → processador) já vem o mesmo arquivo
  if (!out) {
    const ext = FMT[fmtOf(o)].ext;
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(defaultDir('mp4'), (o.name || 'meu-video') + '.' + ext), filters: FILTERS[ext] });
    if (r.canceled || !r.filePath) return null;
    out = r.filePath;
  }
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
  args.push(...videoArgs(o));
  const f = fmtOf(o);
  if (wav) { // ProRes leva áudio sem compressão (o que os editores esperam); WebM usa Opus
    if (f === 'prores' || f === 'prores4444') args.push('-c:a', 'pcm_s16le');
    else if (f === 'vp9a') args.push('-c:a', 'libopus', '-b:a', `${Math.max(128, o.ab || 160)}k`);
    else args.push('-c:a', 'aac', '-b:a', `${o.ab || 192}k`);
  }
  if (FMT[f].ext !== 'webm') args.push('-movflags', '+faststart');
  args.push(out);

  const proc = spawn(ffmpegPath, args, { stdio: ['pipe', 'ignore', 'pipe'] });
  const job = { proc, out, wav, err: '', closed: false, code: null };
  proc.stderr.on('data', d => { job.err = (job.err + d.toString()).slice(-4000); });
  job.done = new Promise(res => proc.on('close', code => { job.closed = true; job.code = code; res(code); }));
  proc.stdin.on('error', () => {});
  const id = ++jobN;
  jobs.set(id, job);
  return { id, path: out, enc: gpuFor(o) ? o.enc : 'cpu', fmt: f };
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

/* ---------- recuperação de projeto ---------- */
// Versões: uma cópia do projeto a cada poucos minutos, em <dados do app>/versoes/<id do projeto>/<hora>-<motivo>.json.
// Ficam fora do banco do editor, então sobrevivem se ele corromper ou for apagado.
const verRoot = () => path.join(app.getPath('userData'), 'versoes');
const okId = s => typeof s === 'string' && /^[a-z0-9]{4,24}$/i.test(s);
const verParse = f => { const m = /^(\d{13})-([a-z]{2,12})\.json$/.exec(f); return m ? { ts: +m[1], why: m[2], f } : null; };
async function verFiles(pid) {
  let l = []; try { l = await fs.promises.readdir(path.join(verRoot(), pid)); } catch { return []; }
  return l.map(verParse).filter(Boolean).sort((a, b) => b.ts - a.ts);
}
// guarda tudo das últimas 2 h, uma por hora nos últimos 2 dias, uma por dia até 30 dias; as guardadas à mão ficam (até 50)
function verThin(list, now = Date.now()) {
  const H = 36e5, D = 24 * H, keep = new Set(), seen = new Set(); let auto = 0, man = 0;
  for (const v of list) {
    if (v.why === 'manual') { if (++man <= 50) keep.add(v); continue; }
    const age = now - v.ts; let b;
    if (age < 2 * H) b = 'r' + v.ts; else if (age < 2 * D) b = 'h' + Math.floor(v.ts / H); else if (age < 30 * D) b = 'd' + Math.floor(v.ts / D); else continue;
    if (seen.has(b)) continue; seen.add(b); if (++auto <= 80) keep.add(v);
  }
  return list.filter(v => !keep.has(v));
}
ipcMain.handle('ver-put', async (_e, pid, ts, why, json) => {
  if (!okId(pid) || !/^[a-z]{2,12}$/.test(why) || typeof json !== 'string') return false;
  ts = Math.floor(+ts) || Date.now(); const dir = path.join(verRoot(), pid);
  await fs.promises.mkdir(dir, { recursive: true });
  const fp = path.join(dir, `${ts}-${why}.json`), tmp = fp + '.tmp';
  await fs.promises.writeFile(tmp, json); await fs.promises.rename(tmp, fp);
  for (const v of verThin(await verFiles(pid))) await fs.promises.rm(path.join(dir, v.f), { force: true });
  return true;
});
async function verMeta(pid, v) {
  try { const o = JSON.parse(await fs.promises.readFile(path.join(verRoot(), pid, v.f), 'utf8')); return { ts: v.ts, why: v.why, name: o.name, n: o.n, dur: o.dur, thumb: o.thumb }; } catch { return null; }
}
ipcMain.handle('ver-list', async (_e, pid) => {
  if (!okId(pid)) return []; const out = [];
  for (const v of await verFiles(pid)) { const m = await verMeta(pid, v); if (m) out.push(m); }
  return out;
});
ipcMain.handle('ver-get', async (_e, pid, ts) => {
  if (!okId(pid)) return null; const v = (await verFiles(pid)).find(x => x.ts === +ts); if (!v) return null;
  try { return JSON.parse(await fs.promises.readFile(path.join(verRoot(), pid, v.f), 'utf8')); } catch { return null; }
});
ipcMain.handle('ver-del', async (_e, pid) => { if (okId(pid)) await fs.promises.rm(path.join(verRoot(), pid), { recursive: true, force: true }); return true; });
// todos os projetos que têm cópia no disco (pra achar os que sumiram do editor)
ipcMain.handle('ver-projects', async () => {
  let ds = []; try { ds = await fs.promises.readdir(verRoot()); } catch { return []; }
  const out = [];
  for (const pid of ds) { if (!okId(pid)) continue; const l = await verFiles(pid); if (!l.length) continue; const m = await verMeta(pid, l[0]); if (m) out.push({ pid, count: l.length, ...m }); }
  return out;
});

// Achar mídias que mudaram de lugar: procura pelo nome do arquivo dentro de uma pasta (e subpastas)
ipcMain.handle('pick-dir', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Onde estão os arquivos?', properties: ['openDirectory'] });
  return r.canceled ? null : r.filePaths[0] || null;
});
const SKIP_DIRS = new Set(['node_modules', '.git', '$recycle.bin', 'system volume information', 'windows', 'appdata', 'program files', 'program files (x86)']);
ipcMain.handle('find-media', async (_e, dir, wants) => {
  if (typeof dir !== 'string' || !Array.isArray(wants)) return {};
  const byName = new Map();
  for (const w of wants.slice(0, 500)) { const k = String(w.name || '').toLowerCase(); if (!k) continue; if (!byName.has(k)) byName.set(k, []); byName.get(k).push(w); }
  const hits = {}, t0 = Date.now(); let seen = 0;
  async function walk(d, depth) {
    if (depth > 8 || seen > 300000 || Date.now() - t0 > 25000) return;
    let ents; try { ents = await fs.promises.readdir(d, { withFileTypes: true }); } catch { return; }
    for (const en of ents) {
      seen++; const fp = path.join(d, en.name);
      if (en.isDirectory()) { if (!SKIP_DIRS.has(en.name.toLowerCase()) && !en.name.startsWith('.')) await walk(fp, depth + 1); continue; }
      const ws = en.isFile() && byName.get(en.name.toLowerCase()); if (!ws) continue;
      let size = -1; try { size = (await fs.promises.stat(fp)).size; } catch {}
      for (const w of ws) { const exact = !w.size || w.size === size; const cur = hits[w.id]; if (!cur || (exact && !cur.exact)) hits[w.id] = { path: fp, exact }; }
    }
  }
  await walk(dir, 0);
  const out = {}; for (const id in hits) out[id] = hits[id].path; return out;
});

// Antes de fechar, a janela salva o que falta; se ela travar ou cair, recarrega sozinha
function guardWindow(w) {
  let flushed = false, asking = false; const crashes = [];
  w.on('close', e => {
    if (flushed || w.webContents.isCrashed()) return;
    e.preventDefault();
    const done = () => { if (flushed) return; flushed = true; clearTimeout(to); ipcMain.removeListener('flushed', onF); if (!w.isDestroyed()) w.close(); };
    const onF = ev => { if (ev.sender === w.webContents) done(); };
    ipcMain.on('flushed', onF); const to = setTimeout(done, 3000);
    try { w.webContents.send('flush'); } catch { done(); }
  });
  w.webContents.on('render-process-gone', (_e, d) => {
    if (d.reason === 'clean-exit' || flushed || w.isDestroyed()) return;
    const now = Date.now(); crashes.push(now); while (crashes.length && now - crashes[0] > 60000) crashes.shift();
    if (crashes.length > 3) { dialog.showMessageBox(w, { type: 'error', title: 'Recorte', message: 'O editor caiu várias vezes seguidas.', detail: 'Seu projeto está salvo. Feche e abra o Recorte de novo; se continuar, abra uma versão anterior em Projetos → Versões.' }); return; }
    setTimeout(() => { if (!w.isDestroyed()) w.reload(); }, 500);
  });
  w.on('unresponsive', async () => {
    if (asking || w.isDestroyed()) return; asking = true;
    const r = await dialog.showMessageBox(w, { type: 'warning', title: 'Recorte', buttons: ['Esperar', 'Recarregar o editor'], defaultId: 0, cancelId: 0, message: 'O Recorte parou de responder.', detail: 'Se for uma tarefa pesada (exportar, rastrear, legendar), espere mais um pouco. Recarregando, você volta pro último salvamento automático, com no máximo alguns segundos perdidos.' });
    asking = false;
    if (r.response === 1 && !w.isDestroyed()) { try { w.webContents.forcefullyCrashRenderer(); } catch { w.reload(); } }
  });
  w.on('responsive', () => { asking = false; });
}

/* ---------- IA (Gemini) ----------
   Cada pessoa usa a PRÓPRIA chave (Google AI Studio). Ela fica criptografada pelo Windows (safeStorage)
   em <dados do app>/ia.json e nunca vai pra interface, pro projeto ou pro GitHub: as chamadas saem daqui. */
const AI_BASE = process.env.RECORTE_AI_BASE || 'https://generativelanguage.googleapis.com';
const aiFile = () => path.join(app.getPath('userData'), 'ia.json');
let aiCfg = null; // { key, model, models, enc }
function aiLoad() {
  if (aiCfg) return aiCfg;
  aiCfg = {};
  try {
    const o = JSON.parse(fs.readFileSync(aiFile(), 'utf8'));
    let key = '';
    if (o.k) key = o.enc && safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(Buffer.from(o.k, 'base64')) : Buffer.from(o.k, 'base64').toString('utf8');
    aiCfg = { key, model: o.model || '', models: o.models || [], enc: !!o.enc };
  } catch {}
  return aiCfg;
}
function aiSave(c) {
  const enc = safeStorage.isEncryptionAvailable();
  const k = c.key ? (enc ? safeStorage.encryptString(c.key) : Buffer.from(c.key, 'utf8')).toString('base64') : '';
  fs.mkdirSync(path.dirname(aiFile()), { recursive: true });
  fs.writeFileSync(aiFile(), JSON.stringify({ k, enc, model: c.model || '', models: c.models || [] }));
  aiCfg = { ...c, enc };
}
async function aiHttp(url, key, body, ms = 120000) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, signal: ac.signal });
    let j = null; try { j = await r.json(); } catch {}
    return { status: r.status, j };
  } catch (e) { return { status: 0, j: null, err: e.name === 'AbortError' ? 'timeout' : String(e.message || e) }; }
  finally { clearTimeout(to); }
}
function aiErr(r) {
  const m = r.j?.error?.message || '', st = r.j?.error?.status || '';
  if (r.status === 0) return r.err === 'timeout' ? 'O Gemini demorou demais pra responder. Tenta de novo.' : 'Sem conexão com o Gemini. Confira a internet.';
  if (r.status === 400 && /api key|API_KEY/i.test(m + st)) return 'Essa chave não foi aceita. Confira se copiou ela inteira.';
  if (r.status === 401 || r.status === 403) return /location|region|country/i.test(m) ? 'O Gemini não está liberado na sua região.' : 'A chave não tem permissão pra usar o Gemini.';
  if (r.status === 429) return 'O limite grátis do Gemini acabou por agora. Espera um pouco (ou até amanhã) e tenta de novo.';
  if (r.status >= 500) return 'O Gemini está fora do ar ou sobrecarregado. Tenta de novo daqui a pouco.';
  return 'O Gemini respondeu com erro' + (m ? ': ' + m.slice(0, 200) : ` (${r.status}).`);
}
// pega os modelos da chave e escolhe o Flash estável mais novo (os nomes mudam com o tempo)
const vnum = n => (n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1] * 1;
async function aiModels(key) {
  const out = []; let tok = '';
  for (let i = 0; i < 5; i++) {
    const r = await aiHttp(`${AI_BASE}/v1beta/models?pageSize=200${tok ? '&pageToken=' + encodeURIComponent(tok) : ''}`, key, null, 20000);
    if (r.status !== 200) return { err: aiErr(r) };
    for (const m of r.j.models || []) {
      const id = String(m.name || '').replace(/^models\//, '');
      if (!/^gemini-/.test(id) || !(m.supportedGenerationMethods || []).includes('generateContent')) continue;
      if (/image|tts|live|audio|embedding|robotics|computer|exp/i.test(id)) continue;
      out.push({ id, name: m.displayName || id });
    }
    tok = r.j.nextPageToken; if (!tok) break;
  }
  return { models: out };
}
function aiPick(models) {
  const ids = models.map(m => m.id);
  const stable = ids.filter(x => /^gemini-\d+(\.\d+)?-flash$/.test(x)).sort((a, b) => vnum(b) - vnum(a));
  return stable[0] || (ids.includes('gemini-flash-latest') && 'gemini-flash-latest') || ids.find(x => /flash/.test(x) && !/preview/.test(x)) || ids.find(x => /flash/.test(x)) || ids[0] || '';
}
ipcMain.handle('ai-status', () => { const c = aiLoad(); return { has: !!c.key, model: c.model || '', models: c.models || [], tail: c.key ? c.key.slice(-4) : '', enc: c.key ? c.enc : safeStorage.isEncryptionAvailable() }; });
ipcMain.handle('ai-set-key', async (_e, key) => {
  key = String(key || '').trim();
  if (!/^[A-Za-z0-9_\-.]{20,200}$/.test(key)) return { ok: false, err: 'Isso não parece uma chave do Gemini. Ela é um texto comprido, geralmente começando com "AIza".' };
  const r = await aiModels(key); if (r.err) return { ok: false, err: r.err };
  const model = aiPick(r.models); if (!model) return { ok: false, err: 'A chave funcionou, mas não achei nenhum modelo Gemini disponível nela.' };
  aiSave({ key, model, models: r.models });
  return { ok: true, model, models: r.models, enc: aiCfg.enc };
});
ipcMain.handle('ai-set-model', (_e, m) => { const c = aiLoad(); if (!c.key || !(c.models || []).some(x => x.id === m)) return false; aiSave({ ...c, model: m }); return true; });
ipcMain.handle('ai-clear', () => { try { fs.rmSync(aiFile(), { force: true }); } catch {} aiCfg = {}; return true; });
// o jeito de pedir JSON mudou entre versões da API: tenta o atual, depois o antigo, depois só texto
let aiJsonMode = 0;
const JSON_MODES = [g => ({ ...g, responseFormat: { text: { mimeType: 'application/json' } } }), g => ({ ...g, responseMimeType: 'application/json' }), g => g];
ipcMain.handle('ai-gen', async (_e, o) => {
  const c = aiLoad(); if (!c.key) return { ok: false, err: 'Coloque sua chave do Gemini primeiro.', nokey: true };
  const model = c.model || 'gemini-flash-latest';
  const hist = (Array.isArray(o.history) ? o.history : []).slice(-12).map(h => ({ role: h.role === 'model' ? 'model' : 'user', parts: [{ text: String(h.text || '').slice(0, 20000) }] }));
  const base = { contents: [...hist, { role: 'user', parts: [{ text: String(o.prompt || '').slice(0, 900000) }] }] };
  if (o.system) base.systemInstruction = { parts: [{ text: String(o.system) }] };
  const gc = { temperature: o.temp ?? 0.4 };
  for (let tries = 0; tries < 6; tries++) {
    const mode = o.json ? aiJsonMode : 2;
    const r = await aiHttp(`${AI_BASE}/v1beta/models/${encodeURIComponent(model)}:generateContent`, c.key, { ...base, generationConfig: JSON_MODES[mode](gc) });
    if (r.status === 400 && o.json && mode < 2 && /unknown name|invalid json payload|responseFormat|responseMimeType|cannot find field/i.test(r.j?.error?.message || '')) { aiJsonMode = mode + 1; continue; }
    if ((r.status === 429 || r.status === 503) && tries < 2) { await new Promise(z => setTimeout(z, 4000 * (tries + 1))); continue; }
    if (r.status === 404) return { ok: false, err: `O modelo ${model} não está mais disponível. Escolha outro em IA → Chave e modelo.` };
    if (r.status !== 200) return { ok: false, err: aiErr(r) };
    const cand = r.j?.candidates?.[0];
    const text = (cand?.content?.parts || []).filter(p => !p.thought && typeof p.text === 'string').map(p => p.text).join('');
    if (!text) return { ok: false, err: cand?.finishReason === 'SAFETY' || r.j?.promptFeedback?.blockReason ? 'O Gemini se recusou a responder sobre esse conteúdo.' : 'O Gemini voltou sem resposta. Tenta de novo.' };
    return { ok: true, text, model, cut: cand?.finishReason === 'MAX_TOKENS' };
  }
  return { ok: false, err: 'Não consegui falar com o Gemini. Tenta de novo.' };
});
