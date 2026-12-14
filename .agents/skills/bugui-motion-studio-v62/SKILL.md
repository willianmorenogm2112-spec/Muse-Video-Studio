---
name: bugui-motion-studio-v62
description: Produzir ou melhorar episódios do canal E Se Bugasse? no motor Canvas 2D programático (motion-studio-pack) seguindo o Workflow V6.2 — roteiro ping-pong de alta retenção, lip-sync a 60 FPS, variedade >= 5 enquadramentos, cache offscreen, render paralelo multi-worker e validação V6.
---

# Skill · E Se Bugasse? Motion Studio V6.2

Use esta skill sempre que o usuário pedir novos episódios, revisões de dinamismo, correções de lip-sync ou melhorias no `motion-studio-pack/motion-studio-pack/`.

## Documentação Obrigatória (Ler Antes de Editar)
1. `motion-studio-pack/motion-studio-pack/docs/12-workflow-v62-roteiro-lipsync.md` — Workflow completo V6.2 (regras de roteiro/falas, sync_audio, lip-sync, direção visual, render paralelo e QA).
2. `motion-studio-pack/motion-studio-pack/prompts/15-workflow-bugui-v62.md` — Prompt mestre atualizado de Etapa A (roteiro + falas + beats) e Etapa B (execução técnica).
3. `motion-studio-pack/motion-studio-pack/presets/e-se-bugasse.md` & `docs/SOLUCOES-RENDER.md` — Paleta oficial (`B.PALETTE`), assinaturas de `draw.js` e armadilhas já corrigidas.

## Pontos Inegociáveis do Padrão V6.2
- **Roteiro & Falas:** Gancho in-media-res com aposta binária em 0–3 s; alternância ping-pong Lua (`Charon`) × Bugui (`Puck`); Escada da Teimosia com Re-Hook forte (~25 s) e objeção real do público no clímax; frases curtas e faladas (7–15 palavras), números por extenso, grafia `Bugui`, máximo 1 palavrão pontual no clímax físico.
- **Áudio & Pauses:** Executar `sync_audio.py` com `--fps 60 --max-pause 0.18 --keep-pause 0.10 --turn-pause 0.08` para eliminar silêncios mortos mantendo respiro natural.
- **Lip-Sync Real:** Sempre `const V = B.voiceState(T, FPS);` (nunca passar índice do turno), aplicando `open: V.buguiOpen` e `open: V.narratorOpen` em todas as cenas.
- **Direção Visual:** >= 5 ambientes/ângulos por episódio, cortes planejados (`Film.cut`) <= 3.9 s, máximo 2 beats seguidos no mesmo cenário, `floorY <= 1365` acima das legendas (`H - 460`), e `getEnvLayer` nos fundos estáticos de `bugui_scenes.js`.
- **QA & Entrega:** `render.mjs --workers 6`, `check.mjs projects/<slug> --v6` verde em 100% das janelas de 6 s (`>= 40%`), `-14 LUFS`, `ffprobe` e inspeção visual da folha de contato + tiras de lip-sync do `out/final.mp4`.


## Evolução V7 Meta Viral (Recomendado como Padrão Geral)
Para aplicar o padrão **Meta Viral V7** do tema ao loop final:
- **Documentação Mestre:** [13-meta-viral-engine-v7.md](file:///c:/Users/willi/OneDrive/%C3%81rea%20de%20Trabalho/Projetos/Code/motion-studio-pack/motion-studio-pack/docs/13-meta-viral-engine-v7.md)
- **Prompt Mestre V7:** [16-meta-viral-v7.md](file:///c:/Users/willi/OneDrive/%C3%81rea%20de%20Trabalho/Projetos/Code/motion-studio-pack/motion-studio-pack/prompts/16-meta-viral-v7.md)
- **Workflow V7:** `.agents/workflows/bugui-v7-meta-producao.md`
- **Upgrades V7/V8 incluídos no motor:**
  - Seleção de tema por matriz `0–25 pts`, empacotamento `<= 50 chars` + `#Shorts`, roteiro `40–48 s` em **Escada de 3 Tentativas** (*But/Therefore* + micro-interrupções + Open-Loop);
  - `B.hookBanner` instantâneo no frame `0.00` + `B.fx.splitVsBanner` + `B.fx.dangerMeter` + `B.captions(..., { highlightMode: 'viral', yellowWords })` em `#ffd23f`;
  - `BP.cam.snapZoom`, `dolly`, `whipPan` + `BP.motion.whipStreak`, `BS.mats.parallaxDust`/`foregroundBeams`/`foregroundSilhouette`, `BS.props.scaleCompare`/`bodyVitalHUD`/`xrayLens`/`crushingWeight`/`dimensionRuler`;
  - Atuação V8 em `B.bugui` (`turn`, `lean`, `handTarget`, `gripStrain`, `airborne`, `xrayFlash`, `gForceSquish`, `windBlast`, `freezeCrust`, `charredSmoke`) + `B.moon` ativa (`prop`, `laserTarget`, `rimLight`) e 5 SFX em `synth.js` (`heartbeat`, `bassDrop`, `alarm`, `crunch`, `rewind`).

## Evolução V17 — Fluidez Pose-a-Pose, SFX Satisfatórios & Nova Linguagem (Shorts vs Longo)
- **Documentação Mestre:** [14-v17-fluidez-sfx-linguagem.md](file:///c:/Users/willi/OneDrive/%C3%81rea%20de%20Trabalho/Projetos/Code/motion-studio-pack/motion-studio-pack/docs/14-v17-fluidez-sfx-linguagem.md)
- **Prompt Mestre V17:** [17-v17-shorts-e-longo.md](file:///c:/Users/willi/OneDrive/%C3%81rea%20de%20Trabalho/Projetos/Code/motion-studio-pack/motion-studio-pack/prompts/17-v17-shorts-e-longo.md)
- **Upgrades V17 no Motor:**
  - `M.anticipation`, `M.impulse`, `M.saccade`, `M.blink` + `B.choreo` (pose-a-pose com locomoção, inclinação, smear de velocidade, mãos sempre articuladas sem bola padrão, cordões do moletom secundários);
  - `BP.cam.crashZoom`, `BP.cam.zoomThrough`, `BP.cam.follow`, `BP.motion.smearArc` + `B.fx.floatingStat`, `B.fx.zoomTunnel`, `B.fx.kineticWordPop`;
  - Novos SFX táteis + Foley WAV 48kHz (`can_open`, `gulp`, `fizz`, `bubble_pop`, `count_tick`, `smear_zip`, `zoom_tunnel`, `plug_snap`, `ecg_beep`, `power_down`) com suporte a `pitch` crescente no `audio.mjs`;
  - Linguagem natural sem jargão de retenção falado em voz alta (modelo **Shorts V17** para ritmo/impacto rápido; modelo **Longo 16:9 V17** "Simulador de 4 Níveis").

## Evolução Studio V2 — Pipeline Completo 9:16 (Obrigatório nos Novos Episódios)
- **Guia Mestre Oficial:** [VIDEO_STYLE_GUIDE.md](file:///c:/Users/willi/OneDrive/%C3%81rea%20de%20Trabalho/Projetos/Code/motion-studio-pack/motion-studio-pack/VIDEO_STYLE_GUIDE.md)
- **Motor & Design System:** `design_system.js` (`Layout` Safe Zones `220/380/190/60`, `SUBTITLE_LANE 1320..1460`, `DS.PostProcessOverlay` com grain/vinheta, contornos `DS.strokeColor`, `DS.focusBadge`, `DS.organicGauge`) + `camera_rig.js` (`CameraRig` 4 camadas `0.3x+DoF / 0.7x / 1.0x / 1.3x`, presets `wide|medium|closeup|extremeCloseup|dutchPanic`, `traumaShake`, `ZoomDiveTransition`, `WhipPanTransition`, `IrisReveal`).
- **Rig V2 & Ambientes Modulares:** Sem `BS.env.gridFloor` nem banners meta/steppers; use `BS.SceneEnvironment` (`bedroomNight`, `bathroomSteam`, `kitchen`, `bodyInterior`, `brainNeural`, `streetDay`) + `BS.science` orgânico; springs (`damping: 12-16, stiffness: 140-220, mass: 0.8-1.2`), `outfit`/`state` contextuais, 6 visemas, trava `activeSpeaker`, e `B.EYE_EXPRESSIONS`.
- **Fonética & Áudio:** `engine/tools/phonetic_dictionary.py` automático no pré-TTS (`Bugui -> Búgui`, `BPM`, `A2A`, `mg`, `°C`), `trim_silence_edges`, `overlapMs` negativo (`-100..-180ms`), `speed: 1.06-1.10` em tensão, auto-ducking `-14..-18dB`, `Film.musicCut` e `Film.foleyLoop` (`-24dB`).
- **QA Automatizado Bloqueante:** Rodar sempre `npm --prefix motion-studio-pack/motion-studio-pack run qa:check -- projects/<slug>` antes do render e inspecionar `out/qa/qa_safezones_contact.png`.

## Arquitetura Pilares 2 & 3 ("Videogame Narrado" — 16:9 Longo & 9:16 Shorts)
- **Templates Oficiais (`new.mjs --preset bugui --pillar 2|3`):** `--format 16:9` gera [project-bugui-long-v2.html](file:///c:/Users/willi/OneDrive/%C3%81rea%20de%20Trabalho/Projetos/Code/motion-studio-pack/motion-studio-pack/engine/templates/project-bugui-long-v2.html); `--format 9:16 --pillar 2|3` gera [project-bugui-short-v2.html](file:///c:/Users/willi/OneDrive/%C3%81rea%20de%20Trabalho/Projetos/Code/motion-studio-pack/motion-studio-pack/engine/templates/project-bugui-short-v2.html).
- **Prompts Mestres Pilares 2 & 3:** [18-longo-v2-pilares-2-e-3.md](file:///c:/Users/willi/OneDrive/%C3%81rea%20de%20Trabalho/Projetos/Code/motion-studio-pack/motion-studio-pack/prompts/18-longo-v2-pilares-2-e-3.md) (16:9, `endBridgeCard`) e [19-shorts-v2-pilares-2-e-3.md](file:///c:/Users/willi/OneDrive/%C3%81rea%20de%20Trabalho/Projetos/Code/motion-studio-pack/motion-studio-pack/prompts/19-shorts-v2-pilares-2-e-3.md) (9:16, `splitScreenVS` horizontal, `bulletTime <= 2.5s`, `loopBridge` + `B.pillarV2`).
- **Recursos Comuns no Motor:** `B.bugui({ damageLevel: 0..5 })`, `B.pillarV2.counterHud`/`chronoHud`, `Film.musicGears` (3 marchas), `record_scratch`, `clock_tension` e `tinnitus`.

## Evolução Studio V3 (Híbrida) — Câmera & Caretas V1 + Cenário 2.5D em 5 Camadas
- **Ativação no CLI:** `node engine/tools/new.mjs <slug> --preset bugui --format 9:16|16:9 --pillar 2|3 --mode v3-hybrid` (padrão para `--preset bugui`; use `--mode v2` para legado V2). Ativa `Film.config({ ..., studioV2: true, v3Hybrid: true })`.
- **Motor 2.5D (`camera_rig.js` + `bugui_scenes.js` + `design_system.js`):** `CameraRig.render` com 5 camadas reais (`bgSky` `0.12x` -> `bgFar` `0.35x` + DoF + `DS.aerialHaze`/`DS.lightShafts` -> `bgMid` `0.72x` + `BS.depth.perspectiveFloor` + `DS.projectedShadow` -> `actors` `1.0x` -> `fgProps` `1.42x` + bokeh DoF via `BS.depth.fgFrameProp` + `foregroundFX`), novos presets `comicSnap`, `megaCloseCareta`, `lowHero`, `whipDutch`, `crashZoom` (hitstop), `dollyArc`, `rackFocus` e `DS.comicActionLines`.
- **Rig Expressivo V3 (`bugui_rig.js`):** `B.CARETAS` (`hubris_king`, `brain_freeze_zap`, `cheek_explosion`, `soul_exit`, `jaw_drop_shock`, `rage_stubborn`, `dizzy_ko`, `realization_doom`), 10 olhos V3 (`bug_eyes`, `cross_eyed`, `smug_brow`, `rage_fire`, `soul_left`, `cry_gush`, `star_hype`, `hypno_spiral`, `freeze_crack`, `deadpan_glare`), 6 `mouthExpr`, emotes (`veinPop`, `bigSweatDrop`, `shockSparks`, `earSteam`, `soulGhost`, `hairShock`, `doomShadow`) e Lua `B.MOON_CARETAS` (`monoclePop`). Novos cenários 2.5D: `iceCreamParlor` e `palateTunnel`.
