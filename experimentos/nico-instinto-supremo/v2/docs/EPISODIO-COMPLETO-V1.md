# Nico, Instinto Supremo — episódio completo, roteiro V1

**Formato proposto:** 60 segundos, vertical 9:16, 60 FPS, animação procedural 2.5D.
**Estado:** primeira versão cronometrada para a animatic, a dublagem e a direção de áudio.
**Continuidade:** preservar Nico, a quadra e o despertar apresentados no teste V2.

## Revisão antes do episódio longo

### O que já está funcionando

- O desenho frontal e as proporções chibi sustentam uma identidade visual reconhecível.
- A quadra em perspectiva, a torcida, o relógio e as faixas de cor funcionam numa tela vertical.
- O close da pupila, o reflexo das bolas e a transição para cabelo prata e aura constroem um clímax claro.
- As cinco esquivas têm poses e trajetórias próprias. A folha de contato do QA ajuda a conferir se as bolas passam fora da silhueta.
- O motor está dividido em personagem, poses, rosto, física, câmera, transformação, cenário, efeitos, áudio, legendas, roteiro, render e controle de qualidade.
- O arquivo final V2 foi conferido em 1080×1920, 60 FPS, 12 segundos e 48 kHz estéreo.
- Com amostragem igual, o plano mediano V2 mede 0,40 s e a referência 0,33 s. O áudio mede −14,04 LUFS na V2 e −14,10 LUFS na referência.

### O que falta para contar um episódio

- A V2 conta o momento de transformação em 12 segundos. Ainda não mostra preparação, regra, virada e desfecho.
- Precisamos mostrar por que o Nico se importa com essa partida e qual regra transforma a vitória em risco.
- As cinco esquivas ocupam cerca de 2,7 segundos no teaser. A versão longa pode abrir espaço entre elas, variar os eixos e mostrar antecipação e recuperação.
- O rival, o árbitro e o time precisam reagir com intenções e vozes distintas.
- Mais quadros em movimento não garantem que o corpo pareça vivo. Vamos julgar apoio dos pés, peso, pausas, trajetórias e legibilidade de cada ação nos quadros renderizados.
- Novas falas exigem novas vozes, alinhamento das legendas e uma mixagem completa. O áudio atual cobre somente o teste curto.
- A renderização nativa da V2 depende da configuração atual de fonte e GPU. Precisamos registrar essa dependência e a opção CPU no pacote.
- O relatório antigo tratava vídeos a 60 FPS como se fossem 30 ao calcular o tempo. Corrigimos a amostragem antes de comparar. Os dados revisados estão em qa/comparativo-medicoes-v2.json.
- A contagem de cortes e diferenças visuais descreve atividade de imagem. Ela não mede naturalidade, atuação ou qualidade da história.

### Critérios para o próximo corte

1. Mostrar a regra da linha antes da transformação e retomá-la no desfecho.
2. Dar trajetória e momento de maior risco visíveis a cada bola.
3. Fazer cada esquiva ter preparação, transferência de peso, passagem da bola e recuperação.
4. Variar ângulo, distância, duração e direção das cinco esquivas.
5. Sincronizar o silêncio da transformação, a explosão musical, os impactos e a voz.
6. Garantir que o gag final resulte de uma regra que o público já viu.
7. Manter as palavras importantes legíveis em tela pequena.

## Roteiro cronometrado

### 00:00–00:04 | Último ponto

**Imagem:** plano aberto da quadra. Apito. O placar mostra o último ponto. Uma bola cruza perto da lente. Nico é o único da equipe ainda em pé.

**Árbitro:** “Último vivo! Esse ponto decide o jogo!”

**Som:** torcida e reverberação curta de ginásio. Pancada grave quando revelamos Nico. A trilha começa contida.

### 00:04–00:08 | O time depende dele

**Imagem:** três colegas são eliminados em cortes breves. Oito acompanha a saída deles e encara Nico do outro lado.

**Narrador:** “O time inteiro depende do Nico.”

**Rival Oito:** “Cinco bolas. Uma chance!”

**Som:** três impactos secos. Reduzir a torcida durante a fala do rival.

### 00:08–00:12 | A linha

**Imagem:** close baixo do tênis na faixa branca. O árbitro aponta para ela. Uma bola rola e para junto do pé.

**Árbitro:** “Pisou fora, perdeu!”

**Som:** apito curto. A música sustenta uma nota enquanto a bola rola.

### 00:12–00:17 | O cerco

**Imagem:** a câmera percorre o semicírculo rival. Cinco jogadores levantam uma bola cada, distribuídos em profundidade. Close nas mãos; reverso para os olhos do Nico.

**Rival Oito:** “Então… cinco de uma vez!”

**Nico:** “Cinco? Agora?”

**Som:** cinco batimentos espaçados aceleram. Whoosh estéreo acompanha cada lançamento.

### 00:17–00:22 | O tempo cede

**Imagem:** a câmera segue a primeira bola rente ao piso. O movimento desacelera. Nico abaixa o centro de gravidade, inspira e fecha os olhos.

**Narrador:** “Cinco bolas na sua direção. Sem saída… fecha os olhos.”

**Som:** a trilha recua por um instante. Respiração e batimento grave. Deixar espaço antes da explosão.

### 00:22–00:29 | Instinto Supremo

**Imagem:** macro no olho fechado. Ao abrir a pupila, o reflexo mostra cinco bolas. As mechas e a faixa reagem ao vento, pequenas pedras sobem e o ambiente ganha cor azul. A mudança no cabelo avança de ciano para prata. A onda de energia alcança a torcida. Nico firma os pés e assume uma pose baixa.

**Narrador:** “INSTINTO SUPREMO!”

**Som:** subgrave e eletricidade. A guitarra, a bateria e os metais entram no mesmo impacto da transformação. Trilha original criada para o episódio.

### 00:29–00:45 | Cinco esquivas

Reservar aproximadamente três segundos por esquiva. Variar a duração de cada uma e seguir a bola com a câmera.

| Tempo | Ação e enquadramento |
|---|---|
| 00:29–00:32 | Primeira bola na diagonal. Nico transfere o peso e inclina ombro e quadril em direções opostas. Plano médio lateral e impacto seco no pico. |
| 00:32–00:35 | Segunda passa alta. Ele agacha, firma um pé e gira o tronco. Contra-plongée; bola perto da lente. |
| 00:35–00:38 | Terceira raspa a quadra. Nico salta. A câmera acompanha o tênis e inclina para revelar a bola atrás. |
| 00:38–00:42 | Quarta cruza de trás para frente. Nico gira o quadril, o peito acompanha e a cabeça chega por último. Whip-pan reverso e impacto breve. |
| 00:42–00:45 | Quinta chega pelo lado. Nico pivota e a bola passa atrás da faixa. Plano sobre o ombro rival; abafar o som na passagem. |

**Torcida:** “Uma! Duas! Três! Quatro! Cinco!”

**Som:** panning de cada bola, chamados posicionados na torcida e música resolvendo depois da quinta esquiva.

### 00:45–00:51 | Quase vitória

**Imagem:** as cinco bolas quicam atrás de Nico. Ele abre os olhos e relaxa os ombros. Uma volta de câmera revela a equipe.

**Narrador:** “Ele desviou de todas!”

**Time:** comemora.

**Som:** palmas e retomada da trilha.

### 00:51–00:56 | Uma última bola

**Imagem:** Oito arremessa uma bola extra em arco, por trás. Nico está perto da linha. O plano mantém bola e tênis visíveis juntos. Nico a percebe tarde, agarra a bola e o impulso leva o corpo além da faixa.

**Rival Oito:** “Atrás!”

**Som:** batimento curto, whoosh e contato da bola com a mão. Cortar a música para a aterrissagem.

### 00:56–01:00 | A regra volta

**Imagem:** close do tênis além da linha. O árbitro aponta para fora. Nico segura a bola e encara seu pé. No último instante, outra bola cruza a lente e puxa o movimento de volta ao primeiro quadro.

**Árbitro:** “Pé fora. Eliminado!”

**Nico:** “Mas eu peguei!”

**Som:** apito, breve pausa e toque cômico de percussão.

## Plano de produção

1. Gravar as vozes separadas em português brasileiro. Usar Mako no Gemini 3.8 Flash TTS para o narrador.
2. Aprovar as leituras e gerar os tempos exatos das palavras para as legendas.
3. Estender a direção de câmera e a transformação para 60 segundos. Reutilizar princípios e conceitos de pose da V2 e criar as ações deste roteiro.
4. Mixar narração, personagens, música, torcida, batimentos, whooshes e apito em buses independentes a 48 kHz.
5. Fazer uma animatic e prévia de poses. Corrigir enquadramento, apoio, perspectiva e continuidade antes do render final.
6. Revisar as cinco esquivas quadro a quadro e assistir à história inteira em velocidade normal.

## Escolha narrativa desta versão

O roteiro estabelece a linha lateral como regra no início. No clímax, Nico agarra a bola de surpresa e cruza a linha. Essa é uma proposta inicial de gag, pronta para virar animatic. A altura das falas e os intervalos de ação poderão mudar quando a dublagem for aprovada.
