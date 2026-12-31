# Nico — Instinto Supremo na Queimada (V2)

Versão independente e reconstruída em **1080×1920 nativos @ 60 FPS** (`queimada-v2/`), preservando integralmente a versão original `output/nico-poderes/queimada/` para comparação direta lado a lado.

## Estrutura Modular Reutilizável (`src/`)

- `src/character_engine.py` — **Character Engine**: Rig articulado 2.5D completo do Nico e do elenco rival (`#1`, `#8`, `#5`) com projeção contínua de yaw/pitch (`-180°` costas a `+180°`), z-sorting anatômico real, ombros/quadril/coluna independentes, IK de 2 ossos com amortecimento suave de joelho/cotovelo, mãos articuladas, mangas anatômicas, smear frames procedurais e silhueta fantasma.
- `src/pose_library.py` — **Pose Library**: Poses-chave artísticas (`hook_stand`, `over_shoulder_turn`, `time_suspend`, `ui_land_stance`, **5 esquivas distintas**, `hero_smirk`) interpoladas por `PchipInterpolator` com atraso secundário em mola.
- `src/facial_animation.py` — **Facial Animation**: Rosto 2.5D contínuo (frente → 3/4 → perfil real → costas 3/4), pupilas com filamentos UI, reflexo das 5 bolas na íris em macro close-up, gotas de suor, piscadas naturais e lip-sync sincronizado ao áudio.
- `src/physics_engine.py` — **Physics Engine**: Integração Verlet / Position-Based Dynamics (PBD) multi-iteração para pontas da faixa ciano, mechas de cabelo, molas de seguimento e campo 3D de pedras/escombros em levitação e explosão.
- `src/camera_director.py` — **Camera Director**: Câmera 2.5D com whip-pans direcionais, ângulos Dutch, contra-plongée (câmera baixa), reverso over-the-shoulder, macro close-up ocular, orbitais e tremores amortecidos sincronizados a impactos.
- `src/transformation_system.py` — **Transformation System**: Máquina de estados progressiva do despertar (desaceleração temporal, fechamento dos olhos, levitação de detritos, 3 quadros de impacto P&B sakuga, transformação progressiva do cabelo via ciano → prata, aura volumétrica, silhueta espectral e fraturas no piso).
- `src/environment_engine.py` — **Environment Engine**: Quadra escolar com céu animado em transição atmosférica, feixes de luz, torre do relógio, arquibancadas com torcedores individuais reagindo em tempo real à onda de choque, piso em perspectiva 2.5D com rachaduras radiais e partículas de primeiro plano.
- `src/anime_effects.py` — **Anime Effects + ModernGL GLSL**: Rastos de cometa das bolas, speedlines radiais, arcos elétricos ramificados e pipeline GPU head-less (`RTX 4060` via `ModernGL 3.30`) com **Screen-Space Anime Bloom**, distorção de ar (heat haze), motion blur vetorial/radial, aberração cromática e mode impact frame P&B.
- `src/sound_director.py` — **Sound Director**: Mixagem estéreo 48 kHz preservando `mako.wav` e `trilha.wav` com ambientação de torcida, batimentos cardíacos sub-graves, explosão com craquelamento, 5 whooshes com panning estéreo nas trajetórias, ducking automático e masterização em 2 passadas via `loudnorm` (`-14 LUFS`).
- `src/subtitle_engine.py` — **Subtitle Engine**: Legendas cinéticas com pop elástico, destaque semântico por palavra e posicionamento protegido na safe zone de Shorts/Reels.
- `src/story_director.py` — **Story Director**: Orquestração unificada dos 720 quadros (12s) sincronizada quadro a quadro.
- `src/render_pipeline.py` — **Render Pipeline**: Exportação streaming nativa 1080×1920 @ 60 FPS (`Skia -> ModernGL -> FFmpeg H.264`).
- `src/quality_control.py` — **Quality Control**: Auditoria técnica automatizada (`ffprobe`, frames estáticos, trajetórias das 5 esquivas, folha de poses e comparativo V1 vs V2).

## Como Reproduzir em Ambiente Isolado

```powershell
.venv\Scripts\python.exe src\sound_director.py
.venv\Scripts\python.exe src\render_pipeline.py
.venv\Scripts\python.exe src\quality_control.py
```

Consulte também `docs/EVALUACAO-TECNOLOGIAS.md` e `docs/RELATORIO-MELHORIAS-V2.md`.
