# Créditos do Recorte

O Recorte é software livre, sob a licença **GPL-3.0-or-later** (veja [LICENSE](LICENSE)). Feito por **dragon09160916-del**, programado junto com o **Claude**, IA da Anthropic.

Ele usa estes projetos de terceiros (obrigado a todos!):

## Base do app

| Projeto | Licença | Pra quê |
|---|---|---|
| [Electron](https://www.electronjs.org) 45 | MIT | Transforma o editor num programa de Windows. |
| [FFmpeg](https://ffmpeg.org) | GPL-3.0 | Grava o MP4 na exportação e cria as prévias leves (vem pelo pacote ffmpeg-static 5.3). É por causa dele que o Recorte também é GPL-3.0. |
| [electron-updater](https://www.electron.build/auto-update) 6.8 | MIT | Atualização automática pelas Releases do GitHub. |
| [electron-builder](https://www.electron.build) 26 | MIT | Monta o instalador .exe (só na hora de gerar, não vai junto no app). |

## Inteligência artificial

| Projeto | Licença | Pra quê |
|---|---|---|
| [Transformers.js (Hugging Face)](https://github.com/huggingface/transformers.js) 4.3.2 | Apache-2.0 | Roda os modelos de IA dentro do próprio PC. |
| [ONNX Runtime Web (Microsoft)](https://onnxruntime.ai) | MIT | Motor que executa os modelos (vem dentro do Transformers.js). |
| [Google Gemini (API)](https://ai.google.dev/gemini-api/terms) | Termos da API do Gemini | Opcional. Melhores momentos, títulos e tradução de legendas, com a chave de cada pessoa. |
| [Whisper (OpenAI), versões ONNX da comunidade](https://github.com/openai/whisper) | MIT | Legenda automática. Baixado do Hugging Face na primeira vez que você usa. |
| [MODNet](https://github.com/ZHKKKe/MODNet) | Apache-2.0 | Remover fundo sem tela verde. Baixado na primeira vez que você usa. |

## Áudio

| Projeto | Licença | Pra quê |
|---|---|---|
| [RNNoise (Xiph.Org / Jean-Marc Valin)](https://github.com/xiph/rnnoise) | BSD-3-Clause | Reduzir ruído da voz. |
| [@shiguredo/rnnoise-wasm](https://github.com/shiguredo/rnnoise-wasm) 2025.1.5 | Apache-2.0 | Versão do RNNoise que roda no app. |
| Músicas e efeitos sonoros | do próprio Recorte | Gerados por código na hora: não vêm de nenhum banco de sons. |

## 3D

| Projeto | Licença | Pra quê |
|---|---|---|
| [three.js](https://threejs.org) 0.187 | MIT | Motor 3D da Cena 3D (com os efeitos de profundidade e brilho). |

## Fontes

| Projeto | Licença | Pra quê |
|---|---|---|
| [Manrope e Inter](https://fonts.google.com) | SIL OFL 1.1 | Fontes da interface (carregadas do Google Fonts). |
| [Anton, Archivo Black, Cardo, Comic Relief e Fira Sans](https://fonts.google.com) | SIL OFL 1.1 | Fontes dos textos 3D (vão junto no app, em app/fonts3d). |

## Ícones

| Projeto | Licença | Pra quê |
|---|---|---|
| [Lucide](https://lucide.dev) | ISC | Vários ícones da interface seguem o desenho do Lucide. |

Os textos completos das licenças MIT, Apache-2.0, BSD e OFL acompanham cada projeto (em app/vendor/*/LICENSE e app/fonts3d/OFL.txt). O código-fonte do FFmpeg está em https://ffmpeg.org/download.html.
