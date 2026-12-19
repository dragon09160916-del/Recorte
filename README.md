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

## 3D

Botão **Cena 3D** na aba Mídia: texto 3D, formas e modelos `.glb`/`.gltf` (com animações, Draco e Meshopt), materiais (metal, ouro, vidro, neon…), 5 luzes prontas, sombra no chão e câmera com keyframes. Arraste na tela pra orbitar, roda do mouse aproxima, Shift + arrastar move a camada.

Também tem: **tela de vídeo** (TV, celular, tela curva, cartão, cubo, esfera mostrando um vídeo ou foto do projeto), **partículas** (poeira, neve, confete, faíscas, estrelas), efeito **explodir** com keyframe e 19 modelos prontos.

Cada cena aceita **vários objetos** (lista "Objetos na cena": texto, forma, modelo e tela, cada um com posição, giro, material e keyframes próprios) e **efeitos de câmera**: brilho (bloom) e profundidade de campo.

## Legenda automática

No botão **Legendas**, use **Gerar legenda automática**. O Whisper escuta o áudio do projeto (ou só do clipe selecionado) e cria as legendas com o tempo certo, no estilo escolhido. Roda no seu PC: cada modelo é baixado uma vez (Rápido ~100 MB, Equilibrado ~300 MB, Máximo ~1 GB, que precisa de placa de vídeo) e depois funciona sem internet.

## Remover fundo (IA)

Num clipe de vídeo ou foto, abra **Remover fundo (IA)** e clique em **Analisar e remover fundo**. O Recorte analisa o clipe uma vez (o modelo de ~25 MB é baixado na primeira vez) e guarda o resultado. Depois ajuste borda, dureza e suavização, ou use "Inverter" pra apagar a pessoa e deixar o fundo. Com "Fundo: Desfocado" vira um retrato; com outro vídeo numa trilha de baixo, troca o cenário.

## Rotação 3D e redução de ruído

- **Rotação 3D** em vídeos e fotos: inclinar, deitar, virar carta, girar sem parar, aproximar e perspectiva, com keyframes.
- **Reduzir ruído (IA)** no clipe de áudio ou vídeo: tira chiado e barulho de fundo da voz (Leve, Média ou Forte). Funciona sem internet.

## Reenquadrar pra vertical

O botão **Reenquadrar** (barra da timeline) transforma um vídeo horizontal em 9:16, 4:5 ou 1:1 e cria uma "câmera" que segue a pessoa (com IA) ou o movimento, sem bordas pretas. Escolha se a câmera é suave, normal ou ágil. Depois dá pra ajustar os keyframes de X à mão.

## Efeitos de voz

Selecione um clipe de áudio ou vídeo e abra **Efeitos de voz**: presets (eco, caverna, sala, estádio, robô, rádio, telefone, megafone, monstro, voz grossa/fina, esquilo, alien) e controles de tom, robô, distorção, eco e reverb. O **Equalizador** ajusta grave/médio/agudo. O que você ouve no preview é o que sai no vídeo.

## Músicas e efeitos sonoros

O botão **Músicas e efeitos sonoros** abre uma biblioteca criada pelo próprio Recorte, sem direitos autorais (pode usar até em vídeo monetizado):

- **27 efeitos**: whoosh, swoosh, zip, riser, glitch, impacto, explosão, braam, ba-dum-tss, pop, clique, ding, notificação, moeda, digitação, aplausos, boing e mais. ▶ ouve, + coloca no cursor.
- **Músicas** em 9 estilos (lo-fi, pop, eletrônica, trap, batidão, suspense, épico, calmo, inspirador). Escolha a duração (ou "tamanho do vídeo"), ouça e peça **outra versão** até gostar. Cada versão tem tom, andamento e melodia diferentes, com começo e final de verdade.

## Prévia leve (vídeos 4K pesados)

Vídeos acima de Full HD ganham sozinhos uma **prévia leve**: uma cópia pequena só pra editar, então o preview e a timeline ficam fluidos. A **exportação sempre usa o arquivo original**, em qualidade total. Na Mídia aparece "Prévia leve ✓" (ou ⚡ pra criar à mão). O botão **Prévia leve** na barra da timeline liga/desliga, cria pra todos os vídeos e mostra/apaga o espaço usado.

## Cor na placa de vídeo

Chroma key, LUTs, filtros e ajustes de cor rodam na placa de vídeo, em resolução cheia (antes o chroma e o LUT ficavam limitados a 960 px no preview). Em **Ajuste de cor** também tem: exposição, temperatura, tonalidade, realces, sombras, vinheta, nitidez e granulado, além do botão **Zerar ajustes**.

## Presets de exportação

Na hora de exportar, escolha onde o vídeo vai: **YouTube**, **YouTube 4K**, **Shorts**, **Reels/TikTok**, **Instagram feed**, **WhatsApp**, **Discord** ou **Personalizado**. O Recorte acerta formato, resolução e qualidade, avisa se o formato do projeto não bate (com botão pra mudar ou reenquadrar) e, no WhatsApp e no Discord, calcula a qualidade pra caber no limite de tamanho. A exportação usa a **placa de vídeo** quando tem (NVIDIA NVENC, Intel Quick Sync ou AMD AMF), que é bem mais rápida, e volta pro processador sozinha se a placa falhar.

Formatos: **MP4 H.264** (padrão), **MP4 HEVC/H.265** (metade do tamanho), **MOV ProRes 422** (pra editar em outro programa) e dois com **fundo transparente**: **MOV ProRes 4444** (Premiere, DaVinci, After Effects) e **WebM VP9** (OBS, web e o próprio Recorte).

## Rastreamento de movimento

Selecione um vídeo, desenhe um retângulo em volta do que quer seguir e clique em **Rastrear**: o Recorte segue o alvo quadro a quadro (posição e, se quiser, tamanho). Depois é só usar **+ Texto grudado**, **+ Emoji grudado** ou **Grudar** um clipe que já está por cima: ele acompanha o caminho e continua editável.

## IA com o Gemini (opcional)

O botão **✨ IA** usa o Gemini do Google com a **chave de cada pessoa** (grátis, criada no [Google AI Studio](https://aistudio.google.com/apikey)). A chave fica criptografada no computador e nunca vai no projeto. Ela lê a legenda do vídeo e faz:

- **Melhores momentos:** acha os trechos bons pra Shorts, Reels e TikTok e cria um projeto com cada um, já em 9:16 se você quiser.
- **Título, descrição e hashtags**, e os capítulos do YouTube.
- **Traduzir legendas** pra outra língua, mantendo os tempos (ou salvando um .srt).
- **Assistente que edita:** um chat no canto da tela. Você escreve “corta os silêncios”, “tira a parte em que falo do preço” ou “legenda amarela”, e ele mexe no projeto. Um Ctrl+Z desfaz o pedido inteiro.

## Recuperação de projeto

Além de salvar sozinho, o Recorte guarda **versões anteriores** do projeto a cada 3 minutos de edição, numa pasta separada (`%APPDATA%\Recorte\versoes`). Em **Projetos → Versões anteriores** dá pra restaurar ou abrir uma cópia. Se o editor travar ou cair, ele recarrega e avisa o horário do último salvamento. Projetos excluídos vão pra uma **lixeira** por 30 dias, e mídias que mudaram de pasta são achadas com **🔍 Procurar numa pasta**.

## Editor de curvas

Em **Posição e keyframes**, o botão **Editor de curvas** mostra o gráfico de cada animação e deixa escolher como cada trecho acelera: Linear, Suave, Acelerar, Desacelerar, Bem suave, Passar e voltar, Quicar, Elástico, Segurar ou uma curva sua, arrastando as alças. Dá pra arrastar os pontos no gráfico pra mudar o valor e o momento.

## Mixer, medidores e escopos

Perto do play ficam o **medidor de volume** geral e os botões **Mixer** e **Escopos**. O Mixer tem fader, mudo, solo e medidor por trilha, e no Master mostra o pico e o **LUFS** (o volume que YouTube e Spotify usam pra nivelar, em torno de −14). Os escopos mostram **forma de onda**, **parade RGB**, **vetorscópio** (com a linha da pele) e **histograma**, pra acertar a cor e a luz.

## Ajuda

O botão **Ajuda** (no topo, ou **F1**) explica cada função em poucas linhas, com busca e a lista de atalhos. Cada seção do painel de ajustes tem um **?** que abre direto a explicação daquela função. Os textos ficam em `app/ajuda.js`.

## Gerar o instalador (.exe)

Dê dois cliques em **gerar-instalador.bat** (ou rode `npm.cmd run dist`). Na primeira vez ele baixa o Electron pra Windows, então demora alguns minutos. O instalador sai em `dist\Recorte-Instalador-0.2.0.exe`: ele cria atalhos na área de trabalho e no menu Iniciar, deixa escolher a pasta e faz os arquivos `.recorte` abrirem no Recorte com dois cliques.

Como o app não tem certificado de assinatura (é pago), o Windows pode mostrar "O Windows protegeu o computador". É só clicar em **Mais informações** e depois em **Executar assim mesmo**.

## Atualização automática e como publicar uma versão nova

O Recorte instalado procura versão nova sozinho (na aba **Releases** deste repositório) e mostra um aviso com **Baixar** e **Reiniciar e atualizar**. Em **Sobre o Recorte** tem o botão **Procurar agora**.

Pra publicar uma versão:
1. Faça **Commit + Push** das mudanças.
2. Dê dois cliques em **publicar-versao.bat** e digite o número novo (ex.: `0.3.0`). Ele gera o instalador e abre a página de release do GitHub já preenchida.
3. Arraste os 3 arquivos da pasta `dist` (`Recorte-Instalador-X.exe`, `Recorte-Instalador-X.exe.blockmap` e `latest.yml`), escreva o que mudou e clique em **Publish release**.
4. Faça Commit + Push do `package.json` com a versão nova.

Quem tem uma versão anterior à 0.3.0 precisa instalar a 0.3.0 na mão uma vez; dali em diante, atualiza sozinho.

## Licença e créditos

O Recorte é **software livre**, sob a licença [GPL-3.0-or-later](LICENSE): qualquer um pode usar, estudar, modificar e compartilhar. Quem distribuir uma versão modificada precisa manter a mesma licença e abrir o código. A GPL vem do FFmpeg, que vai junto no instalador.

Feito por **dragon09160916-del**, programado junto com o **Claude**, IA da Anthropic. A lista completa de bibliotecas, modelos de IA e fontes de terceiros, com as licenças, está em [CREDITOS.md](CREDITOS.md) e na tela **Sobre o Recorte** (clique no logo, no canto de cima).

## Próximos passos planejados

- (lista cumprida! novas ideias entram aqui)
