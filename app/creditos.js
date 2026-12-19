// Recorte · informações da tela "Sobre" e dos créditos
// Edite aqui (autor, link do repositório, créditos). O CREDITOS.md da raiz tem a mesma lista.
window.RECORTE_INFO = {
  autor: 'dragon09160916-del',
  repo: 'https://github.com/dragon09160916-del/recorde',
  licenca: 'GPL-3.0-or-later',
  creditos: [
    { g: 'Feito com', n: 'Claude (Anthropic)', l: '—', u: 'https://claude.ai', o: 'IA que programou o Recorte junto com o autor: editor, motor 3D, efeitos, áudio, testes e instalador.' },

    { g: 'Base do app', n: 'Electron', v: '45', l: 'MIT', u: 'https://www.electronjs.org', o: 'Transforma o editor num programa de Windows.' },
    { g: 'Base do app', n: 'FFmpeg', l: 'GPL-3.0', u: 'https://ffmpeg.org', o: 'Grava o MP4 na exportação e cria as prévias leves (vem pelo pacote ffmpeg-static 5.3). É por causa dele que o Recorte também é GPL-3.0.' },
    { g: 'Base do app', n: 'electron-updater', v: '6.8', l: 'MIT', u: 'https://www.electron.build/auto-update', o: 'Atualização automática pelas Releases do GitHub.' },
    { g: 'Base do app', n: 'electron-builder', v: '26', l: 'MIT', u: 'https://www.electron.build', o: 'Monta o instalador .exe (só na hora de gerar, não vai junto no app).' },

    { g: 'Inteligência artificial', n: 'Transformers.js (Hugging Face)', v: '4.3.2', l: 'Apache-2.0', u: 'https://github.com/huggingface/transformers.js', o: 'Roda os modelos de IA dentro do próprio PC.' },
    { g: 'Inteligência artificial', n: 'ONNX Runtime Web (Microsoft)', l: 'MIT', u: 'https://onnxruntime.ai', o: 'Motor que executa os modelos (vem dentro do Transformers.js).' },
    { g: 'Inteligência artificial', n: 'Google Gemini (API)', l: 'Termos da API do Gemini', u: 'https://ai.google.dev/gemini-api/terms', o: 'Opcional. Melhores momentos, títulos e tradução de legendas, com a chave de cada pessoa.' },
    { g: 'Inteligência artificial', n: 'Whisper (OpenAI), versões ONNX da comunidade', l: 'MIT', u: 'https://github.com/openai/whisper', o: 'Legenda automática. Baixado do Hugging Face na primeira vez que você usa.' },
    { g: 'Inteligência artificial', n: 'MODNet', l: 'Apache-2.0', u: 'https://github.com/ZHKKKe/MODNet', o: 'Remover fundo sem tela verde. Baixado na primeira vez que você usa.' },

    { g: 'Áudio', n: 'RNNoise (Xiph.Org / Jean-Marc Valin)', l: 'BSD-3-Clause', u: 'https://github.com/xiph/rnnoise', o: 'Reduzir ruído da voz.' },
    { g: 'Áudio', n: '@shiguredo/rnnoise-wasm', v: '2025.1.5', l: 'Apache-2.0', u: 'https://github.com/shiguredo/rnnoise-wasm', o: 'Versão do RNNoise que roda no app.' },
    { g: 'Áudio', n: 'Músicas e efeitos sonoros', l: 'do próprio Recorte', o: 'Gerados por código na hora: não vêm de nenhum banco de sons.' },

    { g: '3D', n: 'three.js', v: '0.187', l: 'MIT', u: 'https://threejs.org', o: 'Motor 3D da Cena 3D (com os efeitos de profundidade e brilho).' },

    { g: 'Fontes', n: 'Manrope e Inter', l: 'SIL OFL 1.1', u: 'https://fonts.google.com', o: 'Fontes da interface (carregadas do Google Fonts).' },
    { g: 'Fontes', n: 'Anton, Archivo Black, Cardo, Comic Relief e Fira Sans', l: 'SIL OFL 1.1', u: 'https://fonts.google.com', o: 'Fontes dos textos 3D (vão junto no app, em app/fonts3d).' },

    { g: 'Ícones', n: 'Lucide', l: 'ISC', u: 'https://lucide.dev', o: 'Vários ícones da interface seguem o desenho do Lucide.' },
  ],
};
