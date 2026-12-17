// Recorte: redução de ruído na voz (RNNoise, Xiph.org, licença BSD; build WASM Apache 2.0)
// Recebe o áudio mono em 48 kHz e devolve o áudio limpo. Não precisa de internet.

import { Rnnoise } from './vendor/rnnoise/rnnoise.js';

const DELAY = 960; // o RNNoise devolve o som 20 ms atrasado; compensamos pra voz bater com a boca
let rn = null;

self.onmessage = async e => {
  const { id, data, wet } = e.data;
  try {
    if (!rn) rn = await Rnnoise.load();
    const st = rn.createDenoiseState(), N = rn.frameSize, f = new Float32Array(N);
    const len = data.length, total = len + DELAY, den = new Float32Array(total + N);
    const step = N * 400;
    for (let i = 0; i < total; i += N) {
      for (let j = 0; j < N; j++) { const k = i + j; f[j] = k < len ? data[k] * 32768 : 0; }
      st.processFrame(f);
      for (let j = 0; j < N; j++) den[i + j] = f[j] / 32768;
      if (i % step === 0) postMessage({ type: 'progress', id, p: i / total });
    }
    st.destroy();
    const out = new Float32Array(len);
    for (let k = 0; k < len; k++) { const x = data[k]; out[k] = x + (den[k + DELAY] - x) * wet; }
    postMessage({ type: 'done', id, out }, [out.buffer]);
  } catch (err) {
    postMessage({ type: 'error', id, message: String(err && err.message || err) });
  }
};
