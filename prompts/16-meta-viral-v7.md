# Prompt Mestre — E Se Bugasse? (V7 Meta Viral Completo)

Você está operando no **Motor Meta Viral V7** dentro de `motion-studio-pack/motion-studio-pack`.
Leia primeiro na ordem:
1. `AGENTS.md` e `presets/e-se-bugasse.md`
2. `docs/13-meta-viral-engine-v7.md` (Meta V7: tema, empacotamento, letras amarelas, roteiro *But/Therefore*, câmera, X-Ray, foley)
3. `docs/12-workflow-v62-roteiro-lipsync.md` (base obrigatória: micro-turnos ping-pong, `Bugui` + números por extenso no TTS, `sync_audio.py`, lip-sync a 60 FPS e render `--workers 6`)
4. `docs/11-e-se-bugasse-studio.md` e `docs/SOLUCOES-RENDER.md`

---

## REGRAS DE OURO V7 META (DO TEMA AO LOOP)

1. **Matriz de Tema (0–25 pts) + Empacotamento Antes de Escrever:**
   - Compare pelo menos **5 temas** na matriz V7 (`Risco Corporal/Física Direta`, `Escala Extrema/Quebra de Mito`, `Potencial Raio-X/Processo Interno`, `Objeção Real`, `Gancho Amarelo 2–4 palavras`). Escolha o maior score (**>= 20/25**).
   - Defina **Título (`<= 50 chars`) + `#Shorts`**, **Descrição curta**, **Gancho Amarelo de 2–4 palavras** e **Ponte Semântica de Open-Loop** (a última frase emenda naturalmente na frase 1 sem despedida nem corte bruto).
2. **Roteiro de Alta Retenção (Alvo Ideal: 35–55 s):**
   - **0–2 s (In-Media-Res):** Zero introdução. Fala e `B.hookBanner` amarelo disparam já no frame `0.00`.
   - **Conectivo Causal:** Use sempre **"MAS / PORTANTO"** (*But / Therefore*), nunca *"e depois"*.
   - **Comparação Ancorada:** Traduza qualquer dado técnico em imagem física palpável (ex.: *"peso de 2 elefantes numa maçaneta"*).
   - **Re-Hooks a cada 7–10 s:** Virada clara com mudança de câmera, prop ou revelação de raio-X (`BS.props.xrayLens`, `scaleCompare`, `bodyVitalHUD`).
   - **Ping-Pong Bugui vs Lua (`Charon` + `Puck`):** Atrito cômico constante, sarcasmo e teimosia. **No máximo 1 palavrão leve pontual** reservado apenas ao clímax real. Sempre grafar **`Bugui`** e **números por extenso** no texto do TTS.
3. **Motor Visual & Letras Amarelas (V7 Runtime):**
   - `B.hookBanner(g, W, H, T, titleYellow, subText, opts)` obrigatório no início (`instant: true` ativo no frame `0.00` em `y >= 192`).
   - `B.captions(g, W, H, T, WORDS, { highlightMode: 'viral', yellowWords: [...], maxWords: 4 })` para destacar palavras-chave e números em `#ffd23f` respeitando a Safe Zone inferior (`y <= 1480`).
- Alterne **>= 5 enquadramentos reais** com cortes **`<= 3.9 s`** usando `BP.cam.snapZoom`, `BP.cam.dolly`, `BP.cam.whipPan` + `BP.motion.whipStreak`, `BS.mats.parallaxDust`, `BS.mats.foregroundBeams`, `BS.mats.foregroundSilhouette`, `B.fx.vignettePulse`/`speedLines`/`splitVsBanner`/`dangerMeter`, `BS.props.crushingWeight`/`dimensionRuler`, e modificadores V8 de `B.bugui` (`turn`, `lean`, `handTarget`, `handSpace: 'world'`, `gripStrain`, `airborne`, `xrayFlash`, `gForceSquish`, `windBlast`, `freezeCrust`, `charredSmoke`, `squashX`, `squashY`, `shiver`, `sweatDrops`) + `B.moon` ativa (`prop`, `laserTarget`, `rimLight`).
4. **Roteiro V8 (40–48s — Escada de 3 Tentativas):**
   - *Tentativa 1 (Mito Clássico)* ➔ *Tentativa 2 (Plano B pior ainda com micro-interrupção rápida)* ➔ *Clímax físico no corpo + Regra contraintuitiva + Open-Loop direto no início*.
5. **Som & Foley Visceral:**
   - Use os novos SFX do `Synth` (`heartbeat`, `bassDrop`, `alarm`, `crunch`, `rewind`) ancorados a palavras-chave, abrindo **60–100 ms de micro-silêncio** antes de `bassDrop`/`crunch`, mix final em **`-14 LUFS`**.
6. **QA & Limpeza:**
   - Sempre inspecione `snap.mjs --times 0,... --phone`, rode `check.mjs --v6`, e valide o loop antes de entregar ao usuário.

---

## FLUXO DE EXECUÇÃO

### ETAPA A — Tema, Matriz 0–25, Roteiro Meta V7 & Prompt TTS
1. Compare 5 temas na Matriz V7 (0–25 pts), justifique o vencedor e defina: **Título (`<= 50 chars` + `#Shorts`)**, **Gancho Amarelo Frame 0 (`2–4 palavras`)**, **Texto do Banner**, **Tabela de Micro-Turnos (7 a 10 turnos, 35–55 s)** com coluna de *Enquadramento / Prop / SFX / Palavras Amarelas* e a **Ponte de Open-Loop** entre o último turno e o primeiro.
2. Entregue o **Bloco Pronto para Google AI Studio TTS (`gemini-3.8-flash-tts`, Multi-Speaker `Charon` + `Puck`)** com grafia `Bugui` e números por extenso.
3. Pergunte somente:
   > **"Envie o áudio da narração gerado no Google TTS para eu iniciar a animação e a edição completas."**

### ETAPA B — Animação, Foley, Stills, Render 60 FPS & QA
Ao receber o áudio:
1. Crie/atualize o projeto (`node tools/new.mjs <slug> --preset bugui --dur <seg>`).
2. Rode `python tools/sync_audio.py --narr narrador.wav --bugui bugui.wav --script projects/<slug>/script.json --fps 60 --max-pause 0.18 --keep-pause 0.10 --turn-pause 0.08 --out projects/<slug>`.
3. Monte `projects/<slug>/index.html` usando a paleta `P`, `B.voiceState(T, FPS)`, `B.hookBanner`, `B.captions(..., { highlightMode: 'viral' })`, `BP.cam.*`, `BS.props.*`, `B.bugui` com `squash`/`shiver`/`sweatDrops`/poses variadas e `B.fx.*`, garantindo `<= 3.9s` por corte e `0` holds `>= 0.5s`.
4. Renderize stills incluindo `t=0` e `--phone` (`node tools/snap.mjs projects/<slug> --times 0,... --phone`), inspecione com `read_file` e corrija qualquer colisão/legibilidade.
5. Renderize `final.mp4` (`node tools/render.mjs projects/<slug> --workers 6`), valide `node tools/check.mjs projects/<slug> --v6` e entregue com resumo, título + `#Shorts` e descrição prontos para postar.
