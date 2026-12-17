// Recorte: legenda automática (Whisper rodando no próprio PC)
// Roda num Worker pra não travar o editor. O modelo é baixado do Hugging Face
// na primeira vez e fica guardado; depois funciona sem internet.

import { pipeline, env } from './vendor/transformers/transformers.min.js';

env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = new URL('./vendor/transformers/', import.meta.url).href;
if (self.crossOriginIsolated) env.backends.onnx.wasm.numThreads = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1));

const MODELS = {
  base: 'onnx-community/whisper-base',
  small: 'onnx-community/whisper-small',
  turbo: 'onnx-community/whisper-large-v3-turbo'
};

let pipe = null, loaded = '';

async function gpuInfo() {
  try {
    if (!navigator.gpu) return null;
    const a = await navigator.gpu.requestAdapter();
    return a ? { f16: a.features.has('shader-f16') } : null;
  } catch { return null; }
}

async function load(model) {
  const gpu = await gpuInfo();
  let device = gpu ? 'webgpu' : 'wasm';
  if (model === 'turbo' && !(gpu && gpu.f16)) {
    model = 'small';
    postMessage({ type: 'note', text: 'O modelo Máximo precisa de placa de vídeo com suporte a WebGPU. Usando o Equilibrado.' });
  }
  const key = model + '|' + device;
  if (pipe && loaded === key) return { device, model };
  if (pipe && pipe.dispose) { try { await pipe.dispose(); } catch {} }
  pipe = null;
  const dtype = device === 'webgpu'
    ? (model === 'turbo' ? { encoder_model: 'fp16', decoder_model_merged: 'q4' } : { encoder_model: 'fp32', decoder_model_merged: 'q4' })
    : 'q8';
  const files = {};
  pipe = await pipeline('automatic-speech-recognition', MODELS[model], {
    device, dtype,
    progress_callback: p => {
      if (p.status === 'progress' && p.total) {
        files[p.file] = [p.loaded, p.total];
        let a = 0, b = 0; for (const [x, y] of Object.values(files)) { a += x; b += y; }
        postMessage({ type: 'download', loaded: a, total: b });
      }
    }
  });
  loaded = key;
  return { device, model };
}

self.onmessage = async e => {
  const { cmd, id } = e.data;
  try {
    if (cmd === 'load') {
      const r = await load(e.data.model);
      postMessage({ type: 'loaded', id, ...r });
    } else if (cmd === 'chunk') {
      const opts = { task: 'transcribe', return_timestamps: true };
      if (e.data.lang && e.data.lang !== 'auto') opts.language = e.data.lang;
      const out = await pipe(e.data.audio, opts);
      postMessage({ type: 'chunk', id, text: out.text, chunks: out.chunks || [] });
    }
  } catch (err) {
    postMessage({ type: 'error', id, message: String(err && err.message || err) });
  }
};
