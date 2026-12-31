# NICO ENGINE V5 — Relatório Técnico, Pesquisa de Tecnologias e Guia para Continuidade

**Versão:** 5.0.0 (`feat/nico-engine-v5`)  
**Baseline de comparação:** V4 integrada — commit `dc62458`  
**Projeto:** `experimentos/nico-instinto-supremo/episodio-01/`

---

## 1. Auditoria da V4 (`dc62458`) e Código Desconectado

A auditoria técnica e quadro a quadro da V4 identificou dois grupos de gargalos:

### 1.1 Recursos que existiam na V4/V2 mas NÃO participavam do render (`filme.py`)
- `GLShaderCompositor` (`anime_effects.py`): shaders ModernGL de bloom, distorção de calor, motion blur, aberração cromática e impact frames B&W existiam mas nunca eram chamados por `filme.py`.
- `DebrisField` (`physics_engine.py`): pedras levitando e voando no despertar nunca eram desenhadas.
- `Ghost Echo Afterimages` (`story_director.py`): rastros translúcidos das 5 esquivas não estavam conectados ao episódio.
- `ground_crack`, `spectral_alpha`, `blast_wind`: passados como `0` fixo em `filme.py`.
- `draw_foreground_parallax`: não era chamado no episódio.

### 1.2 Defeitos Visuais e Anatômicos Identificados na V4
- **Tubos rígidos nos membros:** `_draw_tapered_limb` desenhava dois trapézios desconectados com círculos na articulação, deixando emendas visíveis nos joelhos e cotovelos.
- **Transição de cor cinza morta (`t=36.20s`):** `mix_rgb` linear entre amarelo (`#FFD532`) e azul (`#2155BC`) produzia uma camisa cinza opaca no clímax da transformação.
- **Câmera aérea esquemática (`cortes.py: alto`):** Nico virava um oval simples com dois riscos de braço e cabelo em estrela simétrica.
- **Rivais (#5 e #8) rígidos:** rostos ovais puros, olhos circulares, cabelo do #5 feito com 7 círculos repetidos e camisas sem malha nem dobras.
- **Macro do olho (`t=31.2–33.9s`):** fundo laranja vazio sem enquadramento de franja, ponte nasal ou variação atmosférica.
- **Piscada indesejada em `t=43.77s`:** espremia os olhos no close heroico final após as 5 esquivas.

---

## 2. Tabela de Tecnologias Pesquisadas e Decisões de Arquitetura

| Tecnologia | Link | Funcionalidade | Benefício Esperado | Compatibilidade | Custo Computacional | Licenciamento | Decisão |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Skia-Python** | https://kyamagu.github.io/skia-python/ | Renderização vetorial 2D + `skia.Vertices` triangulados | Traços variáveis, cel shading em camadas e malhas vetoriais nítidas em qualquer zoom | Python 3.12 Win64 (já instalado: 144.1) | Baixo/Médio (CPU) | BSD-3-Clause | **UTILIZAR (Core Renderer)** |
| **ModernGL** | https://moderngl.readthedocs.io/ | Shaders GLSL 330 headless na RTX 4060 | Bloom seletivo multi-pass, refração de calor, DOF, motion blur, chroma e impact frames B&W | Python 3.12 + RTX 4060 (já instalado: 5.13.0) | Muito Baixo (~20 ms/frame GPU) | MIT | **UTILIZAR (GPU Compositor)** |
| **NumPy / SciPy** | https://scipy.org/ | Álgebra vetorial, PCHIP, filtros Butterworth/SOS | IK, skinning, curvas C2 e síntese/mixagem de áudio estéreo | Python 3.12 (já instalado) | Muito Baixo | BSD-3-Clause | **UTILIZAR (Core Math & Audio)** |
| **FFmpeg + NVENC** | https://ffmpeg.org/ | Encode `h264_nvenc` + `ebur128` + `loudnorm` | Export 60fps acelerado por hardware e masterização -15 LUFS / -1.2 dBTP | Win64 (FFmpeg 9.0 instalado) | Muito Baixo (GPU NVENC) | LGPL/GPL (CLI) | **UTILIZAR (Encoding & QA)** |
| **Rive** | https://rive.app/ | State machines + bone/mesh 2D interativo | Excelente para UI/web runtime; exige editor proprietário para authoring | Runtime web/mobile; sem pipeline Python headless nativo | Baixo | Proprietário (editor) / MIT (runtimes) | **NÃO ADOTAR** (quebra pipeline 100% código Python) |
| **Spine / DragonBones** | https://esotericsoftware.com/ | Rigging 2D com FFD e skinning por pesos | Referência conceitual para DQS/FFD e corrective shapes | Editor GUI externo; Spine requer licença comercial | Baixo | Comercial (Spine) / MIT parcial (DragonBones) | **REFERÊNCIA CONCEITUAL** (algoritmos portados p/ `engine_v5`) |
| **OpenToonz / Synfig** | https://opentoonz.github.io/ | Software completo de animação 2D tradicional | Referência de compositing anime (bloom, cel, câmera) | GUI pesada; automação por script limitada | Alto | BSD-3 (OpenToonz) / GPL-3 (Synfig) | **NÃO ADOTAR** |
| **Godot Skeleton2D / Polygon2D** | https://godotengine.org/ | Motor de jogo 2D com Skeleton2D e shaders | Bom para cenas interativas, mas exige cena `.tscn` e export headless separado | Requer binário Godot | Médio | MIT | **NÃO ADOTAR** (overhead de ponte Python↔Godot) |
| **PixiJS / GSAP / Remotion / Motion Canvas** | https://remotion.dev/ | Render web/Canvas/React para vídeo | Forte para motion graphics UI; menos direto para IK/malha/Verlet frame-accurate em Python | Requer headless Chromium | Alto (browser overhead) | MIT / Custom (Remotion/GSAP) | **NÃO ADOTAR** |
| **OpenCV / Pillow** | https://opencv.org/ | Manipulação de imagens e pranchas | Geração de contact sheets, model sheets e métricas QA | Python 3.12 (já instalado) | Muito Baixo | Apache-2 / HPND | **UTILIZAR (QA & Pranchas)** |
| **Box2D / Pymunk** | https://www.pymunk.org/ | Física rígida 2D completa | Excesso para animação estilizada anime (Verlet + FABRIK inextensível é mais controlável) | Não instalado | Baixo | MIT | **NÃO ADOTAR** (Verlet + FABRIK próprio) |
| **MediaPipe / FreeMoCap** | https://ai.google.dev/edge/mediapipe | Captura de pose humana por vídeo | Útil para referência futura de mocap em novos episódios | MediaPipe 1.2.2 instalado | Médio | Apache-2 / AGPL | **RESERVADO PARA EPISÓDIOS FUTUROS** |

---

## 3. Arquitetura Implementada (`engine_v5/`)

Todos os módulos abaixo foram implementados, testados e comprovados via instrumentação (`PROFILER`) em `v5_out/profiler_test15_v5.json`:

- `engine_v5/core/math_utils.py` — `smootherstep` C2, `blend_rigid_2d` (DQS 2D), `squash_stretch_volume`, `PROFILER`.
- `engine_v5/core/colors.py` — `energy_transition_rgb` (elimina cinza morto na transformação), `apply_aura_bounce`, paletas 3-tier cel shading.
- `engine_v5/core/lineart.py` — `line_weight` (espessura variável por profundidade, importância e direção da luz) + `draw_tapered_stroke` caligráfico.
- `engine_v5/inverse_kinematics/ik_solver.py` — `solve_fabrik_2d`, `solve_arm_3d` com slerp temporal de pole vector (limite `<= 16°/step`, zero inversão), `solve_leg_2d` com foot locking exato e `compensate_hip_for_feet`.
- `engine_v5/mesh_deformation/deformer.py` — `draw_deformable_limb` (malha contínua de 2 segmentos com bulge muscular corretivo na flexão e zero juntas cilíndricas), `draw_deformable_torso_mesh` (malha 9x5 triangulada validada com `validate_mesh_triangles`), `draw_deformable_neck`.
- `engine_v5/hands/hand_library.py` — 9 poses de mão (`relaxed`, `fist`, `open`, `point`, `guard`, `grab`, `throw`, `energy`, `smear`) com dedos individuais e orientação anti-inversão do polegar.
- `engine_v5/facial_animation/face_v5.py` — Rosto V5 redesenhado, 12 expressões reutilizáveis (`confident`, `fear`, `surprise`, `determined`, `angry`, `smug`, `confused`, `despair`, `focused`, `serene`, `ultra_power`, `comic_defeat`) e `draw_eye_macro_v5` cinematográfico.
- `engine_v5/skeleton/rig_v5.py` — Esqueleto hierárquico completo (pelve, coluna 3 segmentos, clavículas independentes com elevação, ombros, braços, pernas, pescoço, cabeça, Centro de Massa `com_local` e `InextensibleRibbon`).
- `engine_v5/animation/motion_library.py` — 15 primitivas corporais reutilizáveis + curvas PCHIP de antecipação, impacto e recuperação.
- `engine_v5/character/nico_v5.py`, `rivals_v5.py`, `overhead_v5.py` — Protagonista, rivais #5/#8/#1 e câmera aérea totalmente reconstruídos.
- `engine_v5/cameras/cinematography.py` — 21 presets de plano, inércia de câmera, camera shake por impacto, motion blur vetorial e arco de 10 estágios da transformação.
- `engine_v5/vfx/effects_v5.py` & `gpu_compositor.py` — Aura 6 camadas, raios ramificados, detritos, ondas de choque, ghost afterimages e shaders ModernGL na RTX 4060.
- `engine_v5/sound_design/mixer_v5.py` — Mixagem em camadas com preservação da voz Mako (Gemini) e trilha Lyria, whooshes Doppler, sub-bass impacts, riser, eletricidade, rachaduras, atrito de tênis, sidechain ducking na narração e `loudnorm` (-15 LUFS / -1.2 dBTP).
- `engine_v5/presets/presets_v5.json` — Presets JSON reutilizáveis.
- `engine_v5/validation/qa_v5.py` — 7 testes automatizados (todos passando).

---

## 4. Como Outras IAs Devem Continuar o Trabalho

1. **Rodar os testes antes e depois de qualquer edição:**
   ```powershell
   cd experimentos/nico-instinto-supremo/episodio-01
   python ..\engine_v5\validation\qa_v5.py -v
   python -m unittest discover -s ..\v2\src
   ```
2. **Gerar prancha de personagens / testar 15s prioritários / renderizar episódio completo:**
   ```powershell
   python filme_v5.py modelsheet
   python filme_v5.py test15
   python filme_v5.py rivals
   python montar_v5.py
   python comparar_v4_v5.py
   ```
3. **Criar Episódio 02+:** Copie `presets_v5.json` para o novo episódio, defina os planos via `SHOT_PRESETS` e movimentos via `apply_motion_primitive` + `EXPRESSIONS`, sem duplicar o motor `engine_v5/`.

## 5. Limitações Restantes (Honestidade Técnica)

- O fundo da escola/arquibancada ainda reutiliza a geometria base de `environment_engine.py` (enriquecida com iluminação reativa, rachaduras, partículas de primeiro plano e shaders GPU de DOF/bloom/grading). Uma V6 pode substituir prédios e torcida por camadas pintadas com perspectiva atmosférica ainda mais rica.
- O lip-sync continua orientado por amplitude vocal (envelope RMS da voz Mako), não por fonemas individuais (visemas via Whisper/MFA).
- A renderização por frame em Skia + ModernGL (~330–360 ms/frame em single-thread; ~4x mais rápida em 4 processos paralelos via `montar_v5.py`) ainda depende de CPU para a rasterização Skia; portar a aura/partículas pesadas para shaders GPU reduziria o tempo de render em mais 50%.
