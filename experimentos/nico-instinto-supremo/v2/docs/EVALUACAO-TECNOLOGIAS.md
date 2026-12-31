# Avaliação Técnica de Tecnologias — `queimada-v2`

Documento técnico com critérios empíricos de compatibilidade, licença, desempenho medido neste ambiente Windows 11 + Python 3.12 + **NVIDIA GeForce RTX 4060 (8 GB VRAM)** e benefício real para o projeto **Nico — Instinto Supremo V2**.

## 1. Tecnologias Testadas e Adotadas

| Tecnologia | Versão / Licença | Desempenho Medido | Benefício Real no Projeto |
|---|---|---|---|
| **Skia Python** (`skia-python`) | `144.1` / BSD-3-Clause | ~4–8 ms/quadro em 1080×1920 | Rasterização vetorial anti-aliased de precisão (curvas Bézier cúbicas, cel-shading 2 tons, máscaras de sombra, tipografia crisp `ariblk.ttf`) mantendo 100% de compatibilidade com a base `quadra.py`. |
| **ModernGL + GLSL 3.30** (`moderngl`, `glcontext`) | `5.13.0` / MIT | **6,17 ms/quadro** em 1080×1920 GPU↔CPU roundtrip (RTX 4060) | Salto cinematográfico impossível em CPU pura a 60 FPS: bloom multi-pass da aura UI, distorção procedural do ar (heat haze), aberração cromática seletiva, impact frames P&B sakuga de alto contraste, motion blur direcional/radial e color grading por ato. |
| **NumPy + SciPy** (`numpy`, `scipy`) | `2.6.0` / `1.18.1` / BSD | < 1 ms/quadro pré-simulado | Interpolação `PchipInterpolator` sem overshoot artificial, filtros e curvas de desaceleração, IK analítico de 2 ossos com amortecimento suave de joelho/cotovelo, molas criticamente amortecidas e simulação determinística Verlet/PBD de cabelo, faixas, barra de roupa e detritos. |
| **OpenCV** (`opencv-python`) | `5.1.0.95` / Apache-2.0 | I/O e QA | Montagem de folhas de poses (`folha-poses-v2.jpg`), planos, métricas objetivas de movimento (`frame-diff`), nitidez e análise comparativa contra a referência. |
| **FFmpeg / FFprobe** | `9.0` / LGPL-GPL CLI | Real-time encode H.264 | Pipeline streaming via `stdin` bruto 1080×1920 @ 60 FPS (`-crf 13`, `-pix_fmt yuv420p`) e masterização de áudio estéreo 48 kHz em `-14.0 LUFS / -1.0 dBTP` via `loudnorm`. |
| **Faster-Whisper** | `1.2.1` / MIT | ~1.5s para 12s | Alinhamento temporal exato de cada palavra de `mako.wav` para travar legendas e reações ao áudio original sem alterar a voz. |

## 2. Tecnologias Avaliadas e Não Adotadas (Sem Migração Desnecessária)

| Tecnologia | Licença / Workflow | Por Que Não Migrar Todo o Motor |
|---|---|---|
| **Spine / Live2D** | Proprietária / Comercial (`.skel`, `.moc3`) | Exigem editores GUI pagos/fechados e arquivos binários rígidos, violando o fluxo 100% procedural por código exigido neste projeto e dificultando poses extremas com deformação de perspectiva 360° e impact frames vetoriais dinâmicos. |
| **DragonBones / Rive / Inochi2D** | Apache/MIT/BSD, fluxo editor-GUI | Voltados a rigs pré-montados em GUI (`.dbproj`, `.riv`, `.inx`). Não oferecem ganho de desenho vetorial procedimental nem shaders GLSL customizáveis em Python sobre o código existente de `quadra.py`. |
| **PixiJS / Motion Canvas / Remotion / GSAP** | JS/TS + Chromium/WebGL | Exigiriam portar toda a matemática cinemática, Skia e `mix.py`/`sound_director` para Node.js + Chromium headless, adicionando IPC e custo de render sem superar a latência nativa de `6,17 ms/quadro` do `Skia + ModernGL RTX 4060`. Os princípios equivalentes (easings GSAP, filtros Pixi, timeline declarativa estilo Motion Canvas) foram trazidos diretamente para módulos Python puros. |

## 3. Técnicas de Simulação e Compositing Aplicadas

- **Verlet Integration + Position-Based Dynamics (PBD):** Restrições de distância multi-iteração para pontas das mechas do cabelo, as duas pontas da faixa ciano na cabeça, dobra da camiseta e escombros flutuando antes da explosão do Instinto Supremo.
- **Cinemática Inversa Analítica com Soft-Clamp:** Previne o estalo ("pop") de joelhos/cotovelos na extensão máxima e bloqueia o contato plantar ao chão durante apoios e deslizamentos.
- **Squash & Stretch com Conservação de Volume:** $\text{escala}_{\perp} = 1 / \sqrt{\text{escala}_{\parallel}}$ em saltos, aterrissagens e acelerações bruscas.
- **Smear Frames & Ghost Afterimages Procedurais:** Geometria vetorial esticada ao longo do vetor instantâneo de velocidade quando $|v| > v_{\text{limiar}}$.
- **Anime Compositing em GPU:** Limiar de brilho + Pyramid Bloom, refração de aura, aberração cromática em impactos e cel rim-light dinâmico.
