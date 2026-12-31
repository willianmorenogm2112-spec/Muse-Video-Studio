# Relatório Técnico e Artístico — `queimada-v2` (Nico — Instinto Supremo)

## 1. Resumo das Melhorias Implementadas (V1 → V2)

### Prioridade 1 & 2 — Movimentação Corporal & Personagem 2.5D (`character_engine.py`, `pose_library.py`, `facial_animation.py`, `physics_engine.py`)
- **Fim do boneco estático frontal:** O Nico deixou de girar em bloco de frente para passar a operar com projeção 2.5D contínua em **`yaw` de `-180°` (costas) a `+180°`**, mantendo o estilo chibi anime vetorial Skia aprovado na V1 (`camisa #7 amarela`, `calça azul-marinho com faixa amarela`, `tênis vermelho`, `faixa ciano`, `presilha amarela` e `mecha longa assimétrica`).
- **Esqueleto articulado + IK suave:** Quadril, coluna lombar (`spine_lean` e `spine_arch`), rotação de tórax (`chest_yaw`) e cabeça seguem cadeias independentes com spring lag, joelhos e cotovelos com *soft-clamp* anti-trava, squash & stretch com conservação de volume ($\text{escala}_{\perp}=1/\sqrt{\text{escala}_{\parallel}}$) e contato plantar travado ao piso.
- **Mãos articuladas & mangas:** Cinco configurações de mão (`open`, `blade`, `fist`, `throw`, `relaxed`), punhos ciano luminosos, smear frames procedurais ao longo do vetor de velocidade e silhueta fantasma translucente durante o ápice das esquivas.
- **Simulação física Verlet / PBD:** Cadeias multi-iteração para as pontas da faixa ciano na cabeça, oscilação independente das mechas do cabelo e campo 3D de pedras/escombros que tremem e levitam antes de explodir na transformação.
- **Elenco secundário em 3/4:** Três adversários individuais (`#1`, `#8`, `#5`) com cabelo, expressão e ação física de arremesso e deboche no lugar dos círculos estáticos anteriores.

### Prioridade 3 & 4 — Cinematografia 2.5D, Shaders GPU & Transformação (`camera_director.py`, `transformation_system.py`, `anime_effects.py`)
- **Câmera narrativa:** Montagem dinâmica de abertura com 3 whip-cuts dos arremessadores → plano geral em perspectiva invertida → reação da torcida/rivais → plano **Over-the-Shoulder (costas 3/4)** → empurrão em slow-motion → **close-up extremo nos olhos com reflexo das 5 bolas na íris** → **3 quadros de impacto P&B sakuga (`f=352..354`)** → **5 enquadramentos distintos para as 5 esquivas** (`giro 3/4`, `contra-plongée baixo / matrix duck`, `flip aéreo invertido inclinado`, `slide de perfil` e `passo fantasma de costas`).
- **Pós-processamento GPU (`ModernGL 3.30` na RTX 4060):** *Screen-Space Bloom* multi-pass (`thresh=0.80`), refração procedural de ar/calor localizada na aura, *motion blur* vetorial e radial sincronizado à velocidade da câmera, aberração cromática em impactos e correção de cor progressiva por ato em `6,17 ms/quadro`.
- **Transformação progressiva:** Desaceleração temporal (`4–5,8s`), levitação de detritos, transição cromática progressiva do cabelo (`índigo → ciano elétrico → prata UI`), aura volumétrica multi-camadas, silhueta espectral ao fundo e fraturas radiais no piso.

### Prioridade 5, 6 & 7 — Cenário, Áudio & Legendas (`environment_engine.py`, `sound_director.py`, `subtitle_engine.py`)
- **Quadra escolar em 5 camadas de parallax:** Céu em transição atmosférica, feixes de luz, torre do relógio, bandeirolas reagindo ao vento, arquibancadas com espectadores individuais que torcem, congelam e se protegem na onda de choque, além de piso em perspectiva com rachaduras e partículas frontais.
- **Som de estúdio em 48 kHz estéreo (`sound_director.py`):** Preserva a locução original `mako.wav` (Gemini 3.8 Flash TTS) e a base musical `trilha.wav`, adicionando ambiência de estádio, batimentos cardíacos sub-graves no silêncio dramático pré-clímax, explosão com craquelamento, 5 *whooshes* com *panning* estéreo acompanhando a direção de cada bola, foley de passos/deslize, *auto-ducking* sob a voz e masterização em 2 passadas (`loudnorm`).
- **Legendas cinéticas:** Pop elástico na *safe zone* vertical (`y=1472px` em `1080×1920`), contorno duplo legível em tela móvel e destaque de cor semântica por palavra.

---

## 2. Comparação verificada na mesma amostragem

Os três vídeos foram amostrados a 30 fps por FFmpeg antes da escala comum de 180×320. O vídeo V2 permanece em 1080×1920 a 60 fps. Resultados completos em qa/comparativo-medicoes-v2.json.

| Medida | Primeira queimada, 12 s | Queimada V2, 12 s | Referência, 44,97 s |
|---|---:|---:|---:|
| Planos detectados | 22 | 19 | 59 |
| Cortes por minuto | 110,0 | 95,0 | 78,7 |
| Plano mediano | 0,43 s | 0,40 s | 0,33 s |
| Plano mais longo | 1,67 s | 2,30 s | 3,43 s |
| Quadros com mudança visual | 100% | 100% | 99,9% |
| Maior sequência quase parada | 0 s | 0 s | 0,03 s |
| Eventos visuais por segundo | 3,42 | 3,67 | 3,83 |
| Áudio integrado | −9,96 LUFS | −14,04 LUFS | −14,10 LUFS |
| Pico verdadeiro | −0,22 dBTP | −2,03 dBTP | −1,40 dBTP |

### Correção importante na medição

A ferramenta anterior redimensionava os quadros sem reduzir o vídeo a 30 fps, embora calculasse sua duração com essa taxa. Isso dobrava a duração registrada nos arquivos de 60 fps. Corrigimos o filtro para amostrar a 30 fps e atualizamos o relatório. O percentual de quadros com diferença indica atividade visual e não prova naturalidade corporal.

## 3. Limitações Restantes (Avaliação Honesta)

1. **Rendimento de rasterização CPU no Skia (`~1,85 fps` em render completo):** Como a quadra desenha ~60 espectadores individuais e dezenas de curvas vetoriais por quadro na CPU antes do handoff à RTX 4060 via `ModernGL`, o render completo de 720 quadros leva ~6,5 minutos. Armazenar em cache ou paralelizar `environment_engine` em buffer estático/GPU aceleraria futuros episódios em `4×–6×`.
2. **Estilização geométrica de roupas/músculos em transição extrema de perfil (`90°`):** Apesar do salto enorme do rosto, coluna e joelhos em 2.5D, as dobras de tecido da camiseta e da calça ainda são estilizações vetoriais simples em cel-shading 2 tons, sem simulação de malha triangular deformável (*skinning mesh*) sobre o tronco inteiro.
3. **Alinhamento vocal preso aos 3 blocos originais de `mako.wav`:** Para preservar 100% a interpretação original sem regravação paga, `"Ele desviou de todas!"` entra em `10,02s` e os arremessos rápidos de abertura acontecem simultaneamente à frase `"Cinco bolas na sua direção!"`, sem respiração separada para cada um dos 3 rivais individuais.
4. **Detalhe fino de cenários e sombras projetadas de espectadores:** Apenas o Nico e os arremessadores projetam sombra de contato no piso; a plateia da arquibancada usa sombreamento plano simplificado para manter clareza e foco visual no centro da quadra.
