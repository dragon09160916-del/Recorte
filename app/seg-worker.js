// Recorte: remoção de fundo com IA (MODNet, recorte de pessoas)
// Recebe quadros do vídeo e devolve a máscara (0 = fundo, 255 = pessoa).
// O modelo (~25 MB) é baixado do Hugging Face na primeira vez e fica guardado.

import { AutoModel, AutoProcessor, RawImage, env } from './vendor/transformers/transformers.min.js';

env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/transformers/', import.meta.url).href;
if (self.crossOriginIsolated) env.backends.onnx.wasm.numThreads = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1));

const MODEL = 'Xenova/modnet';
let model = null, processor = null, device = 'wasm', fake = false;

async function load(opts) {
  if (opts.fake) { fake = true; return { device: 'teste' }; }
  if (model) return { device };
  try { if (navigator.gpu && await navigator.gpu.requestAdapter()) device = 'webgpu'; } catch {}
  const files = {};
  const progress_callback = p => {
    if (p.status === 'progress' && p.total) {
      files[p.file] = [p.loaded, p.total];
      let a = 0, b = 0; for (const [x, y] of Object.values(files)) { a += x; b += y; }
      postMessage({ type: 'download', loaded: a, total: b });
    }
  };
  processor = await AutoProcessor.from_pretrained(MODEL, { progress_callback });
  try {
    model = await AutoModel.from_pretrained(MODEL, { device, dtype: 'fp32', progress_callback });
  } catch (e) {
    if (device !== 'webgpu') throw e;
    device = 'wasm';
    model = await AutoModel.from_pretrained(MODEL, { device, dtype: 'fp32', progress_callback });
  }
  return { device };
}

// modo de teste (sem modelo): uma elipse no centro, pra conferir o resto do sistema
function fakeMask(w, h) {
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x - w / 2) / (w * 0.22), dy = (y - h * 0.55) / (h * 0.42), d = dx * dx + dy * dy;
    m[y * w + x] = d < 0.8 ? 255 : d < 1 ? Math.round((1 - d) / 0.2 * 255) : 0;
  }
  return m;
}

self.onmessage = async e => {
  const { cmd, id } = e.data;
  try {
    if (cmd === 'load') {
      postMessage({ type: 'loaded', id, ...(await load(e.data)) });
    } else if (cmd === 'frame') {
      const { data, w, h, ow, oh } = e.data;
      let mask;
      if (fake) mask = fakeMask(ow, oh);
      else {
        const img = new RawImage(data, w, h, 4);
        const { pixel_values } = await processor(img);
        const { output } = await model({ input: pixel_values });
        const m = await RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(ow, oh);
        mask = m.channels === 1 ? new Uint8Array(m.data) : new Uint8Array(ow * oh).map((_, i) => m.data[i * m.channels]);
      }
      postMessage({ type: 'mask', id, mask }, [mask.buffer]);
    }
  } catch (err) {
    postMessage({ type: 'error', id, message: String(err && err.message || err) });
  }
};
