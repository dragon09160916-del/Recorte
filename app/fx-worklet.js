// Recorte: processador de efeitos de voz (roda dentro do motor de áudio)
// tom: muda a altura da voz sem mudar a velocidade (duas leituras com atraso variável e janela Hann)
// robô: modulação em anel; distorção: saturação suave. Mesmo código no preview e na exportação.

class RecorteVoz extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'pitch', defaultValue: 1, minValue: 0.25, maxValue: 4 },
      { name: 'robot', defaultValue: 0, minValue: 0, maxValue: 1 },
      { name: 'dist', defaultValue: 0, minValue: 0, maxValue: 1 }
    ];
  }
  constructor() {
    super();
    this.N = 1 << 14;
    this.buf = [new Float32Array(this.N), new Float32Array(this.N)];
    this.w = 0;
    this.D = Math.round(sampleRate * 0.06);
    this.d = 0;
    this.ph = 0;
  }
  read(ch, d) {
    const b = this.buf[ch], N = this.N, pos = this.w - 1 - d, i = Math.floor(pos), f = pos - i;
    const a = b[(i % N + N) % N], c = b[((i + 1) % N + N) % N];
    return a + (c - a) * f;
  }
  process(inputs, outputs, params) {
    const inp = inputs[0], out = outputs[0];
    if (!out || !out.length) return true;
    const n = out[0].length, p = params.pitch[0], rob = params.robot[0], dist = params.dist[0];
    const D = this.D, k = 1 + dist * 25, tk = Math.tanh(k), dph = 2 * Math.PI * 55 / sampleRate;
    for (let i = 0; i < n; i++) {
      for (let ch = 0; ch < 2; ch++) {
        const src = inp && inp.length ? (inp[ch] || inp[0]) : null;
        this.buf[ch][this.w] = src ? src[i] : 0;
      }
      this.w = (this.w + 1) % this.N;
      const d1 = this.d, d2 = (this.d + D / 2) % D;
      const s1 = Math.sin(Math.PI * d1 / D), s2 = Math.sin(Math.PI * d2 / D), g1 = s1 * s1, g2 = s2 * s2;
      const ring = Math.sin(this.ph);
      for (let ch = 0; ch < out.length; ch++) {
        let y = p !== 1 ? g1 * this.read(ch % 2, d1) + g2 * this.read(ch % 2, d2) : this.read(ch % 2, 0);
        if (rob > 0) y = y * (1 - rob) + y * ring * rob * 1.6;
        if (dist > 0) y = Math.tanh(y * k) / tk;
        out[ch][i] = y;
      }
      this.d -= (p - 1);
      if (this.d < 0) this.d += D; else if (this.d >= D) this.d -= D;
      this.ph += dph; if (this.ph > 6.283185307) this.ph -= 6.283185307;
    }
    return true;
  }
}
registerProcessor('recorte-voz', RecorteVoz);
