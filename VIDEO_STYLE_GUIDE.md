# VIDEO STYLE GUIDE — E Se Bugasse? (Studio V2 · 9:16 & 16:9)

Diretriz oficial para **todos os próximos episódios** (Shorts `9:16` e Vídeos Longos `16:9`) criados no `motion-studio-pack`.

---

## 1. Narrativa, Roteiro & Retenção Natural

- **Hook no Frame 0 (`0.00s`):** Proibido abrir com logo, apresentação ou vinheta lenta. O vídeo começa no meio da ação/crise já com som (`bassDrop` / SFX tátil), contraste claro e tensão visual imediata.
- **Português Brasileiro Natural (Zero Jargão de Retenção):** Fale como humanos reais em ritmo dinâmico. É **proibido** colocar falas ou rótulos meta artificiais na tela (`TERMO DO CANAL`, `LÓGICA TORTA #1`, `NÍVEL 1/2/3`, barras `1. X | 2. Y | 3. Z`).
- **Rigor Científico em Metáfora Visual:** Traduza fisiologia/física real (A2A, vasoconstrição, BPM, cafeína, adrenalina, choque térmico) com números corretos transformados em animações orgânicas de tela cheia (`BS.science`), nunca em gráficos estilo slide de PowerPoint.
- **Open-Loop Obrigatório no Final:** Nunca termine com despedida fria nem CTA longo ("Curta, comente e se inscreva"). O último turno (`N4` / fechamento) deve puxar uma consequência aberta ou ironia que se conecta de volta ao primeiro segundo do loop (`0.00s`).

---

## 2. Dicionário Fonético, TTS & Mixagem de Áudio

- **Pré-processamento Fonético Obrigatório:** Todo roteiro passa por `engine/tools/phonetic_dictionary.py` (`Bugui` -> `Búgui`, `BPM` -> `bê pê ême`, `A2A` -> `á dois á`, `mg` -> `miligramas`, `°C` -> `graus Celsius`). Os scripts `new.mjs`, `voice.py`, `sync_audio.py` e `build_long_audio.py` geram automaticamente `script_tts.json` e `tts_prompt.txt` sem alterar as legendas corretas em `words.js`.
- **Ritmo Conversacional:**
  - `trim_silence_edges()` remove silêncios mortos nas pontas de cada fala mantendo a integridade de consoantes.
  - Use `overlapMs` negativo (`-100` a `-180` ms) no turno que interrompe o falante anterior para diálogos ágeis.
  - Em falas de tensão/pânico, marque `"energy": "panic"` (ou `"speed": 1.06` a `1.10`) para acelerar entrega via FFmpeg `atempo` preservando pitch e reduzir pausas internas.
- **Mixagem Cinematográfica (`audio.mjs` & `synth.js`):**
  - Voz em `-13.5 LUFS`; música com **auto-ducking** entre `-14 dB` e `-18 dB` abaixo da voz (`-29.5 LUFS` + sidechain 4.5:1); master final em `-13.2 LUFS`.
  - **Corte Seco de Música:** `Film.musicCut(t, dur, { mode: 'silence' | 'sub_bass' | 'heartbeat' })` (`dur` entre `0.20s` e `0.40s`) nos picos de choque dramático.
  - **Ambiência (`foleyLoop`):** `Film.foleyLoop('kitchen_hum' | 'bathroom_steam' | 'room_night' | 'body_pulse' | 'neural_hum' | 'street_air', { gainDb: -24 })`.

---

## 3. Motor de Animação & Rig V2 (`bugui_rig.js` + `motion.js`)

- **Proibido Teleporte:** Toda mudança de posição, escala, ângulo ou pose dentro do mesmo plano usa `B.choreo(...)` ou `M.spring(...)` (`damping: 12–16`, `stiffness: 140–220`, `mass: 0.8–1.2`) / `M.ease.outBack`.
- **Vida Contínua + Secundárias:**
  - Respiração constante do tronco (`scaleY 1.00 .. 1.025`), piscar procedural natural (`M.blink` `2.5s–4.5s`), micro-flutuação contínua na Lua (`B.moon`).
  - *Follow-through* de 2–4 frames em cabeça/cabelo/acessórios (`headFollowX/Y`, `hairFollowRot`) e **Squash & Stretch** com preservação de volume (`M.squashStretch`, `M.squashImpulse`).
- **Estados & Roupas Contextuais (`B.bugui`):** Use `outfit: 'casual' | 'towel' | 'pajamas' | 'workout'` e `state: 'normal' | 'wet' | 'sweating' | 'freezing' | 'flushed'` coerentes com a cena (nunca personagem agasalhado no banho ou seco debaixo d'água).
- **Trava Estrita de Lip-Sync & Enum Ocular:**
  - A boca **só abre** quando `characterId === activeSpeaker`. O ouvinte fica com boca travada em `0` e reage passivamente (olhar na direção de quem fala, gotas de suor, sobrancelha tensa).
  - Suporte nativo a **6 visemas** (`closed`, `A`, `E`, `O`, `F_V`, `panic_open`).
  - Use `B.EYE_EXPRESSIONS` (`neutral`, `focused`, `skeptical`, `wide_shock`, `pinprick_panic`, `pain_squint`, `tired_droop`, `dizzy_spiral`, `happy_arc`). Expressões cômicas extremas são bloqueadas pelo motor em cenas de dor, choque ou pânico.

---

## 4. Câmera 2.5D, Direção de Arte Modular & Safe Zones

- **`<CameraRig>` (4 Camadas):** Separe sempre `bgFar` (`0.3x` + *DoF blur* em closes), `bgMid` (`0.7x`), `actors` (`1.0x`) e `foregroundFX` (`1.3x`).
- **Presets & Shake:** Use `wide`, `medium`, `closeup`, `extremeCloseup`, `dutchPanic` (`3°–6°`) + `traumaShake` exponencial.
- **Transições Motivadas:** Use `CameraRig.transitions.ZoomDiveTransition`, `WhipPanTransition` ou `IrisReveal` combinadas com `CameraRig.cueTransition(Film, tCut, ...)` para sincronizar o `whoosh` / `zoom_tunnel`.
- **Direção de Arte Modular:**
  - **Banido** `BS.env.gridFloor` como piso padrão. Use `BS.SceneEnvironment` (`bedroomNight`, `bathroomSteam`, `kitchen`, `bodyInterior`, `brainNeural`, `streetDay`).
  - **Acabamento Global Obrigatório:** `DS.PostProcessOverlay(g, W, H, T)` (grain `3%–5%` + vinheta radial), contornos coloridos `40%` mais escuros (`DS.strokeColor`), *rim light* (`DS.rimLight`) e sombras de contato (`DS.contactShadow`).
  - **1 Foco + 1 Texto Curto:** Máximo 1 elemento focal + 1 texto curto (`2–4` palavras via `DS.focusBadge` / `DS.organicGauge`), sem sobrepor rótulos a arcos/ponteiros.
- **Safe Zones Invioláveis (`1080×1920`):**
  - `SAFE_TOP = 220` · `SAFE_BOTTOM = 380` · `SAFE_RIGHT = 190` (`x <= 890`) · `SAFE_LEFT = 60`
  - **`SUBTITLE_LANE` exclusiva (`y: 1320..1460`):** Somente legendas `B.captions(..., { style: 'v2_clean', maxWords: 3 })` (2–3 palavras por bloco). Nenhum personagem, órgão, gráfico ou botão pode cruzar essa faixa.

---

## 5. Arquitetura Vídeo Longo Studio V2 (`16:9` · `1920×1080` · 8–12 min · "Videogame Narrado")

Para reter acima de `50%+` em vídeos longos, o episódio funciona como um **simulador/videogame narrado** (nunca aula ilustrada nem dashboard SaaS):

1. **Engenharia do Gancho em 3 Batidas (`0:00` a `0:20`):**
   - **Batida 1 — Frame 0 no Caos (Flashforward):** Bugui já no clímax/colapso com som imediato (`bassDrop` / `record_scratch`).
   - **Batida 2 — Quebra do Senso Comum:** Afirmação contra-intuitiva que desmonta o que 90% acha que mata/salva.
   - **Batida 3 — Promessa da Escala:** Deixe explícita a régua completa da simulação (*"da dose 1 até o limite exato"* ou *"do primeiro milissegundo até 24 horas"*).
2. **Os Dois Motores de Retenção + Melhorias Anti-Queda:**
   - **Pilar 2 — `"Quantos X Você Aguenta?"` (Escada de Doses):** Zona Segura (`damageLevel: 0–1`) ➔ Falso Alívio (`1–2`) ➔ **Twist de Curva Dupla + Gambiarra do Bugui no meio do vídeo** (`2–3`, onde uma substância secundária/meia-vida ou tentativa real de "burlar" acelera o problema) ➔ Ponto Sem Volta (`4`) ➔ O Limite Exato + Ponte de Sessão (`5`).
   - **Pilar 3 — `"E Se..." Absurdos e Física Caótica` (Motor Dominó):** Expectativa de Hollywood vs. Realidade Física ➔ Efeito Dominó Cronológico (`00:01s ➔ 00:15s ➔ 01:00m ➔ 24:00h`, alternando **Escala Micro do Corpo × Escala Macro do Ambiente**) ➔ **"E Se o Bugui Tentasse Burlar?"** (a gambiarra piora 10x pela física) ➔ Ponte de Sessão.
3. **Regra do HUD Único (`B.longV2`, Zero Poluição SaaS):**
   - **Banidos** `progressHud`, `depthLadder` e selos meta. Use **apenas 1 marcador orgânico** num canto seguro:
     - Pilar 2: `B.longV2.counterHud(g, 100, 82, { icon, count, unit, bpm, dangerPct, popT, T })` (branco/ciano ➔ âmbar ➔ vermelho pulsante).
     - Pilar 3: `B.longV2.chronoHud(g, 100, 82, { timeLabel, metricLabel, dangerPct, T })`.
4. **Rodízio dos 4 Modos de Câmera (Pattern Interrupt a cada `8s–15s`):**
   - **Modo 1:** *Plano de Atuação 2.5D* (`CameraRig.render` em 4 camadas + `B.choreo` com molas).
   - **Modo 2:** *Tela Dividida Orgânica* (`DS.splitScreenVS` — Expectativa/Superfície × Realidade/Interior).
   - **Modo 3:** *Mergulho Microscópico 100% Visual* (`ZoomDiveTransition` + `BS.science`, zero texto miúdo).
   - **Modo 4:** *Câmera Lenta Analítica (`CameraRig.bulletTime`)* — congela o Bugui dessaturado no caos enquanto a Lua em destaque explica por ~4s e destrava com impacto sonoro!
5. **Degradação Física Contínua (`damageLevel: 0.0 .. 5.0` no `B.bugui`):**
   - Evolua `damageLevel` ao longo do vídeo (olheiras progressivas, postura arriada, suor, mechas arrepiadas, tremor, pupilas de choque e fumaça de exaustão no nível 5) para que qualquer ponto da barra do YouTube mostre transformação física visível.
6. **Arco Sonoro de 3 Marchas + Ponte de Sessão de 5s:**
   - Use `Film.musicGears([{ start, end, gear: 1 }, { ..., gear: 2 }, { ..., gear: 3 }])` + `record_scratch`, `clock_tension` e `tinnitus`.
   - Safe Zones `16:9`: `SAFE_16X9` (`x: 84..1836`, `y: 64..944`), `SUBTITLE_LANE_16X9` (`y: 948..1044`, máx. `4–5` palavras) e canto inferior direito (`x > 1680, y > 918`) livre do relógio do player.
   - Encerre sempre em **5 segundos** com `B.longV2.endBridgeCard(...)` apontando direto para o card clicável de Tela Final `16:9` (zero *"tchau / se inscreve"*).

---

## 6. Shorts Studio V2 com Pilares 2 & 3 (`9:16` · `35–50 s` · "Videogame Narrado")

Versão comprimida de alta retenção (`70%+`) dos Pilares 2 (*"Quantos X Você Aguenta?"*) e 3 (*"E Se..." Absurdos & Física Caótica*) para YouTube Shorts, Reels e TikTok:

- **Comando oficial:** `node engine/tools/new.mjs <slug> --preset bugui --format 9:16 --pillar 2|3` (usa `engine/templates/project-bugui-short-v2.html`).
- **Régua de Tempo & Cortes V6 (plano `<= 4s`, pose `<= 2s`, `>= 2` eventos por janela de `6s`):**
  - `0%–8%` (`0–3.2 s`): **Gancho em 3 batidas em `0–2 s`** — Frame `0.00` no caos (`damageLevel: 3.8`, `flail_panic`, `bassDrop`) + quebra de senso comum + promessa da escala em corte rápido para `smug_hip`.
  - `8%–30%`: **Zona Segura / Falso Alívio** — `DS.splitScreenVS` **horizontal** automático (`orientation: 'auto'`: topo = *O QUE PARECE*, baixo = *DENTRO DO CORPO*), trocando poses e ritmo a cada `2–3 s`.
  - `30%–55%`: **Twist + Gambiarra do Bugui** — `CameraRig.cueTransition(Film, t, 'freeze', { sfx: 'record_scratch' })` dispara `CameraRig.bulletTime` comprimido (`<= 2.5 s`) enquanto a Lua revela por que o "atalho" piora tudo; destrava no impacto.
  - `55%–82%`: **Ponto Sem Volta** — `ZoomDiveTransition` para `brainNeural`/`bodyInterior` (`BS.science`) e colapso do Bugui (`damageLevel: 3.8 -> 4.6`).
  - `82%–100%`: **Limite Exato (`damageLevel: 5.0`) + Loop Perfeito** — `dutchPanic` + **`B.longV2.loopBridge`** (ou alias **`B.pillarV2`**) com ícone de *rewind* e flash branco radial nos últimos `1.8 s` emendando direto no Frame `0.00` (sem Tela Final nem CTA longo).
- **HUD Único & Legendas:** Posicione apenas 1 HUD orgânico (`counterHud` ou `chronoHud`) em `(80, 236)` (topo esquerdo seguro dentro de `SAFE_RECT`) e legendas `v2_clean` com **máximo de 3 palavras** em `SUBTITLE_LANE` (`y: 1320..1460`).
- **Arco Sonoro de 3 Marchas Comprimido:** `Film.musicGears` (`gear1 -> gear2 -> gear3` com corte seco antes da crise), pulsos de `clock_tension` na Marcha 2 e `tinnitus` curto (`1.0 s`) na abertura da Marcha 3.

---

## 7. Gate Obrigatório Pré-Render (`qa:check`)

Antes de gerar o MP4 final de qualquer novo episódio (`9:16` ou `16:9`):
```bash
npm run qa:check -- projects/<nome-do-episodio>
node engine/tools/render.mjs projects/<nome-do-episodio> --workers 6
node engine/tools/check.mjs projects/<nome-do-episodio> --v6
```
Inspecione sempre `projects/<nome-do-episodio>/out/qa/qa_safezones_contact.png` visualmente para confirmar enquadramentos, safe zones, lip-sync e ausência de colisões.

---

## 8. Modo Studio V3 (Híbrida) — Câmera & Caretas V1 + Profundidade 2.5D em 5 Camadas

Padrão recomendado para novos episódios `bugui` (`node engine/tools/new.mjs <slug> --preset bugui --format 9:16|16:9 --pillar 2|3 --mode v3-hybrid`), preservando 100% de retrocompatibilidade V2:
- **Configuração:** `Film.config({ ..., studioV2: true, v3Hybrid: true })`.
- **5 Camadas Reais (`CameraRig.render`):** `bgSky` (`0.12x`) ➔ `bgFar` (`0.35x` + *DoF blur* + `DS.aerialHaze` + `DS.lightShafts`) ➔ `bgMid` (`0.72x` + `BS.depth.perspectiveFloor` com ponto de fuga ligado a `cam.panNormX` + `DS.projectedShadow`) ➔ `actors` (`1.00x`) ➔ `fgProps` (`1.42x` + *bokeh DoF* via `BS.depth.fgFrameProp`) + `foregroundFX` (`1.32x`).
- **Câmera Ultra-Expressiva V1 (`CameraRig`):** Novos presets `comicSnap`, `megaCloseCareta`, `lowHero`, `whipDutch`, além de `spec.crashZoom` (antecipação + hitstop + shake), `spec.dollyArc` (travelling orbital) e `spec.rackFocus` + `DS.comicActionLines`.
- **Caretas V1/V3 (`bugui_rig.js`):** Presets prontos `B.CARETAS` (`hubris_king`, `brain_freeze_zap`, `cheek_explosion`, `soul_exit`, `jaw_drop_shock`, `rage_stubborn`, `dizzy_ko`, `realization_doom`), 10 novas expressões em `B.EYE_EXPRESSIONS` (`bug_eyes`, `cross_eyed`, `smug_brow`, `rage_fire`, `soul_left`, `cry_gush`, `star_hype`, `hypno_spiral`, `freeze_crack`, `deadpan_glare`), 6 `mouthExpr` e emotes (`veinPop`, `bigSweatDrop`, `shockSparks`, `earSteam`, `soulGhost`, `hairShock`, `doomShadow`) + Lua `B.MOON_CARETAS` e `monoclePop`.
- **Cenários 2.5D:** `BS.ENVIRONMENTS` enriquecidos com `bgSky`/`fgProps` + novos presets nativos 5-camadas **`iceCreamParlor`** e **`palateTunnel`**.
