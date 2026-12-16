# Recorte

Editor de vídeo com a qualidade da Adobe e a facilidade do CapCut. Feito em Electron, exporta com FFmpeg.

## Primeira vez

1. Instale o **Node.js LTS**: https://nodejs.org (é só avançar no instalador).
2. Abra esta pasta no **VS Code** (Arquivo → Abrir pasta → `Documentos\Recorte`).
3. Abra o terminal do VS Code (**Terminal → Novo terminal**) e rode:

```
npm install
```

Isso baixa o Electron e o FFmpeg (uns 250 MB, só na primeira vez).

## Abrir o editor

```
npm start
```

**F12** abre as ferramentas de desenvolvedor, útil se algo der erro.

## Gerar o instalador (.exe)

```
npm run dist
```

O instalador aparece na pasta `dist\`. Dá pra instalar e abrir pelo menu Iniciar, como qualquer programa.

## Como está organizado

| Arquivo | O que faz |
|---|---|
| `app/index.html` | A interface e toda a lógica do editor (timeline, efeitos, legendas, mixer) |
| `main.js` | Janela do programa, leitura de arquivos do disco, janelas de salvar e a exportação com FFmpeg |
| `preload.js` | Ponte segura entre a interface e o `main.js` (o que aparece como `window.native`) |
| `package.json` | Dependências e configuração do instalador |

## O que mudou em relação à versão do navegador

- **Exportação com FFmpeg:** MP4 H.264 + AAC, de 720p a 4K, quadro a quadro (não perde quadro), com escolha de qualidade e velocidade.
- **Mídia direto do disco:** os vídeos não são copiados pra dentro do programa. O projeto guarda o caminho do arquivo, então **não mova nem apague os originais** (se mover, é só importar de novo que ele reconecta).
- **Janelas de salvar do Windows** para vídeo, legendas `.srt` e projetos `.recorte`.
- **Som do vídeo final mixado fora do tempo real**, com limitador pra não estourar.

## Próximos passos planejados

- Legenda automática pela fala (Whisper rodando no PC)
- Efeitos na placa de vídeo (WebGL) pra chroma key e LUTs mais leves
- Cenas 3D com Three.js
- Prévia em resolução reduzida (proxy) pra vídeos 4K pesados
