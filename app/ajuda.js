// Recorte · textos da Ajuda
// Cada tópico: id, cat (grupo na lista), t (título), b (HTML curto), go (opcional: botão que abre a função).
// Pra editar a ajuda, é só mexer aqui. Os "?" do painel apontam pra estes ids (veja HELPG no index.html).
window.AJUDA = [
  { id: 'inicio', cat: 'Começando', t: 'Primeiros passos', b: `
<ol>
<li>Clique em <b>Importar arquivos</b> (ou arraste vídeos, fotos e músicas pra coluna <b>Mídia</b>).</li>
<li>Em cada arquivo: <b>+ Principal</b> coloca no fim da trilha principal; <b>+ Sobrepor</b> coloca no cursor, numa trilha por cima; <b>+ Trilha de áudio</b> pra músicas.</li>
<li>Clique num clipe da timeline: os ajustes dele aparecem na coluna da direita.</li>
<li><kbd>Espaço</kbd> toca e pausa. Quando estiver pronto, clique em <b>Exportar</b>, no canto de cima.</li>
</ol>
<p class="tip">Tudo é salvo sozinho. Os <b>?</b> ao lado de cada seção do painel abrem a explicação daquela função.</p>` },

  { id: 'timeline', cat: 'Começando', t: 'Timeline, cortes e trilhas', b: `
<ul>
<li><b>Mover:</b> arraste o clipe. <b>Encurtar:</b> puxe a borda esquerda ou direita.</li>
<li><b>Dividir</b> (<kbd>S</kbd>) corta no cursor. <b>Apagar</b> (<kbd>Del</kbd>) tira o clipe; <b>Apagar e fechar</b> (<kbd>Shift</kbd>+<kbd>Del</kbd>) também puxa o resto pra fechar o buraco.</li>
<li><b>Vários de uma vez:</b> <kbd>Ctrl</kbd>/<kbd>Shift</kbd> + clique, arraste um retângulo no fundo da timeline, ou <kbd>Ctrl</kbd>+<kbd>A</kbd>. Dá pra copiar, recortar e colar (<kbd>Ctrl</kbd>+<kbd>C</kbd>/<kbd>X</kbd>/<kbd>V</kbd>).</li>
<li><b>Ímã:</b> gruda os clipes nas bordas e nos marcadores. <b>Marcador</b> (<kbd>M</kbd>) marca um ponto (por exemplo, uma batida da música).</li>
<li><b>Trilhas:</b> as de cima aparecem na frente das de baixo. O botão <b>Trilha</b> cria uma nova. No nome da trilha: olho (mostrar), cadeado (travar), som (mudo). Clicar no nome abre o mixer.</li>
</ul>` },

  { id: 'projetos', cat: 'Começando', t: 'Projetos e salvamento', b: `
<ul>
<li>O Recorte salva sozinho enquanto você edita. <kbd>Ctrl</kbd>+<kbd>S</kbd> força um salvamento na hora.</li>
<li>Em <b>Projetos</b>: criar um novo, abrir outro, ou baixar o projeto como arquivo <b>.recorte</b> (pra backup ou pra levar pra outro PC). Marque <b>Incluir mídias</b> pra levar os vídeos junto, dentro do arquivo.</li>
<li>No Recorte instalado, dois cliques num arquivo <b>.recorte</b> abre o projeto.</li>
<li><b>Excluir</b> manda o projeto pra <b>Lixeira</b> (no fim da janela Projetos). Ele fica lá 30 dias, dá pra restaurar.</li>
</ul>
<p class="tip">As mídias ficam onde estão no disco: não mova nem apague os vídeos originais de um projeto em andamento.</p>` },

  { id: 'recuperar', cat: 'Começando', t: 'Recuperar projeto (versões, travamento, mídia sumida)', go: ['Abrir versões anteriores', 'ver'], b: `
<ul>
<li><b>Versões anteriores:</b> enquanto você edita, o Recorte guarda uma cópia do projeto a cada 3 minutos. Em <b>Projetos → Versões anteriores</b> dá pra <b>Restaurar</b> (o jeito atual também fica guardado, então nada se perde) ou <b>Abrir cópia</b> (vira um projeto novo, sem mexer no atual). Use <b>📌 Guardar esta versão agora</b> antes de uma mudança grande.</li>
<li>As versões vão ficando espaçadas: todas das últimas 2 horas, uma por hora nos últimos 2 dias e uma por dia até 30 dias. As que você guarda com 📌 não somem.</li>
<li><b>Se o Recorte travar ou fechar sozinho:</b> ele recarrega e mostra um aviso com o horário do último salvamento. Perde no máximo os últimos segundos. Se ele ficar sem responder, aparece a opção <b>Esperar</b> ou <b>Recarregar o editor</b>.</li>
<li>Fechar a janela sempre espera o salvamento terminar.</li>
<li><b>Mídia sumiu</b> (você moveu ou renomeou a pasta): no painel Mídia aparece o aviso. Clique em <b>🔍 Procurar numa pasta</b> e escolha uma pasta acima de onde os arquivos estão. O Recorte procura pelo nome nas subpastas e religa tudo.</li>
<li>Se um projeto sumir da lista, ele aparece em <b>Projetos → Encontrados nas cópias de segurança</b>, com o botão <b>Recuperar</b>.</li>
</ul>
<p class="tip">As cópias ficam numa pasta separada no computador, fora da lista de projetos. As mídias não são copiadas: só a edição.</p>` },
  { id: 'formato', cat: 'Começando', t: 'Formato do vídeo (16:9, 9:16…)', b: `
<ul>
<li>O seletor no topo (<b>16:9</b>) muda o formato: 9:16 pra Reels/TikTok/Shorts, 1:1 quadrado, 4:5 pro feed.</li>
<li>Passou um vídeo horizontal pra vertical? O <b>Reenquadrar</b> faz a câmera seguir a pessoa sozinho.</li>
<li>Em <b>Fundo e mesclagem</b> você escolhe o que aparece nas sobras: fundo desfocado do próprio vídeo ou uma cor.</li>
</ul>`, go: ['Reenquadrar', 'rf'] },

  { id: 'camadas', cat: 'Edição', t: 'Camadas (o que fica na frente)', b: `
<ul>
<li>A trilha de cima aparece na frente das de baixo. Vídeos e fotos podem ficar na frente dos textos.</li>
<li>Selecione um clipe e use <b>Camadas</b>: <b>Pra frente</b>, <b>Pra trás</b>, <b>Frente de tudo</b> e <b>Trás de tudo</b>. Se precisar, o Recorte cria a trilha nova sozinho e apaga a que ficou vazia.</li>
<li>Atalhos: <kbd>Ctrl</kbd>+<kbd>]</kbd> pra frente e <kbd>Ctrl</kbd>+<kbd>[</kbd> pra trás (com <kbd>Shift</kbd>: de tudo).</li>
<li>Pra mudar uma trilha inteira de lugar, clique no nome dela e use <b>Camada pra frente</b> ou <b>Camada pra trás</b>.</li>
</ul>
<p class="tip">O vídeo principal é sempre a camada de baixo, e os textos ficam acima dele pra não sumirem atrás.</p>` },

  { id: 'velocidade', cat: 'Edição', t: 'Velocidade e câmera lenta', b: `
<ul>
<li>Selecione o clipe e use os botões de <b>Velocidade</b> (0.25× a 4×) ou o controle <b>Personalizada</b>.</li>
<li><b>Curva</b> faz rampas (acelerar ou desacelerar aos poucos).</li>
<li><b>Mantendo o tom da voz</b>: acelera sem a voz ficar fina (ou grossa, na câmera lenta).</li>
<li>Na trilha principal, os clipes que vêm depois andam junto pra não abrir buraco.</li>
</ul>` },

  { id: 'keyframes', cat: 'Edição', t: 'Keyframes (animar posição, tamanho…)', b: `
<ol>
<li>Coloque o cursor no momento em que a animação começa e ajuste <b>Posição e keyframes</b> (posição, tamanho, giro, opacidade).</li>
<li>Clique no losango ◆ ao lado do valor pra marcar um keyframe (ou <kbd>K</kbd> pra marcar tudo).</li>
<li>Ande com o cursor e mude o valor: o Recorte cria o movimento entre os dois pontos.</li>
<li><b>Editor de curvas</b> (botão embaixo dos keyframes): escolha como cada trecho acelera. Tem Linear, Suave, Acelerar, Desacelerar, Bem suave, Passar e voltar, Quicar, Elástico, Segurar e Personalizada (arraste as duas alças). No gráfico, dá pra arrastar os pontos pra mudar o valor e o momento.</li>
</ol>
<p class="tip">Dá pra arrastar o texto ou a foto direto na tela de preview. Os trechos sem curva própria usam o botão Suave/Linear do clipe.</p>` },

  { id: 'rastreio', cat: 'Edição', t: 'Rastreamento de movimento (grudar em algo que se mexe)', b: `
<ol>
<li>Selecione o vídeo e pare o cursor num quadro em que o alvo aparece bem (um rosto, uma bola, uma placa).</li>
<li>Em <b>Rastreamento de movimento</b>, clique em <b>Escolher o alvo</b> e desenhe um retângulo em volta dele, na tela.</li>
<li>Clique em <b>Rastrear</b>. Marque <b>Seguir o tamanho</b> se ele chega perto ou se afasta, e <b>pra trás também</b> pra cobrir o começo do clipe.</li>
<li>Pronto: aparece a linha azul do caminho. Use <b>+ Texto grudado</b>, <b>+ Emoji grudado</b>, ou escolha um clipe que já está por cima e clique em <b>Grudar</b>.</li>
</ol>
<p class="tip">O clipe grudado mantém a distância que tinha do alvo e ganha keyframes de posição (dá pra ajustar depois). Funciona melhor com alvos com detalhe e contraste; se perder o alvo, o Recorte guarda o caminho até ali.</p>` },

  { id: 'transicoes', cat: 'Edição', t: 'Transições e fade', b: `
<ul>
<li>Encoste um clipe no fim de outro, na mesma trilha. Depois, em <b>Transição de entrada</b>, escolha o efeito e a duração.</li>
<li><b>Fade</b> faz o clipe aparecer e sumir aos poucos (imagem e som juntos).</li>
</ul>` },

  { id: 'texto', cat: 'Edição', t: 'Textos, modelos e elementos', b: `
<ul>
<li><b>Texto</b> cria um texto no cursor. Duplo clique no texto, na tela, pra editar.</li>
<li><b>Modelos</b> traz títulos prontos; <b>Elementos</b> traz formas e figurinhas.</li>
<li><b>Animação de entrada</b> faz o texto surgir (pop, digitando…).</li>
<li><b>Suas fontes:</b> em <b>Minhas fontes</b> → <b>Importar fonte</b> (.ttf, .otf). Elas ficam salvas pros próximos projetos.</li>
</ul>` },

  { id: 'legendas', cat: 'Edição', t: 'Legendas (automáticas ou digitadas)', b: `
<ul>
<li>Clique em <b>Legendas</b>. A <b>Legenda automática</b> escuta o áudio e escreve tudo com o tempo certo. Roda no seu PC: o modelo é baixado só na primeira vez (o "Rápido" tem uns 100 MB).</li>
<li>Prefere digitar? Cole o texto, aperte play e marque cada frase com <kbd>Enter</kbd> enquanto o vídeo toca.</li>
<li><b>Estilo de todas as legendas</b> muda a fonte, a cor e a posição de uma vez só.</li>
</ul>`, go: ['Abrir Legendas', 'cap'] },

  { id: 'pip', cat: 'Edição', t: 'Picture-in-picture, máscara e mesclagem', b: `
<ul>
<li>Use <b>+ Sobrepor</b> pra pôr um vídeo por cima de outro e <b>Picture-in-picture</b> pra mandar pro canto com um clique.</li>
<li><b>Máscara e borda</b> recorta em círculo, retângulo arredondado etc., com borda colorida.</li>
<li><b>Mesclagem</b> combina a camada com a de baixo (clarear, multiplicar, sobrepor…).</li>
</ul>` },

  { id: 'cor', cat: 'Cor e efeitos', t: 'Cor, filtros e LUTs', b: `
<ul>
<li><b>Ajuste de cor:</b> brilho, contraste, saturação, exposição, temperatura (mais quente ou mais frio), tonalidade, realces, sombras, vinheta, nitidez e granulado. <b>Zerar ajustes</b> volta ao original.</li>
<li><b>Filtro:</b> estilos prontos (Cinema, Vintage, P&amp;B…).</li>
<li><b>LUT:</b> em <b>Meus LUTs</b>, importe arquivos <b>.cube</b> (os mesmos do Premiere e do DaVinci) e aplique no clipe.</li>
</ul>
<p class="tip">Tudo isso roda na placa de vídeo, em resolução cheia.</p>` },

  { id: 'escopos', cat: 'Cor e efeitos', t: 'Escopos de cor', b: `
<ul>
<li>O botão <b>Escopos</b> (perto do play) abre um painel sobre o preview. Arraste pela barra de cima pra mudar de lugar.</li>
<li><b>Forma de onda:</b> o brilho da imagem, da esquerda pra direita. 0 é preto, 100 é branco; o que encosta nos limites perde detalhe.</li>
<li><b>Parade:</b> a mesma coisa separada em vermelho, verde e azul. Bom pra achar uma cor dominando (um branco que puxa pro azul, por exemplo).</li>
<li><b>Vetorscópio:</b> a cor e a saturação. Quanto mais longe do centro, mais saturado. A linha tracejada é a da <b>pele</b>: rostos ficam naturais perto dela.</li>
<li><b>Histograma:</b> quanto da imagem está em cada brilho. Avisa quando tem branco ou preto estourado.</li>
</ul>` },

  { id: 'chroma', cat: 'Cor e efeitos', t: 'Chroma key (fundo verde)', b: `
<ol>
<li>Ponha o vídeo com fundo verde numa trilha <b>acima</b> do fundo novo.</li>
<li>Em <b>Chroma key</b>, ligue e clique em <b>Escolher cor na tela</b>; depois clique no verde do vídeo.</li>
<li>Ajuste a força até o verde sumir e a suavidade pra borda ficar natural.</li>
</ol>
<p class="tip">Fundo azul também funciona: é só escolher a cor azul.</p>` },

  { id: 'fundo', cat: 'Cor e efeitos', t: 'Remover fundo com IA (sem tela verde)', b: `
<ul>
<li>Em <b>Remover fundo (IA)</b>, ligue: o Recorte analisa o vídeo e separa a pessoa do fundo. A primeira análise demora um pouco; depois fica salva.</li>
<li>Coloque o que quiser numa trilha abaixo pra virar o novo fundo, ou use as opções do painel pra desfocar o fundo original.</li>
<li>Funciona melhor com uma pessoa bem visível.</li>
</ul>` },

  { id: 'rot3d', cat: 'Cor e efeitos', t: 'Rotação 3D (fotos, vídeos, textos e elementos)', b: `
<ul>
<li>Em <b>Rotação 3D</b>, gire o clipe pra frente/trás e pros lados, aproxime ou afaste, e ajuste a perspectiva. Funciona em fotos, vídeos, textos e elementos.</li>
<li>Atalhos prontos: Inclinar, Deitar, <b>Virar carta</b> (cria a animação a partir do cursor) e <b>Girar sem parar</b>.</li>
<li>Dá pra animar com keyframes ◆. Textos e elementos ficam legíveis mesmo de costas.</li>
</ul>` },

  { id: 'cena3d', cat: 'Cor e efeitos', t: 'Cena 3D (textos, formas, modelos)', b: `
<ul>
<li><b>Cena 3D</b> cria textos e formas 3D (metal, vidro, neon…), com luz e câmera.</li>
<li>Importe modelos <b>.glb</b>/<b>.gltf</b>, ponha vídeos em "telas" dentro da cena, e adicione partículas e explosões.</li>
<li><b>Efeitos de câmera:</b> desfoque de profundidade e brilho.</li>
</ul>`, go: ['Criar Cena 3D', '3d'] },

  { id: 'audio', cat: 'Áudio', t: 'Som, mixer e batidas', b: `
<ul>
<li>Em <b>Som</b>: volume, fade e <b>abaixar quando alguém fala</b> (bom pra música de fundo).</li>
<li><b>Separar áudio</b> põe o som do vídeo numa trilha própria (dá pra juntar de volta).</li>
<li>Clique no nome de uma trilha pra abrir o <b>mixer</b> com o volume de cada uma.</li>
<li><b>Batidas</b> marca as batidas da música na timeline, pra cortar no ritmo com o Ímã.</li>
</ul>` },

  { id: 'mixer', cat: 'Áudio', t: 'Mixer e medidores de volume', b: `
<ul>
<li>O medidor perto do play mostra o volume geral (L e R). Clique nele, ou em <b>Mixer</b>, pra abrir o Mixer.</li>
<li>No Mixer, cada trilha tem um fader (volume), <b>M</b> (mudo) e <b>S</b> (solo: só ela toca no preview), além do medidor.</li>
<li>Cores: verde é seguro, amarelo é alto e vermelho estoura (o som distorce). Se acender <b>ESTOUROU</b>, abaixe o volume.</li>
<li><b>LUFS</b> é o volume que a gente sente. YouTube e Spotify nivelam perto de <b>−14 LUFS</b>: acima disso eles abaixam o seu vídeo, e bem abaixo ele fica baixinho perto dos outros.</li>
</ul>` },

  { id: 'voz', cat: 'Áudio', t: 'Efeitos de voz e equalizador', b: `
<ul>
<li>Em <b>Efeitos de voz</b>: presets prontos (robô, rádio, telefone, monstro, eco, caverna…) ou os controles de tom, eco, reverb e distorção.</li>
<li><b>Equalizador:</b> grave, médio e agudo. "Voz mais clara" é um bom começo pra narração.</li>
<li>O que você ouve no preview é o que sai no vídeo.</li>
</ul>` },

  { id: 'ruido', cat: 'Áudio', t: 'Reduzir ruído da voz (IA)', b: `
<ul>
<li>Em <b>Reduzir ruído (IA)</b>, escolha a força e clique em <b>Limpar a voz</b>: tira chiado, vento e barulho de fundo.</li>
<li>O Recorte cria uma cópia limpa e mantém o original; dá pra voltar quando quiser.</li>
</ul>` },

  { id: 'musica', cat: 'Áudio', t: 'Músicas e efeitos sonoros livres', b: `
<ul>
<li>O botão <b>Músicas e efeitos sonoros</b> tem 27 efeitos (whoosh, pop, impacto…) e músicas em 9 estilos.</li>
<li>Nas músicas: escolha o estilo e a duração (ou "tamanho do vídeo"), ouça e peça <b>Outra versão</b> até gostar.</li>
<li>Tudo é criado pelo próprio Recorte, sem direitos autorais: pode usar até em vídeo monetizado.</li>
</ul>`, go: ['Abrir a biblioteca', 'snd'] },

  { id: 'assistente', cat: 'IA', t: 'Assistente que edita', b: `
<ul>
<li>Em <b>✨ IA → 💬 Assistente que edita</b> abre um chat no canto da tela. Escreva o que quer e ele mexe no projeto enquanto você vê.</li>
<li>Exemplos: “corta os silêncios”, “tira a parte em que eu falo do preço”, “deixa a legenda amarela e maior”, “põe transição suave entre os clipes”, “abaixa a música quando eu falo”, “deixa as cores mais vivas”, “coloca o título ‘Minha viagem’ no começo”, “deixa o segundo vídeo 2x mais rápido”.</li>
<li>Tudo o que ele faz num pedido sai com <b>um Ctrl+Z</b>, ou no botão <b>↩ Desfazer</b> da resposta. Embaixo da resposta aparece a lista do que mudou.</li>
<li><b>Cortar silêncios</b> é feito pelo próprio Recorte, ouvindo o áudio da trilha principal: ele tira as pausas maiores que meio segundo e junta tudo, levando junto legendas, textos e marcadores.</li>
<li>Pra entender “a parte em que eu falo de…”, ele precisa da <b>legenda</b> do vídeo. Sem legenda, ele sugere fazer a automática.</li>
<li>Se ele não souber fazer algo, ele avisa em vez de inventar. Ele continua a conversa, então dá pra dizer “mais um pouco” ou “agora no outro vídeo”.</li>
</ul>
<p class="tip">Pro Gemini vai só texto: a lista dos clipes (nomes, tempos e ajustes) e as legendas. Nada de vídeo, áudio ou imagem.</p>`, go: ['Abrir o assistente', 'asst'] },
  { id: 'ia', cat: 'IA', t: 'IA com o Gemini (melhores momentos, títulos, tradução)', b: `
<ul>
<li>Clique em <b>✨ IA</b> lá em cima. Na primeira vez, ele pede uma <b>chave do Gemini</b>: é grátis (com limite por dia). Crie no <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> em <b>Create API key</b>, copie e cole no Recorte.</li>
<li>A IA entende o vídeo pelo que é <b>falado</b>, então o projeto precisa de legenda. Faça a <b>legenda automática</b> antes. Se não quiser legenda no vídeo final, esconda a trilha Legendas (👁).</li>
<li><b>✂️ Melhores momentos:</b> escolha a duração e quantos trechos quer. Pra cada um: <b>▶ Ver</b> toca só o trecho, <b>📍 Marcar</b> põe o começo e o fim na régua, e <b>✂️ Virar projeto</b> cria um projeto novo só com ele (já em pé, 9:16, se quiser). O original não muda.</li>
<li><b>📝 Título, descrição e hashtags:</b> escolha onde vai postar. No YouTube, em vídeos com mais de 1:30, também vêm os <b>capítulos</b> prontos pra colar na descrição.</li>
<li><b>🌎 Traduzir legendas:</b> troca o texto das legendas (Ctrl+Z desfaz) ou só salva um .srt traduzido. O tempo de cada legenda não muda.</li>
<li>Se der “limite grátis acabou”, espere um pouco ou até o dia seguinte. Em <b>Chave e modelo</b> dá pra trocar o modelo; o Flash é o que mais rende no plano grátis.</li>
</ul>
<p class="tip">🔒 Cada pessoa usa a própria chave. Ela fica criptografada no computador e nunca vai nos projetos nem no GitHub. O Recorte manda pro Gemini só o texto das legendas e o nome do projeto. No plano grátis, o Google pode usar isso pra melhorar os produtos dele.</p>`, go: ['Abrir a IA', 'ia'] },

  { id: 'exportar', cat: 'Exportar e desempenho', t: 'Exportar e presets', b: `
<ul>
<li>Clique em <b>Exportar</b> e escolha onde o vídeo vai: YouTube, Shorts, Reels/TikTok, Instagram, WhatsApp, Discord… O Recorte acerta formato, resolução e qualidade.</li>
<li>Se o formato do projeto não bater com o preset, ele avisa e oferece mudar ou reenquadrar.</li>
<li>No WhatsApp e no Discord, ele calcula a qualidade pra caber no limite de tamanho.</li>
<li><b>Personalizado</b> deixa você escolher tudo à mão.</li>
<li><b>Codificador:</b> no Automático, o Recorte usa a placa de vídeo (NVIDIA, Intel ou AMD), que exporta bem mais rápido. Se ela falhar, ele refaz pelo processador sozinho. No fim, aparece quanto tempo levou.</li>
</ul>`, go: ['Exportar agora', 'exp'] },
  { id: 'formatos', cat: 'Exportar e desempenho', t: 'Formatos: HEVC, ProRes e fundo transparente', b: `
<ul>
<li><b>MP4 · H.264:</b> o padrão, abre em qualquer lugar.</li>
<li><b>MP4 · HEVC (H.265):</b> mesma qualidade com mais ou menos metade do tamanho. Bom pra guardar e pra 4K. Abre no celular, no Windows 10/11, no Mac e nas redes; alguns programas antigos não abrem. Usa a placa de vídeo se ela fizer HEVC.</li>
<li><b>MOV · ProRes 422:</b> pra continuar editando em outro programa (Premiere, DaVinci, Final Cut) quase sem perder qualidade. O arquivo fica bem grande. Em Qualidade dá pra escolher LT, 422 ou HQ.</li>
<li><b>Fundo transparente:</b> sai só o que você colocou por cima (textos, elementos, logo, pessoa recortada), sem fundo. Pra usar por cima de outro vídeo.
<ul><li><b>MOV · ProRes 4444</b> pra Premiere, DaVinci, After Effects e Final Cut.</li><li><b>WebM · VP9</b> é leve: OBS, sites, navegador e o próprio Recorte (importe e use <b>+ Sobrepor</b>).</li></ul></li>
<li>Pra ter transparência, nada pode cobrir a tela toda: esconda a trilha do fundo (👁), ou use <b>chroma key</b> ou <b>remover fundo</b>. A janela de exportação mostra quanto do quadro atual vai ficar transparente.</li>
</ul>
<p class="tip">Na tela do editor o fundo continua preto; ele só fica transparente no arquivo. WhatsApp e Discord sempre saem em MP4 H.264, pra caber no limite e abrir em qualquer celular.</p>`, go: ['Exportar agora', 'exp'] },

  { id: 'proxy', cat: 'Exportar e desempenho', t: 'Prévia leve (vídeos 4K pesados)', b: `
<ul>
<li>Vídeos acima de Full HD ganham sozinhos uma cópia pequena só pra editar: o preview fica leve.</li>
<li>A exportação usa sempre o arquivo original, em qualidade total.</li>
<li>O botão <b>Prévia leve</b> (barra da timeline) liga e desliga, cria a cópia de todos os vídeos e mostra o espaço usado. O <b>⚡</b> no vídeo cria a cópia de um só.</li>
</ul>`, go: ['Abrir Prévia leve', 'px'] },

  { id: 'atualizar', cat: 'Exportar e desempenho', t: 'Atualizações', b: `
<ul>
<li>O Recorte instalado procura versão nova sozinho quando abre. Se tiver, aparece um aviso no canto: <b>Baixar</b>, <b>O que mudou?</b> ou <b>Depois</b>.</li>
<li>Ele baixa só o que mudou. Quando terminar, clique em <b>Reiniciar e atualizar</b>: o projeto é salvo antes. Se preferir, a atualização instala sozinha quando você fechar o Recorte.</li>
<li>Em <b>Sobre o Recorte</b> (clique no logo): <b>Procurar agora</b> e a opção de desligar a busca automática.</li>
</ul>
<p class="tip">As versões vêm da aba Releases do repositório do Recorte no GitHub.</p>` },

  { id: 'atalhos', cat: 'Exportar e desempenho', t: 'Atalhos do teclado', b: `
<div class="keys">
<kbd>Espaço</kbd><span>Play / pausa</span>
<kbd>S</kbd><span>Dividir no cursor</span>
<kbd>Del</kbd><span>Apagar</span>
<kbd>Shift Del</kbd><span>Apagar e fechar o buraco</span>
<kbd>D</kbd><span>Duplicar</span>
<kbd>K</kbd><span>Keyframe em tudo</span>
<kbd>M</kbd><span>Marcador</span>
<kbd>Ctrl ]</kbd><span>Camada pra frente (com Shift: frente de tudo)</span>
<kbd>Ctrl [</kbd><span>Camada pra trás (com Shift: trás de tudo)</span>
<kbd>← →</kbd><span>Quadro a quadro (com Shift: 1 segundo)</span>
<kbd>Home</kbd><span>Voltar pro começo</span>
<kbd>Ctrl Z</kbd><span>Desfazer</span>
<kbd>Ctrl Y</kbd><span>Refazer (ou Ctrl Shift Z)</span>
<kbd>Ctrl C / X / V</kbd><span>Copiar, recortar, colar</span>
<kbd>Ctrl A</kbd><span>Selecionar tudo</span>
<kbd>Esc</kbd><span>Tirar a seleção</span>
<kbd>Ctrl S</kbd><span>Salvar agora</span>
<kbd>F1</kbd><span>Abrir esta ajuda</span>
</div>` },
];
