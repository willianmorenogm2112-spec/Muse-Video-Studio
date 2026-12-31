# Nico 01 · Um passo pra trás

[Assistir ao episódio](Nico-01.mp4) · 60 segundos, 720 × 1280, 60 fps, português brasileiro.

A aposta de Oito parece impossível. A regra da linha, apresentada antes do primeiro ataque, permite que Oito vença mesmo quando Nico desvia de tudo.

| Tempo | Direção |
| --- | --- |
| 00–11 s | A aposta, a escolha de poderes e o limite da quadra |
| 11–19 s | Cinco curva a bola e chama de volta |
| 19–25 s | Oito quica a bola e cria quatro cópias |
| 25–35 s | Cinco ameaças, olhos fechados, batimentos e reflexos na íris |
| 35–44 s | Nico desperta o Instinto Superior do Goku. O uniforme muda, o cabelo e os olhos ficam prateados. Cinco esquivas acompanham a voz |
| 44–60 s | Oito percebe o recuo automático e força a saída com um lançamento lento |

## Revisão da abertura

![Esquivas e aposta](gancho.jpg)

A aposta começa sobre duas esquivas do Nico já transformado. A tomada de voz aprovada continua intacta. Os controles de gestos, piscadas e abertura da boca estão no [motor compartilhado](../v2/src/atuacao.py). Consulte o [guia da série](../PADRAO-NICO.md) antes do próximo episódio.

## Montagem

Execute nesta pasta em Windows com Python, Arial Black, FFmpeg e FFprobe disponíveis. Mantenha a pasta irmã `../v2` no clone. Ela fornece o desenho vetorial, as poses, o cenário, os efeitos e os arquivos de inicialização do diretor.

```powershell
python -m pip install -r requirements.txt
python filme.py test
python montar.py
```

Em máquinas sem NVENC, use `python montar.py --cpu`. O teste cria uma prancha de 20 poses. O montador distribui os planos entre quatro processos e calcula o movimento secundário em ordem dentro de cada trecho. A versão sequencial usa filme.py, som.py e verificar.py, nessa ordem, com continuidade de física entre os cortes. A prévia isolada pode variar no cabelo e no tecido. Os intermediários cena.mp4 e mix.wav ficam fora do Git.

- `falas.txt` contém as entradas de legenda em segundos. Trocar o texto altera a legenda. Para mudar a interpretação, substitua também voz.wav e revise os tempos.
- `voz.wav` foi interpretada por Mako no Gemini 3.8 Flash TTS. Uma voz interpreta toda a partida.
- `trilha.mp3` é Last Bounce, gerada no Lyria 4 para este episódio. A mixagem, os impactos, o apito e as passagens de bola ficam em som.py.
- `filme.py` dirige a câmera e os personagens. A curva dodge relaciona segundos às poses do motor V2. A transformação adapta a referência enviada ao desenho de Nico. O episódio não incorpora trechos do áudio ou do vídeo de referência.
- `verificar.py` decodifica os fluxos e testa formato, duração, quadros consecutivos iguais em escala reduzida e pico de áudio. Não avalia anatomia nem atuação.

## Revisão de movimento

Para testar um trecho, use os limites da lista `cuts` em montar.py. Por exemplo, `python filme.py parte 0 315` refaz a abertura. Depois de um render completo, `python montar.py --juntar` reutiliza as partes locais. Se houver mudanças no motor compartilhado, rode a montagem completa para evitar misturar versões.

Os braços são calculados no espaço do tórax antes da projeção em tela. As passagens de bola usam rastros nas bordas. A câmera acompanha o quique, o recuo e a rotação do salto. O arquivo [PADRAO-NICO.md](../PADRAO-NICO.md) descreve a aplicação desses controles em novas cenas.

## Revisão de rosto e mãos

O desenho de mãos é compartilhado pelos adversários e por Nico. A torcida tem um ciclo de movimento próprio. O enquadramento desloca a escola, a arquibancada e o piso em velocidades diferentes. A montagem mantém o tempo da gravação original.

[Comparação em movimento](Comparativo.mp4) com a versão anterior 705cb99. Para repetir o teste com outra versão local, execute `python comparar.py caminho-do-video-anterior.mp4`. O vídeo lado a lado é silencioso e mantém a velocidade original dos trechos.

## Apoio e arremesso

O comparativo mostra o desafio, a surpresa, a transformação, as esquivas e o passo final. O módulo compartilhado `apoio.py` controla os dois braços dos rivais e a projeção dos joelhos. Os pés usam alvos definidos por pose. Durante o salto, a altura controla a passagem para a rotação livre. Para validar os controles, rode `python -m unittest discover -s ../v2/src`.

## Edição de câmera

![Planos da edição](planos.jpg)

| Tempo | Escolha de câmera | Função |
| --- | --- | --- |
| 3,92 s | Aproximação na resposta de Nico | Mostrar a confiança antes da partida |
| 12,17 s | Detalhe da bola e da mão | Antecipar a soltura |
| 17,18 s | Vista de cima com rastro | Explicar por que a bola volta por trás |
| 26,20 s | Plano superior com cinco vetores | Mostrar Nico cercado |
| 29,13–35,50 s | Rosto, olho e aproximação na abertura da pálpebra | Marcar a mudança de poder |
| 37,36–44,22 s | Retrato, esquiva mais próxima, salto aberto e reação | Alternar escala sem cortar o giro no ar |
| 45,02–48,13 s | Expressão do Oito e vista superior do recuo | Mostrar a descoberta da estratégia |
| 57,24 s | Divisão diagonal | Reunir os dois jogadores antes da resposta |

A vista superior é um desenho esquemático animado. A posição do jogador e a trajetória são compostas para esse ângulo em cortes.py. Os planos frontais continuam usando o esqueleto articulado. A montagem mantém a duração e a narração anteriores. Os efeitos novos estão na mixagem de som.py.

## V4 integrada

O controlador em [character_engine_v4.py](../v2/src/character_engine_v4.py) transforma a pose recebida em alvos para quadril, coluna, cabeça e mãos. O campo action_frame segue o tempo da biblioteca de poses. A interpolação usa PCHIP e a simulação reinicia quando há descontinuidade na sequência de quadros. O renderer usa as juntas resolvidas pela física e reaproveita o traço original. A camisa usa uma malha de 9 linhas e 5 colunas com 64 triângulos. Os membros continuam articulados por segmentos.

Os testes de integração conferem o controlador, a malha, a faixa em repouso e em movimento, a posição da cabeça no salto e a independência da posição inicial após um corte. Execute a partir desta pasta com `python -m unittest discover -s ../v2/src`.

Para reproduzir a comparação, extraia o MP4 anterior do commit 705cb99 com `git archive` ou use um segundo clone para preservar o vídeo atual. O comparativo é silencioso a 60 fps. O filme mantém a mixagem do episódio.
