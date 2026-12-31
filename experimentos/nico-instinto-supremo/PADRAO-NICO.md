# Nico · direção dos próximos episódios

A referência de produção é [Um passo pra trás](episodio-01/README.md). Mantenha a interpretação brasileira e o contraste entre o tamanho do poder e a simplicidade do problema.

## Antes de desenhar

Escreva em uma frase o que o protagonista acha impossível e como a regra do jogo permite que aconteça. No primeiro episódio, o rival promete eliminar Nico sem acertar uma bola. Mostre a linha cedo e só explique a estratégia depois das esquivas.

- Abra no meio de uma ação que prove o poder. Faça a primeira fala contradizer o que o público está vendo. Corte para quem lançou o desafio antes de revelar a solução.
- Nos primeiros três segundos, confira o vídeo com e sem som. As legendas precisam preservar a aposta. O nome do poder só entra quando ajuda a entender o desafio.
- Dê uma resposta física diferente a cada ameaça. Use um plano aberto para mostrar onde estão pés, bola e limite. Reserve o close para a decisão.
- Deixe a última fala responder à primeira. Varie a solução e o tempo das cenas entre episódios.

## Voz e movimento

Use Gemini 3.8 Flash TTS, voz Mako, em português brasileiro. Uma voz interpreta narrador e diálogos. Comece confiante, acelere na ação, abra espaço para o silêncio antes do despertar e termine seco. Preserve o áudio original da tomada aprovada. Marque as sílabas fortes antes de animar. Use trilha original por episódio, com espaço para a fala.

Importe [atuacao.py](v2/src/atuacao.py) do motor compartilhado. Aplique os gestos na cópia da pose antes da física. Não reutilize os tempos da queimada em outro diálogo.

```python
from atuacao import envelope, gesto, piscar
# Uma vez por áudio
intensidade = envelope(voz, taxa, fps=60)
# Em cada quadro, antes de step_physics
gesto(pose, tempo, inicio=0.10, pico=0.65, fim=1.25, lado=-1)
olho *= piscar(tempo, [0.22, 1.73])
boca = intensidade[quadro] if fala_do_personagem else 0
```

O pulso desloca o peso antes do tronco e atrasa cabeça e mão. Use força menor em fala calma. A amplitude do áudio controla a abertura da boca e não identifica fonemas. No rival, passe a abertura em `speech`. Preserve o contato do pé de apoio e evite que a bola esconda o rosto. Em cortes com mudança de eixo, reinicie a simulação ou mantenha o plano inteiro no mesmo trecho.

## Revisão

Veja a abertura, o ataque e a resolução a 1× e 0,5×. Procure articulações invertidas, deslizes de pé, cortes que mudam a direção da bola e legendas em cima da ação. Ouça o clímax com o volume baixo. Rode o verificador técnico e registre as mudanças no Git. Compare retenção só quando houver dados publicados.

## Braços, câmera e efeitos

O motor resolve ombro, cotovelo e punho no espaço local do tórax em bracos.py. Depois projeta as juntas na tela. Mantenha essa ordem para que a câmera e a rotação do peito não invertam a dobra. Confira os dois lados nas viradas de perfil. Os segmentos medem 82 e 76 unidades antes da projeção. A mão pode parecer menor quando avança em direção à câmera.

Marque a posição da ameaça e a reação antes de escolher o movimento da câmera. Acompanhe o centro da ação, estabilize a câmera durante falas e reserve as inclinações para mudanças de direção. Use passagem e onda de impactos.py em eventos com causa visível. Confira se o efeito deixa o gesto legível. Renderize a partir de um corte para preservar a simulação do plano.

Rode os testes a partir de episodio-01 com `python -m unittest discover -s ../v2/src`. A verificação de rotação percorre os dois sentidos em passos de meio grau. Examine também os quadros do episódio, pois o teste geométrico não verifica oclusões.

## Mãos e rosto

Desenhe a palma no eixo do antebraço. Quando o punho vem na direção da câmera, reduza a extensão da mão na tela. Mantenha o polegar do lado correto e confira a transição entre mão aberta e fechada. Para segurar um objeto específico, confira o contato na aproximação e na soltura.

Use a mesma curva de mandíbula de frente e de três quartos. O queixo acompanha o giro. A boca reage à faixa da fala mesmo em expressão séria. Confira o rosto ao cruzar o centro e quando o olho distante desaparece. Os testes em test_expressao.py cobrem contorno, alinhamento e fala. Inspecione perfis e movimentos rápidos na sequência renderizada.

## Profundidade e ritmo

Separe cidade, arquibancada e piso. Mova o fundo mais devagar que o primeiro plano e mantenha o piso preso aos pés. Deixe o olhar acompanhar a ameaça antes do tronco. Varie o tempo entre as duas mãos e prepare a mudança de peso antes de cada impulso. Ao comparar montagens, use os mesmos instantes e a mesma velocidade de reprodução.

## Apoio, salto e lançamento

No módulo apoio.py, o pé acompanha o alvo da pose no chão. Defina alvos iguais nos quadros em que o pé precisa ficar parado. Para um passo, marque a elevação antes de deslocar o alvo. Evite pedir uma distância do quadril ao tornozelo maior que a soma da coxa e da canela. O motor prioriza o contato e pode alongar a perna se a pose exceder o alcance.

Use o giro do quadril para orientar o joelho gradualmente. O ângulo do corpo sozinho não indica que o personagem saiu do chão. Para lançar, conduza o gesto pelo ombro, atrase a extensão do antebraço e anime o outro braço em contrapeso. Confira o instante da soltura, o contato com o piso e a recuperação.

## Montagem de câmera

Use o plano superior quando a trajetória não puder ser lida de frente. Em cortes.py a vista superior foi desenhada para a queimada. Ao adaptar a outra ação, redefina as posições e o caminho da bola. Monte o detalhe da preparação antes da soltura e volte ao plano aberto para mostrar o efeito. Em saltos, preserve o enquadramento entre a decolagem e o pouso. Use o recorte diagonal para reações simultâneas e mantenha a boca e a legenda livres. Compare os mesmos quadros sem som para avaliar a leitura antes da mixagem.

## V4 integrada · revisão contra 705cb99

O controlador ativo está em v2/src/character_engine_v4.py. O desenho consome as juntas de cada pose resolvida. A biblioteca KEYS trabalha em tempo de pose, não em segundos. Ao mudar a coreografia, ajuste a curva de poses em filme.py e os acentos em KEYS. Refaça a sequência completa antes de comparar.

| Critério | Referência | V4 | Evidência |
| --- | --- | --- | --- |
| Anatomia | 55 | 58 | Pernas em alturas diferentes no giro e compensação de quadril no apoio |
| Fluidez corporal | 60 | 64 | Atraso de mãos e cabeça, preparação e recuperação do salto |
| Design | 65 | 65 | Malha só na camisa. Silhueta e rosto preservados |
| Expressões | 65 | 65 | Mesma biblioteca facial |
| Faixa | Falha no protótipo local | Corrigida | Segmentos de 24 e 21 unidades verificados durante o movimento |
| Rastreamento | Falha no protótipo local | Corrigido | Posição calculada conferida com a transformação da tela em cinco poses |

Notas editoriais provisórias, em escala de 0 a 100. Os testes medem geometria e integração. A avaliação de fluidez continua visual. Os adversários e o plano superior ainda usam os controles anteriores. Próximo foco de revisão em 39,8 e 42,0 segundos, quando o tronco oculta o braço distante.
