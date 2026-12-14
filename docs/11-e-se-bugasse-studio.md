# 11 · Modo E Se Bugasse? — Arquitetura Reutilizável no Motion Studio

Este documento detalha os mecanismos criados para transformar episódios do canal **E Se Bugasse?** em módulos padronizados, acumulativos e à prova de regressões dentro do `motion-studio-pack`.

---

## 1. Módulos Adicionados à Biblioteca (`engine/runtime/`)

### `bugui_rig.js` (`window.B`)
Centraliza personagens, marca, legendas V6 e FX com pureza determinística:
- **`B.PALETTE`**: Paleta canônica verificada do canal.
- **`B.voiceState(T, fps)`**: Lê `SPEAKER_TURNS` e interpola `VOICE_AMP` frame a frame (60 FPS) para abrir a boca (`buguiOpen` / `narratorOpen`) de quem realmente está falando.
- **`B.tag(g, x, y, text, opts)`**: Selo/badge elástico com contorno canônico e auto-ajuste (`D.fit`) que impede qualquer estouro de margem em tela de celular (`360px`).
- **`B.captions(g, W, H, T)`**: Sistema de legendas Pop-Pill em blocos de 3–5 palavras (Regra 7 V6), com badge dinâmico do falante (`BUGUI` / `LUA`) e palavra ativa destacada em pílula colorida.
- **`B.bugui(g, opts)`**: Rig completo do Bugui com respiração torácica (`+2.4%` Y), conservação de volume em X, troca de peso, piscadas irregulares, sobrancelhas expressivas, boca horizontal corrigida (`cy=34`) e biblioteca expandida de poses (`idle`, `run`, `walk`, `sit`, `wring`, `point_nose`, `hands_on_ears`, `puff_chest`, `thinking`, `wave`, `shock_freeze`, `reach_prop`) + props (`pastel`, `stopwatch`, `coffee_hot`, `coffee_frozen`, `phone`, `flashlight`).
- **`B.moon(g, opts)`**: Lua Narradora com monóculo dourado, corrente pontilhada, halo, pálpebras irônicas, speech bounce e eye-tracking.
- **`B.scientist` & `B.bystander`**: Elenco secundário canônico para demonstrar causas e consequências físicas em cena.
- **`B.fx`**: `sunburst`, `impactStars`, `breathCloud`.

### `bugui_presets.js` (`window.BP`)
Preserva presets testados de câmera e animação com física real:
- **`BP.cam.live(g, W, H, t, dur)`**: Deriva bi-harmônica contínua (`sin` + `cos`) + zoom lento.
- **`BP.cam.shot(g, W, H, type, focus, t, dur)`**: Enquadramentos formais (`wide`, `medium`, `close_face`, `insert_object`, `low_angle`, `dutch`) com trava matemática que impede a câmera de revelar bordas fora do overscan.
- **`BP.cam.punch(g, W, H, t, tHit)`**: Punch-in elástico via `M.sp(..., 'slam')` somado a `M.shake` com decaimento exponencial.
- **`BP.motion.anticipateSquash(t, t0)`**: Ciclo antecipação (recuo) → estalo → squash & stretch → estabilização.
- **`BP.motion.wipeSplat(...)`**: Transição estilizada para troca de grandes atos (deve sempre acompanhar `Film.cut(t)`).

### `bugui_scenes.js` (`window.BS`)
Cenários multi-camadas completos (todos com **overscan de -300 a +600 px**), materiais e gráficos científicos animados:
- **Cenários (`BS.env`)**: `gym`, `livingRoom`, `cityStreet` (suporta `freezeLevel`), `bloodstream`, `microLab`, `rooftopOverlay` (anima sobre imagem gerada).
- **Props Científicos (`BS.props`)**: `glassTank` (líquido ondulando + bolhas), `scale` (balança física inclinável), `gaugeBar` (medidor diegético), `thermometer` (termômetro reativo).
- **Materiais (`BS.mats`)**: `glassSheen`, `frostOverlay`, `scanlineLaser`.

---

## 2. Sistema de Sincronização (`engine/tools/sync_audio.py`)

O áudio real do **Google TTS 3.8 Flash** sempre define a timeline do vídeo:
- **Entrada:**
  - 1 WAV único (mono ou dual-speaker) exportado do AI Studio, **ou**
  - 2 WAVs separados (`--narr charon.wav --bugui puck.wav --script script.json`).
- **Processamento:**
  1. Converte automaticamente para PCM16 mono 48kHz (`voice.wav`).
  2. Executa alinhamento palavra por palavra com `faster-whisper` em `pt-BR`, corrigindo variantes da marca (`"Bug"`, `"boogie"` → `"Bugui"`).
  3. Calcula a envoltória acústica real RMS a **60 FPS** (`VOICE_AMP`) normalizada no percentil 95.
  4. Identifica turnos de falantes (`SPEAKER_TURNS`) e exporta `words.json`, `words.js`, `voice_envelope.js` e `legendas.srt`.
- **Consumo no HTML (`<script src>`):** Funciona offline em `file://` sem depender de `fetch()`.

---

## 3. Portão de Qualidade (`engine/tools/check.mjs --v6`)

Além dos testes base (zero erros JS, zero APIs banidas, determinismo por hash SHA-1, zero quadros vazios, zero bordas pretas, cortes planejados e `-14 LUFS`), o parâmetro `--v6` valida a **Janela Deslizante de 6 segundos**:
- Varre todo o filme segundo a segundo em janelas de `6 * fps`.
- Exige que a variação de movimento entre trechos calmos (`p10`) e picos (`p90`) seja **$\ge 40\%$** em cada janela, garantindo ritmo dinâmico do início ao fim.

---

## 4. Expansões Extraídas do Episódio `elevador-caindo`

- **`engine/runtime/bugui_rig.js` (`window.B`)**:
  - Poses físicas adicionadas a `B.bugui()`: `'crouch_jump'` (pernas flexionadas prontas para salto), `'lie_flat'` (deitado reto no piso protegendo a cabeça) e `'star_pose'` (estrela no chão).
  - Prop facial `headBump: true` (galo pulsante com estrelas orbitando após colisão com teto).
  - `B.captions()` refinado para agrupar blocos de 3–4 palavras isolados por turno (`curTurn`) e `B.fx.sunburst()` compatível com `dark: 'transparent'` sobre cenários ativos.
- **`engine/runtime/bugui_scenes.js` (`window.BS`)**:
  - Cenários novos: `BS.env.elevatorShaft()` (poço metálico vertical com parallax, marcador de andar, alarme pulsante e rachadura de teto) e `BS.env.historicSkyline1945()` (Nova York Art Deco com Empire State e holofotes).
  - Props e materiais reutilizáveis: `BS.mats.gridFloor()`, `BS.props.velocityComparison()` (vetores `-85 + 5 = -80 km/h`), `BS.props.springCables()` (molas de aço comprimíveis) e `BS.props.gForceWave()` (distribuição de força G pelo piso); `BS.props.gaugeBar()` passa a aceitar tanto `pct` quanto `value`/`max`/`unit`.
- **`engine/tools/sync_audio.py`**:
  - Divisor automático `slice_by_silences_and_anchors()` que combina vales reais de silêncio e palavras-âncora no fim de cada turno ao intercalar `--narr` e `--bugui` com `--script`.

---

## 5. Expansões V6.2 Extraídas do Episódio `aviao-porta` (Workflow Completo em `docs/12-workflow-v62-roteiro-lipsync.md`)

- **`engine/runtime/bugui_rig.js` (`window.B`)**:
  - `B.PALETTE`: adicionados `lime: '#84cc16'` e `amber: '#f59e0b'`.
  - `B.voiceState(T, fps)`: autocorreção de `(!fps || fps < 12)` para `root.VOICE_FPS || 60` e retorno conjunto de `narratorOpen` e `moonOpen`.
  - `B.bugui()` e `B.moon()`: limiar acústico reduzido para `open > 0.04`, articulação silábica ativa mesmo em `scream`/`shock`/`pain`/`frozen` e `speechBounce` enquanto falam.
- **`engine/runtime/bugui_scenes.js` (`window.BS`)**:
  - Cache offscreen estático determinístico `getEnvLayer(key, w, h, drawFn)` aplicado ao `airplaneCabin`.
  - 4 novos enquadramentos/ângulos reutilizáveis: `BS.env.airplaneHandleCloseUp` (ECU da trava + manômetro + flechas de pressão), `BS.env.airplaneExterior` (avião entre cúmulos no céu em zoom externo), `BS.env.splitBanter` (tela dividida diagonal/dinâmica Lua × Bugui) e `BS.env.cabinCeilingLowAngle` (contra-plano dramático do teto com máscaras de oxigênio caindo).
- **`engine/tools/sync_audio.py`**:
  - `tighten_segment_silences()` com `--max-pause`, `--keep-pause` e `--turn-pause` para comprimir vácuos entre palavras mantendo timestamps exatos e gravando `window.VOICE_FPS`.
- **`engine/tools/render.mjs` & `engine/tools/lib.mjs`**:
  - Novo `grabFrame(page, t, scale, format, quality)` e orquestração multi-worker (`--workers 6`, `--fast`, `--fmt webp|png`) com concatenação lossless via `ffmpeg -f concat`.

---

## 6. Upgrades Meta Viral V7 no Runtime & Scaffold (`docs/13-meta-viral-engine-v7.md`)

- **`engine/runtime/bugui_rig.js`**:
  - `B.hookBanner(g, W, H, T, titleYellow, subText, opts)`: banner amarelo `#ffd23f` instantâneo já no frame `0.00` (`instant !== false`), respeitando safe zone superior (`y >= 192`).
  - `B.captions(..., { highlightMode: 'viral', yellowWords })`: destaca números, palavras de risco/impacto e termos customizados em `#ffd23f` com pop `1.06x` na palavra ativa.
  - `B.bugui`: suporte a `squashX`/`squashY`/`squash`, `shiver`, `sweatDrops`, novas poses `'point_argue'` e `'flail_panic'`, além de correção em `headBump`.
  - `B.fx.vignettePulse` & `B.fx.speedLines`: pulso de alerta nas bordas e linhas de velocidade.
- **`engine/runtime/bugui_presets.js`**:
  - `BP.cam.snapZoom`, `BP.cam.dolly`, `BP.cam.whipPan` e `BP.motion.whipStreak` para cortes rítmicos de alto contraste.
- **`engine/runtime/bugui_scenes.js`**:
  - Profundidade 2.5D (`BS.mats.parallaxDust`, `BS.mats.foregroundSilhouette`) e props explicativos de alto impacto (`BS.props.scaleCompare`, `BS.props.bodyVitalHUD`, `BS.props.xrayLens`).
- **`engine/runtime/draw.js` & `engine/runtime/synth.js`**:
  - `D.arrow` unificado aceitando cor simples ou objeto `{ color, stroke, lw, head }` com contorno.
  - 5 novas vozes determinísticas de foley em `Synth`: `heartbeat`, `bassDrop`, `alarm`, `crunch`, `rewind`.
- **`engine/tools/new.mjs` & Templates (`project-bugui.html`, `docs/shotlist.md`)**:
  - Scaffold `--preset bugui` inicializa `window.VOICE_FPS = 60;`, `script.json` ping-pong em 7 micro-turnos, `shotlist.md` com matriz `0–25 pts` + Open-Loop e `index.html` com todos os componentes V7 prontos.
