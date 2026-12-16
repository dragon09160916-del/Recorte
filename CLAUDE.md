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
- Three.js 0.187 copiado em `app/vendor/three/` (import map no `<head>`). `TTFLoader` foi ajustado pra importar o opentype local. Fontes 3D em `app/fonts3d/` (OFL).
