# Recorte: notas para o Claude

Editor de vídeo em Electron. O dono do projeto fala português; responda e escreva textos da interface em português do Brasil, tom descontraído.

## Estrutura
- `app/index.html`: interface inteira num arquivo só (HTML + CSS + JS dentro de um bloco `{ }`). Também roda no navegador: tudo que é nativo passa por `const N=window.native||null` e tem alternativa quando `N` é null.
- `main.js`: protocolo `app://recorte/` serve `app/` e os arquivos de mídia em `app://recorte/media?p=<caminho>` (mesma origem, pra o canvas não ficar contaminado). Suporta `Range` pra seek de vídeo. IPC: `exists`, `save-file`, `show-in-folder`, `export-begin/frame/end/cancel`.
- `preload.js`: expõe `window.native`.

## Modelo de dados (app/index.html)
- `P` = projeto: `{id,name,cap,tracks,marks}`. `tracks[i].k` é `L` (legendas), `T` (texto/elementos), `V` (vídeo), `A` (áudio). Índice menor = desenhado por cima. `mainIdx()` = última trilha V.
- `clips[]`: `kind` = video|image|audio|text|shape|cap; `track` = índice em `P.tracks`. Valores padrão em `mk()`.
- `media[]`: `{id,type,name,dur,path?,url,file?,peaks?}`. No Electron a mídia é referenciada por `path`; no navegador o Blob vai pro IndexedDB.
- Keyframes em `c.kf[prop]=[[tempoLocal,valor],...]`, lidos com `val(c,k,l)`.
- Tempo de origem do clipe: `src(c,l)` (considera velocidade e curva `ramp`).
- Histórico: `commit(fn)` / `push(snap())`. Salvamento automático no IndexedDB via `dirty()`.

## Exportação
`nativeExport()` desenha quadro a quadro (`seekAll()` + `draw()`), manda RGBA pro `main.js`, que alimenta o FFmpeg (`ffmpeg-static`). O áudio é mixado antes com `OfflineAudioContext` (`mixAudio()`) e vai como WAV temporário.

## Rodar
`npm install` uma vez, depois `npm start`. Instalador: `npm run dist`.

## 3D
- `app/r3d.js` (módulo ES, carregado sob demanda por `ensure3D()`): `create()` devolve `{frame, prepare, anims, error, drop}`. Uma cena por clipe, um só WebGLRenderer. `frame(id,cfg,st,W,H)` é determinístico pelo tempo `st.time`.
- Clipe `kind:'scene3d'` com campos planos: `t3` (text|shape|model), `txt3`, `font3` (chave de `FONTS3` ou `u:<família>`), `dep3`, `bev3`, `shp3`, `mdl3` (id de mídia `type:'model'`), material `col3 met3 rou3 emi3 emiI3 gls3 own3`, luz `lit3 flr3`, animação `an3 ans3`, objeto/câmera com keyframes `rx ry rz os cy cp cd fov` (`KP3`) e `spin`.
- Etapa 2: `t3:'screen'` (vídeo/foto `scr3` numa superfície `scr3s`, início `scr3o`; o quadro passa por um canvas 2D antes de virar textura, porque upload direto de vídeo no WebGL fica preto em alguns drivers; elemento de vídeo mudo em `els[id+'#s']`, sincronizado em `syncScr()`/`seekAll()`), `t3:'particles'` e partículas em qualquer cena (`pt3 pt3n pt3c pt3s pt3z`, posição calculada direto do tempo), explosão `ex` (keyframe, só texto/forma).
- Etapa 3: vários objetos por cena. O objeto principal são os próprios campos do clipe; os extras ficam em `c.objs3[]` com os mesmos nomes de campo (`OBF`), incluindo `kf`. `c._eo` = objeto em edição (0 = principal), `OB(c)` devolve ele. No painel, controles de objeto usam `data-k3`/`data-kd3`/`data-b3` (`R3c`, `COL3c`); controles de cena usam `data-k` normal. `list3(c,l)` monta a lista pro `R3.frame(id, sceneCfg(c), list3(c,l), camSt(c,l), W, H)`. Profundidade de campo: `EffectComposer` + `BokehPass` por cena (o `BokehShader.js` foi ajustado pra manter o alpha). Brilho (`blm3 blt3 blr3`) é feito no canvas 2D com filtros e `lighter`, depois de desenhar a cena.
- Three.js 0.187 copiado em `app/vendor/three/` (import map no `<head>`). `TTFLoader` foi ajustado pra importar o opentype local. Fontes 3D em `app/fonts3d/` (OFL).

## Legenda automática (Whisper)
- `app/whisper-worker.js` (Worker módulo) usa `app/vendor/transformers/transformers.min.js` (Transformers.js 4.3.2, já traz o ONNX Runtime embutido) e os WASM `ort-wasm-simd-threaded.asyncify.*` da versão exata que o bundle pede (onnxruntime-web 1.31.0-dev.20260911-2a43ec07e). Não troque um sem o outro.
- Modelos: `onnx-community/whisper-base|whisper-small|whisper-large-v3-turbo`, baixados do Hugging Face na primeira vez (cache do navegador do Electron). WebGPU se tiver, senão WASM `q8`.
- `main.js` manda COOP/COEP (`credentialless`) em todas as respostas do `app://` pra ter `crossOriginIsolated` e usar vários núcleos no WASM.
- No editor: `autoCaptions()` mixa o áudio (`mixAudio(T,null,true)` devolve AudioBuffer), converte pra 16 kHz mono (`to16k`), corta em pedaços de até 30 s nos trechos mais silenciosos (`splitQuiet`), pula pedaços sem som, manda cada um pro worker e monta as legendas com `buildCaps` (filtra alucinações comuns como "Amara.org" e "[Música]", divide por N palavras e distribui o tempo pelo tamanho do texto).

## Edição em grupo
- Seleção: `sel` é o clipe principal e `msel` (Set) guarda os outros. `selIds()` devolve todos; `msel` só vale enquanto `sel` for igual a `mselAnchor` (se outro código trocar `sel`, a seleção múltipla some sozinha). Use `setSelection(ids)` pra trocar.
- `del()`, `rippleDel()` (fecha o buraco na mesma trilha e puxa junto o áudio separado `aSep`), `dup()`, `copySel()`, `pasteSel()` (cola no cursor, na mesma trilha se estiver livre), `sepAudio()` / `joinAudio()`.
- Velocidade: `setSpeed(c,v)` (0,1× a 10×, limita pela duração da mídia e empurra os clipes seguintes na trilha principal). `keepPitch` liga a correção de tom: no preview com `preservesPitch` e na exportação com `wsola()` (time-stretch).

## Remover fundo (IA)
- `app/seg-worker.js`: MODNet (`Xenova/modnet`, recorte de pessoas, Apache 2.0) via Transformers.js. Recebe quadros RGBA (até 512 px) e devolve máscara Uint8 (até 384 px).
- `analyzeSeg(c)` analisa o trecho usado do clipe em `bgrFps` quadros/s (10, 15 ou 30) e guarda em `segs[mediaId] = {fps,w,h,frames:{indice: Uint8Array}}`, salvo no IndexedDB como `seg:<mediaId>`. Dá pra parar e continuar.
- `applySeg(c,im,sw,sh)` acha a máscara pelo tempo de origem (`src(c,l)*fps`), mistura as duas mais próximas, aplica a curva de borda e dureza (`bgrE`, `bgrH`, `bgrI` inverte), suaviza (`bgrF`) e recorta com `destination-in`.
- Modo de teste sem modelo: `localStorage['recorte:segfake']='1'` faz o worker devolver uma elipse.

## Rotação 3D de vídeos e fotos
- `warp()` desenha a camada (com máscara, filtro e borda, via a função `local(X)`) num canvas plano e projeta com WebGL próprio (sem Three.js): matriz `T·Rz·Ry·Rx` em pixels, câmera em `D=(H/2)/tan(persp/2)`, então sem rotação o resultado é idêntico ao 2D. Campos: `r3x r3y z3` (em `KP`, com keyframe), `persp`, `spinY` (°/s), `r3s` (sombreamento pelo ângulo). Só entra no caminho WebGL se `has3D(c,l)`.

## Redução de ruído
- `app/denoise-worker.js` com RNNoise (`app/vendor/rnnoise/rnnoise.js`, WASM embutido, funciona offline). Áudio mono 48 kHz em quadros de 480; o RNNoise atrasa 960 amostras (20 ms) e o worker compensa. `wet` = força (0,5 / 0,8 / 1).
- `denoiseClip(c,wet)` gera uma mídia nova `(sem ruído)` em WAV (salva no IndexedDB), troca o `mid` do clipe de áudio (guarda o original em `dnFrom`) ou, num vídeo, separa o áudio já limpo. `undoDenoise(c)` volta.

## Reenquadrar (ajuste automático pra vertical)
- Botão "Reenquadrar" na barra da timeline → `rfModal()` / `runReframe()`. Troca o formato (9:16, 4:5, 1:1 ou mantém), e pra cada vídeo/foto das trilhas V: `analyzeTrack()` amostra 5 quadros/s, acha o centro da pessoa pela máscara do MODNet (`segCall`, mesmo worker da remoção de fundo, máscara 64 px) ou, sem IA, pelo centro do movimento entre quadros (`motionC`).
- `applyTrack()` suaviza (mediana + média exponencial ida e volta + zona morta conforme "Suave/Normal/Ágil"), converte pra `x`/`y` em % com limite pra nunca mostrar borda preta (fit `cover`), simplifica os pontos e grava em `c.kf.x` (e `c.kf.y` se o vídeo for mais alto que a tela). Tudo num único passo de desfazer.

## Efeitos de voz e equalizador
- `app/fx-worklet.js`: AudioWorkletProcessor `recorte-voz` (params `pitch` razão, `robot` modulação em anel 55 Hz, `dist` tanh). Tom por linha de atraso com 2 leituras defasadas e janela Hann (não muda a velocidade).
- `buildFx(ctx,c,wk)`: worklet (se `needW`) → filtro de banda (`BAND` tel/radio/mega) → EQ (lowshelf 220, peaking 1500, highshelf 5000; `eqL/eqM/eqH` dB) → seco + eco (`DelayNode`, feedback 0.42, `vfxE`/`vfxEt`) + reverb (`ConvolverNode`, impulso de ruído com semente, `vfxR`/`vfxRs`).
- Preview: `ensureFx(c)` no `sync` religa `gains[id]` → cadeia → `master`; só reconstrói quando `fxSig` muda. Worklet carregado 1× por contexto (`fxReady`).
- Exportação: `mixAudio(T,onp,raw,noFx)` usa a mesma `buildFx` no OfflineAudioContext. Legenda automática usa `noFx=true`.
- Presets em `VFX`; o botão aplica `VFX0` + valores do preset, mantendo o EQ.

## Músicas e efeitos sonoros (gerados, livres)
- `app/sons.js` (módulo ES, carregado com `import('./sons.js')` por `sons()`): tudo sintetizado com OfflineAudioContext, sem arquivos baixados. `SFX`/`renderSfx(k)` (27 efeitos em `SFXD`, cada um `[nome, categoria, duração, fn(K)]`), `STYLES`/`renderMusic({style,seed,len,bpm})` → `{buf,bpm,key,dur,name}`.
- Instrumentos na classe `Kit` (kick, snare, clap, hat, crash, taiko, sub 808, bass, pluck, ep (FM), pad, bell, stab, braam, riser, roll…). Estilos em `STY` (lofi, pop, edm, trap, funk, suspense, epico, calmo, inspira): cada um tem `sets` (modo + progressões tipo `'0m 8M 3M 10M'`, graus em semitons) e um `build(H)` que percorre os compassos com `H.sec(b)` = intro/A/B/end.
- Desempenho: as chamadas de instrumento da música passam por um Proxy (`LAZY`) que só guarda eventos; eles viram nós de áudio em janelas de 1 s via `c.suspend()` — senão o motor processa todos os nós o tempo inteiro (fica dezenas de vezes mais lento).
- O andamento é ajustado (até ±12%) pra música fechar no tamanho pedido; se ainda passar, corta com fade. `seed` sorteia tom, andamento, progressão e melodia (`makeMotif`).
- UI: botão `#sndBtn` → `sndModal()` (abas Efeitos/Músicas). `genMedia(key,…)` cria mídia WAV com `m.gen` (salvo no projeto via `meta()`), reaproveita se já existir. Música entra com `vol:.8, duck:true`; em "Tamanho do vídeo" começa no 0, senão no cursor.

## Prévia leve (proxy)
- main.js `proxy-make` (id, caminho, altura 540): FFmpeg gera `userData/proxies/<sha1(caminho|tamanho|mtime|altura)>.mp4` (lado menor 540, libx264 veryfast fastdecode, GOP 12 sem B-frames, AAC 128k), grava em `.part.mp4` e renomeia; progresso por `-progress pipe:1` → evento `proxy-progress`. Também `proxy-cancel`, `proxy-size`, `proxy-clear`. Expostos no preload como `proxyMake/proxyCancel/proxySize/proxyClear/onProxyProgress`.
- index.html: `vurl(m)` = cópia leve se `pxOn && !exporting && m.pxOk`, senão o original. `getEl` troca o `src` do vídeo na hora se `vurl` mudar (o `sync` já re-sincroniza o tempo), então a exportação (que liga `exporting`) volta pro original sozinha e o preview volta pra cópia no fim. Telas 3D (`getScr`) também usam `vurl`. Análises (remover fundo, reenquadrar) usam `aurl` (cópia se existir).
- Fila `pxQ`/`pxRun` (um por vez). Automático (`pxAuto`, localStorage `recorte:pxauto`) pra vídeos acima de Full HD (`pxBig` usa `m.vw/m.vh`, gravados ao importar). `meta()` salva `proxy`, `vw`, `vh`; ao abrir o projeto confere se o arquivo da cópia ainda existe.
- UI: botão `#pxB` na barra da timeline (só no app) → `pxModal()` (ligar/desligar, criar pra todos, espaço usado, apagar). Na Mídia: selo "Prévia leve ✓/%" e botão ⚡ (criar) ou ✕ (cancelar).

## Efeitos na placa de vídeo (WebGL2)
- `gxInit/gxProc` (index.html, antes de `warpInit`): um shader faz nitidez → chroma key (mesma fórmula YCbCr do caminho antigo `proc`) → LUT (textura 3D RGB16F com interpolação trilinear) → exposição/temperatura/tonalidade/sombras/realces → brilho/contraste → matriz de cor (`colMat`: saturação + sépia/P&B/matiz dos filtros `PRE`, mesmas fórmulas do CSS) → vinheta → granulado. Saída pré-multiplicada num canvas WebGL, desenhado no 2D; o desfoque continua no `ctx.filter` (`blurF`).
- Resolução: processa no tamanho em que a camada aparece (`dw`), até a do arquivo (máx. 4096). Fotos ficam numa textura em cache (`GX.it`), vídeo sobe a cada quadro.
- `gxNeed(c)`: usa o shader se tiver chroma/LUT/cor/filtro/ajuste fino. Se o WebGL for de software (SwiftShader/llvmpipe → `GX.soft`), o caminho antigo (`proc` + CSS) é mais rápido, então o shader só entra pros ajustes finos (`FINE`). Sem WebGL2 → caminho antigo, ajustes finos ignorados.
- Campos novos do clipe: `expo` (±100 = ±2 EV), `temp`, `tint`, `hil` (realces), `shd` (sombras), `vig`, `sharp`, `grain`. Botão "Zerar ajustes" (`data-cz`).
- Testes: com `localStorage['recorte:debug']='1'` a página expõe `window.__rc` (clips, luts, cv, draw, `gpu(true/false)` pra forçar shader/caminho antigo) — usado pra comparar os dois caminhos.

## Presets de exportação
- `XPRE` (index.html, antes de `nativeExportModal`): YouTube, YouTube 4K, Shorts, Reels/TikTok, Instagram feed (4:5), WhatsApp (≤95 MB, 720p), Discord (≤19 MB) e Personalizado. Cada um: `asp`, `res`, `fps`, `crf`, `p` (preset x264), `ab` (áudio kbps), `mr` (maxrate kbps, opcional), `lim`/`cap` (tamanho máximo em MB e teto de taxa), `max`/`maxMsg` (aviso de duração).
- `xTarget(pr,T)`: taxa = lim·8000·0,9/T − áudio (kbps), com teto `cap`; abaixo de 900 kbps cai pra 480p. Testado: 45 s de vídeo com ruído no Discord → 17,1 MB.
- Avisos: formato do projeto diferente do preset (botões "Mudar o projeto pra X" e "Reenquadrar"), duração acima do limite, e vídeo longo demais pro tamanho. A tela "Pronto!" mostra o tamanho do arquivo e avisa se passou do limite.
- main.js `export-begin`: `vb` (ABR com maxrate 1,25× e bufsize 2×) ou `crf` + `maxrate` opcional; `ab` (áudio); sempre `-profile:v high`. `export-end` devolve `size`.
- Último preset em localStorage `recorte:xpre`; ajustes manuais em `recorte:xcustom`.
- Limites conferidos em dez/2026: Shorts até 3 min e 1080p; Reels acima de 3 min não são recomendados pra quem não segue; WhatsApp 100 MB a 720p (64 MB a 480p em internet lenta; documento até 2 GB); Discord grátis 20 MB (desde ago/2026).

## Rotação 3D em textos e elementos
- O desenho do texto virou `drawText(c,sc,lr,X)` e o do elemento `drawShape(c,sc,X)` (desenham em qualquer contexto). Com `has3D`, o `drawClip` monta um quadro do tamanho de `textBox(c)`/`shapeBox(c,sc)` e chama `warp(..., two=true)`; sem 3D, desenha direto no `ctx` como antes.
- `two`: no shader do warp, `Fx` espelha o u quando a face está de costas (`M[10]<0`), então texto/elemento ficam legíveis no giro. Fotos e vídeos continuam espelhados de costas.
- A seção "Rotação 3D" (`r3mG()` dentro do `renderProps`) aparece pra vídeo, foto, texto e elemento; os presets (`data-r3p`) são os mesmos.

## Rastreamento de movimento
- Estado `TRK` (o nome `TK` já é a tabela de tipos de trilha!). Escolher o alvo: `data-trk=pick` liga `TRK.pick`; o `pointerdown/move/up` do `cv` desenha o retângulo (`cvPt`) e `trkPickEnd` converte pra coordenadas do vídeo com `cv2uv(clipGeo(c,l),…)` (leva em conta encaixar/preencher, escala, posição e giro do clipe).
- `trkRun(c,box,{sc,back})`: vídeo próprio (cópia leve se tiver), análise a 640 px em cinza, passo 1/24 s pra frente (e pra trás, opcional). Por quadro: busca do modelo por correlação normalizada em meia resolução em volta da posição prevista (velocidade), refino ±3 px na resolução da análise e sub-pixel por parábola; com `sc`, testa escala ×0,95/×1,05 a partir do modelo original; nota < 0,45 = procurando (amplia a busca), 6 seguidos = perdeu (guarda o caminho até ali). O modelo se adapta devagar (12%) quando a nota passa de 0,75. Caminho suavizado (`smoothPath` 0,6) em `c.trk = {pts:[[l,u,v,escala,nota]], w, h, sc, lost}`; dividir clipe e velocidade levam o caminho junto.
- `trkStick(c,o,withScale)`: mantém a distância que o clipe `o` tinha do alvo no tempo do cursor e grava `kf.x/kf.y` (e escala) simplificados com curva 'lin'. "+ Texto/Emoji grudado" cria o clipe no trecho e já gruda.
- Sobreposição `#trkOv` (canvas por cima do preview, sem cliques): retângulo da escolha, linha azul do caminho e retângulo verde (vermelho se a nota for baixa) no tempo atual; atualizada pelo `meterTick`.
- Testado com vídeo sintético (alvo andando em círculo e crescendo, gabarito conhecido): erro mediano 2,5 px em 1280, tamanho 1,2%, 4 s rastreados em 15 s aqui.

## IA (Gemini)
- Chave = do usuário (BYOK). main.js guarda em `userData/ia.json` com `safeStorage` (DPAPI no Windows; no Linux sem chaveiro cai pra base64, `enc:false`). A chave NUNCA vai pro renderer: preload só expõe `aiStatus` (has, tail = 4 últimos, model, models, enc), `aiSetKey` (testa listando modelos), `aiSetModel`, `aiClear`, `aiGen`.
- Modelo: `aiModels` lista `GET /v1beta/models` (header `x-goog-api-key`), tira image/tts/live/embedding; `aiPick` escolhe o `gemini-N-flash` estável mais novo (depois `gemini-flash-latest`). Os nomes mudam com o tempo, por isso não tem nome fixo no código.
- `ai-gen`: `POST /v1beta/models/{m}:generateContent` com `systemInstruction`. JSON: tenta `generationConfig.responseFormat.text.mimeType` (doc atual), se der 400 "Unknown name" cai pra `responseMimeType`, depois só texto; lembra em `aiJsonMode`. 429/503 tenta de novo 2×. Erros viram frases em português (`aiErr`). `RECORTE_AI_BASE` troca o endereço (teste com servidor falso).
- Renderer (`/* IA (Gemini) */`, antes do reenquadrar): `aiModal(view)` com cartões; `transcript()` = legendas `[início-fim] texto` (sem legenda → `noTr()` manda pra `capModal`); `aiJSON` tolera ```json e texto em volta.
  - Melhores momentos: pede `{momentos:[{inicio,fim,titulo,motivo,nota}]}`, encaixa começo/fim na frase que contém o tempo (`snapS/snapE`), tira sobrepostos e tamanhos fora. ▶ Ver usa `aiStop` (declarado junto do `asT`; o `loop` pausa no fim, o `pause()` limpa). `aiClipProject(a,b)`: copia `pdata()` pra projeto novo (`loadData`), `splitAt` nas bordas, apaga o resto, puxa tudo pra 0, marcadores juntos, 9:16 opcional.
  - Título/descrição: `{titulos,descricao,hashtags,capitulos}`; hashtags sem espaço e com #; capítulos só YouTube com ≥ 90 s, primeiro forçado em 0, ≥ 10 s entre eles, precisa de 3.
  - Tradução: lotes de 120, exige o mesmo número de itens (tenta 2×), `commit` (Ctrl+Z desfaz) ou salva .srt.
- Assistente (`/* assistente que edita */`, logo antes de `$('#aiBtn').onclick`): painel `#aiChat` (fora do `box`, não bloqueia a tela). O Gemini só devolve `{resposta, acoes:[{acao,...}]}`; `asRun(a)` executa cada ação conferindo tudo (`clampN`, `hexOk`, listas `TRN/PRE/CST/ASP/FONTS`), e `asSend` faz `snap()` antes, roda as ações em ordem e um só `push(s)` (= um Ctrl+Z). Ação que falha vira ⚠️ e as outras continuam. `m.mark=undoS.length` liga o ↩ Desfazer da resposta; `asHook` (declarado junto do `asT`, chamado no `btns()`) atualiza o painel quando desfaz ou refaz.
  - Contexto (`asContext`): trilhas, clipes com ids curtos c1, c2… (`asMap`, sem as legendas), ajustes, legenda e o texto falado (até 40 mil caracteres). Histórico: as últimas 10 mensagens vão em `history` (main.js monta `contents`).
  - Ações: cortar_silencios, remover_trecho, dividir, apagar(fechar_buraco), mover, velocidade, volume, abaixar_musica, transicao, cor, fade, texto, editar_texto, estilo_legenda, formato, marcador, ir_para, abrir(tela). "alvo": selecionado/cursor/videos/audios/musica/textos/todos ou lista de ids.
  - `removeRange(a,b)`: corta e junta em todas as trilhas; mídia (vídeo/áudio) leva `splitAt` nas bordas, o resto (texto, legenda, foto, forma, 3D) só encolhe/anda; pedacinhos de mídia < 0,06 s somem; marcadores e cursor andam junto.
  - `findSilences(min, margem, limiar?)`: RMS em janelas de 20 ms do áudio dos clipes da trilha principal (ou dos áudios, se ela não tiver som); limiar automático = 6% do volume da fala (p95), entre −54 e −26 dB; pausa no começo/fim do clipe vai até a borda. Testado com vídeo de tons: pausas de 2 s e do fim saem, a de 0,3 s fica.
- Testado com servidor falso: chave errada, chave certa escolhendo o Flash certo, chave fora do renderer e do ia.json em texto puro, sem legenda, títulos/hashtags/capítulos, momentos encaixados e sem sobreposição, marcar, ▶ Ver, virar projeto (11 legendas, começando em 0, 9:16), tradução + Ctrl+Z, e a troca do jeito de pedir JSON. Falta testar com a chave de verdade.

## Recuperação de projeto
- `VER` (fica perto de `asT`): `ch` = mudou desde a última versão (o `dirty()` liga), `t`, `last` (JSON da última versão, pra não duplicar), `every` 3 min. Um `setInterval` de 30 s chama `verSave('auto')`. Também tem versão em `troca` (antes de `loadProject`/`newProject`/`openRecorte`), `restaurar` (sempre, antes de restaurar), `fechar` (no `flushAll`) e `manual` (📌).
- Versão = `{ts,why,name,n,dur,thumb,data:pdata()}`. `VS` escolhe onde guardar: no Electron, IPC `ver-put/list/get/del/projects` grava em `userData/versoes/<pid>/<ts>-<motivo>.json` (gravação atômica .tmp → rename; `okId` valida o id); no navegador, loja `versions` do IndexedDB (banco agora na versão 2, chave `pid:ts:motivo`). Espaçamento igual nos dois (`verThin`/`verThinW`): tudo < 2 h, 1/hora < 2 dias, 1/dia < 30 dias, até 80 automáticas e 50 manuais.
- `loadProject(id)` agora só busca e chama `loadData(r)`, que também é usada pra restaurar versão (mesmo `P.id`), abrir cópia (id novo) e resgatar projeto que só existe no disco ("Encontrados nas cópias de segurança" no `projModal`).
- Lixeira: Excluir grava `r.trash=Date.now()`; `loadProject` recusa projeto na lixeira; `purgeTrash()` no início apaga os de mais de 30 dias com `killProject` (que não apaga blobs que outro projeto ainda usa, porque cópias dividem os ids das mídias) e as versões.
- Fechar: `main.js guardWindow()` segura o `close`, manda `flush`; o preload roda `flushAll` (salva + versão) e responde `flushed` (limite de 3 s). `render-process-gone` → recarrega (mais de 3 quedas em 1 min → mensagem); `unresponsive` → caixa Esperar/Recarregar (`forcefullyCrashRenderer`). Aviso de queda: `localStorage['recorte:run']='1'` enquanto aberto, limpo no `flushAll`/`beforeunload`; se estava `1` ao abrir → `recBar()`.
- Mídia sumida: aviso `.missb` no topo do `renderBin`; `findMissing()` → `pick-dir` + `find-media` (procura pelo nome em até 8 níveis, pula pastas do sistema, prefere tamanho igual, limite 25 s) → `attachPath` e `dropEl` dos clipes. No navegador o botão abre o importar (o `addFiles` já religa pelo nome).
- Testado no Electron: versões no disco sem duplicar, restaurar + "antes de restaurar", lixeira e restaurar, resgate depois de apagar o projeto do banco, queda do renderer (recarrega e avisa), mudança logo antes de fechar salva, mídia movida pra subpasta achada.

## Curvas dos keyframes
- Keyframe = `[tempo, valor, curva?]`. A curva (3º item) vale do keyframe até o próximo: nome (`EZP`: lin, suave, in, out, forte, back, bounce, elastic, hold) ou `[x1,y1,x2,y2]` (cubic-bezier, como no CSS). Sem 3º item → `c.ease` do clipe (Suave = smoothstep, igual ao de antes; Linear). `EZ(e,p)` + `bez()` (Newton com bisseção de reserva); `val()` usa `kEase`. Quem refaz listas de keyframes tem que manter o 3º item (`shiftKf`, velocidade: `...p.slice(2)`).
- `curveModal()` (botão `data-kcv` em "Posição e keyframes"): escolhe a propriedade animada (do clipe e, em Cena 3D, do objeto selecionado via `OB(c)`), gráfico valor×tempo (clique escolhe o trecho; arrastar ponto muda valor e tempo, sem passar dos vizinhos ±1/30 s; `snap/push` pra desfazer), presets, "Personalizada" com quadrado de alças (y de −0,6 a 1,6 permite passar do alvo) e bolinha de prévia. "Usar em todos os trechos" / "em todas as animações".
- Testado: ease-in/ease-out batem com o CSS (0,315 / 0,685 em 0,5); projeto antigo dá os mesmos valores; dividir o clipe mantém as curvas.

## Medidores, Mixer e escopos
- Áudio: `meterInit()` (no `initAudio`) liga ao `master` um ganho que espalha mono pra estéreo (`channelInterpretation:'speakers'`, senão o R mede silêncio), um splitter com analisadores L/R e um ramo com ponderação K (highshelf 1681 Hz +4 dB, highpass 38 Hz) pro LUFS curto (3 s, `-0.691+10·log10(ΣmsL+msR)`). `tapClip(id,node)` põe um analisador em cada clipe (depois do efeito de voz, refeito no `ensureFx`). `ball()` faz a balística (sobe na hora, desce 24 dB/s, pico fica 1,5 s); `MT.clip` acende em ≥ −0,1 dB.
- `meterTick` (rAF sempre): desenha `#vuM` na barra do play, as tiras do Mixer aberto e chama os escopos (~10/s, só se o preview mudou: `drawN` conta os `draw()`).
- `mixModal()`: tira por trilha V/A (fader = `track.vol`, M = `mute`, S = `solo`) + Master (L/R, LUFS, pico máximo, "ESTOUROU"). Solo só vale no preview (no `sync`; `mixAudio` ignora). Não use a classe `.clip` em nada fora da timeline (é o estilo dos clipes).
- Escopos (`#scopes`, arrastável, estado em localStorage `recorte:scope`/`scopeOn`): lê o preview reduzido a 320×180 e desenha forma de onda (luma Rec.709), parade RGB, vetorscópio (Cb/Cr, alvos 75%, linha de pele a 123°) e histograma (avisa preto/branco estourado > 2%). Testado: tom de 0,4 → pico −8 dB e −8,6 LUFS (bate com a conta).

## Exportação pela placa de vídeo
- main.js `probeEncoders()` (IPC `enc-probe`, com cache): procura h264_nvenc / h264_qsv / h264_amf em `ffmpeg -encoders` e testa cada um codificando 5 quadros 1280×720 (ter na lista não garante placa/driver). `videoArgs(o)` monta os argumentos: x264 (crf/preset), NVENC (`-preset p3/p5/p7 -tune hq -rc vbr -cq crf+1`), QSV (`-global_quality crf+2`, nv12), AMF (`-quality speed/balanced/quality -rc cqp`, nv12); tamanho-alvo usa `-b:v/-maxrate/-bufsize` em todos. `export-begin` aceita `o.enc` e `o.path` (pula o "salvar como") e devolve `enc`.
- Renderer: select `#xe` na janela de exportação (`ENC`, `xEnc` em localStorage `recorte:xenc`, `encPick`); no Automático, presets com limite de tamanho (`lim`) usam o processador. Se a exportação com placa der erro, `nativeExport` refaz sozinha com `enc:'cpu'` no mesmo arquivo (`retried`, `gpuErr`). "Pronto!" mostra o tempo total, quadros/s e o codificador usado.
- Testado aqui só sem placa (o FFmpeg do Linux não tem esses codificadores) e com placa simulada (cai pro processador certinho). Falta testar numa placa de verdade.

## Formatos de exportação (HEVC, ProRes, transparente)
- main.js `FMT` = h264/hevc (mp4, placa ok), prores (mov), prores4444 e vp9a (alpha). `videoArgs(o)` despacha por `o.fmt`: `h264Args` (o antigo), `hevcArgs` (libx265 crf+4 / hevc_nvenc / hevc_qsv / hevc_amf, sempre `-tag:v hvc1`), ProRes `prores_ks -vendor apl0` com perfil pela qualidade (23→LT, 20→422, 18/14→HQ; 4444 e 14→4444 XQ; `yuva444p10le -alpha_bits 16`), VP9 `yuva420p -crf q+12 -b:v 0 -row-mt 1 -auto-alt-ref 0`. Áudio: AAC (mp4), PCM 16 bits (ProRes), Opus (WebM). `faststart` só fora do WebM. `gpuFor(o)` só usa a placa em h264/hevc, e em HEVC só se o `probeEncoders` (que agora testa também `g.hevc`) disse `hevc:true`. Salvar como usa a extensão do formato (`FILTERS.mov` novo).
- O ffmpeg.exe do Windows (ffmpeg-static b6.1.1) tem libx265, libvpx-vp9, prores_ks, hevc_nvenc/qsv/amf e libopus (conferido nas strings do binário).
- Renderer: `XFMT` (nomes e explicações), `xFmt` em localStorage `recorte:xfmt`, `xFmtNow()` força h264 em presets com `lim`. Select `#xfm` + nota `#xfmN`; `encUI`/`encPick(pr,fmt)` travam no processador fora de h264/hevc e, em HEVC, só oferecem placas com `hevc`. Transparência: `XALPHA` (declarado junto do `asT`) faz o `draw()` usar `clearRect` em vez de pintar preto; `nativeExport` liga durante a exportação e o `back()` desliga. `alphaPeek()` desenha o quadro atual sem fundo e conta quanto ficou transparente, pra avisar na janela.
- Testado: os 5 formatos exportam (480p, 8 s): codec, pixel e tag hvc1 conferidos, ProRes 4444 e VP9 com ~97% transparente e o texto opaco (VP9 com `alpha_mode 1`); aviso quando o fundo cobre tudo; WhatsApp força H.264; WebM transparente importado no Recorte deixa ver a foto por trás.

## Atualização automática
- `electron-updater` (dependência; vai no app). main.js: `getUpdater()` com `autoDownload=false`, `autoInstallOnAppQuit=true` e `setFeedURL` fixo (github dragon09160916-del/recorde, release) — não depende do app-update.yml. Só ativo com `app.isPackaged` no Windows, ou com `RECORTE_UPDATE_TEST=1` (testes; usa `forceDevUpdateConfig`). IPC `upd-check` / `upd-download` / `upd-install` (quitAndInstall) e eventos `upd` (available/none/progress/ready/error).
- Renderer: `UPD` + `updBar()` (aviso fixo no canto: Baixar / O que mudou? / Depois; progresso; Reiniciar e atualizar com `saveNow()` antes). "Depois" grava `recorte:updSkip` (não insiste naquela versão, só em versões mais novas). Busca sozinho 8 s depois de abrir se `recorte:updAuto` não for '0'. Botão "Procurar agora" na tela Sobre. `updErr` traduz os erros comuns.
- Publicar: `publicar-versao.bat` (npm version, build, abre dist e `releases/new?tag=vX`). Na release vão o .exe, o .exe.blockmap e o latest.yml. `npm run dist` usa `--publish never` (nada sobe sozinho).
- Testado: busca real no GitHub (respondeu "sem versões publicadas" antes da primeira release) e o aviso com eventos simulados.

## Licença, créditos e "Sobre"
- Licença GPL-3.0-or-later (obrigatória: o FFmpeg do ffmpeg-static é GPL-3.0). Texto em `LICENSE` (raiz), `build/license.txt` (página de licença do instalador, `nsis.license`) e `app/LICENSE.txt` (visto offline na tela Sobre). `package.json` tem `"license"` e inclui LICENSE e CREDITOS.md nos `files`.
- Créditos em `app/creditos.js` (`window.RECORTE_INFO`: autor, repo, licença, lista `creditos` com g/n/v/l/u/o). O `CREDITOS.md` da raiz é gerado a partir dela (script node no histórico; ao adicionar uma biblioteca, edite creditos.js e gere de novo).
- `aboutModal(lic)`: abre pelo logo (`#logoBtn`) ou pelo botão no rodapé da Ajuda; mostra versão (`N.appVersion` → `app.getVersion()`), autor, crédito ao Claude e a lista; "Ver a licença" mostra o texto. Links externos abrem no navegador (`setWindowOpenHandler`). Ícone em `app/icon.png`.

## Camadas
- Ordem de desenho = índice da trilha (a de cima na frente). `moveTrack(i,dir,dry)` troca trilhas T/V vizinhas, recusando se a principal deixaria de ser a última V ou se algum texto ficaria abaixo dela. Botões na trilha (`data-tup/data-tdn`).
- `layerMove(c,dir,full)`: pra frente (−1) ou pra trás (+1), um passo ou "de tudo". Se a trilha vizinha não aceita o tipo do clipe (`TK.acc`) ou está ocupada no mesmo tempo, cria uma trilha do tipo do clipe com `addTrack` (acima ou abaixo). A trilha antiga, se ficar vazia (e não for a principal), é apagada. Nunca vai pra baixo da principal. `layerSel` + `commit` (desfazer funciona); seção "Camadas" (`data-lay` ±1/±2) e atalhos Ctrl+] / Ctrl+[ (Shift = de tudo).
- `window.__rc` (debug) agora também expõe `P` e `sel`.

## Ajuda
- Textos em `app/ajuda.js` (`window.AJUDA`: id, cat, t, b em HTML, go opcional `[rótulo, ação]`), carregado antes do script principal. Pra mudar a ajuda, edite só esse arquivo.
- `helpModal(id)` (index.html, seção "ajuda"): lista por categoria + busca sem acento (`norm`) + conteúdo; botão "ir pra função" usa `HELPGO` (rf, cap, 3d, snd, exp, px). Abre com o botão `#helpBtn` (topo) ou F1.
- Cada seção do painel (`G2`) ganha um "?" quando a chave está em `HELPG` (mapa seção → tópico); o clique é pego na captura (`data-help`) pra não abrir/fechar o `<details>`.
- Primeira vez: toast de 6 s apontando pra Ajuda (localStorage `recorte:helpSeen`). `toast(texto, ms)` agora aceita duração.
- Ao criar uma função nova: adicione o tópico em ajuda.js, a seção em `HELPG` e, se tiver atalho, a linha em "Atalhos do teclado".

