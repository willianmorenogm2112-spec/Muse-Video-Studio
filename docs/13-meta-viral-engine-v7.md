# Motor Meta Viral V7 — Do Tema ao Loop Perfeito (`E Se Bugasse?`)

Guia mestre de produção que aplica o **meta atual de Shorts científicos/explicativos de alta retenção** em **todo o sistema** do `motion-studio-pack`: escolha de tema, empacotamento, letras amarelas de impacto, roteiro *But/Therefore* com *Open-Loop*, câmera dinâmica, raio-X/escala comparativa, foley visceral e QA automatizado.

> Complementa o `docs/12-workflow-v62-roteiro-lipsync.md` (que continua sendo a base obrigatória de micro-turnos ping-pong, lip-sync a 60 FPS e render multi-worker).

---

## 1. Meta de Tema & Empacotamento (Matriz 0–25 pts)

Antes de escrever uma única linha de diálogo, avalie **5 temas candidatos** na tabela abaixo (`engine/templates/docs/shotlist.md`). Só avance com o tema que somar **>= 20/25 pontos**:

| Critério (0–5 pts cada) | O que pontua 5/5 |
|---|---|
| **Risco Corporal / Física Direta** | Algo que atinge o corpo humano ou a sobrevivência do Bugui na hora (g-force, pressão, frio, vácuo, queda, impacto). |
| **Escala Extrema / Quebra de Mito** | Existe um mito popular intuitivo que a física destrói com contraste absurdo (*"pular na hora da queda salva"* -> NÃO!). |
| **Potencial de Raio-X / Processo Interno** | Dá para abrir um objeto ou o corpo por dentro com `BS.props.xrayLens` e `BS.props.bodyVitalHUD`. |
| **Objeção Real / Caso Famoso** | O público já discutiu isso nos comentários ou em filmes (*"E se segurar a barra?"*). |
| **Gancho Amarelo de 2–4 Palavras** | Cabe gigante em `#ffd23f` no frame `0.00` e entrega a aposta no primeiro segundo. |

### Regras de Empacotamento (Packaging)
- **Título (<= 50 caracteres):** Coloque o conflito e a consequência nas **primeiras 4–5 palavras**. Sempre inclua `#Shorts` no final ou na descrição curta. Ex.: `PULAR NO ELEVADOR SALVA? A FÍSICA DIZ NÃO #Shorts`
- **Frame `0.00` (Miniatura do Feed sem Áudio):** Deve ter **texto amarelo gigante (`B.hookBanner`)** + pose de ação/tensão + prop reconhecível já visíveis no primeiro quadro (`instant: true` por padrão, começando em escala >= 0.76 no frame 0).

---

## 2. Meta de Roteiro, Retenção & Open-Loop

### Estrutura Temporal (Alvo Ideal: **35–55 s**)
Na faixa de **35–55 s** (ou < 30 s quando a premissa for ultra-direta), o ritmo evita gordura e favorece **replays completos** sem queda de retenção no meio:

| Janela | Função Dramática | Regra Meta V7 |
|---|---|---|
| **0–2 s** | **Gancho In-Media-Res + Texto Amarelo** | **Zero contexto introdutório.** Áudio e `B.hookBanner` estouram no frame `0.00` com promessa clara ou comparação visual ("NORMAL vs EXTREMO"). |
| **2–10 s** | **Confronto Bugui vs Narrador** | Bugui lança uma solução burra/confiante; Narrador dispara o **"MAS / PORTANTO"** (*But / Therefore*, nunca *"e depois"*). |
| **10–22 s** | **1º Micro-Hook (7–10s) + Raio-X / Escala** | Quebre números secos com **Comparação Ancorada** (*"como 2 elefantes numa maçaneta"* em vez de só *"12 toneladas"*) usando `BS.props.scaleCompare` ou `BS.props.xrayLens`. |
| **22–38 s** | **2º Micro-Hook + Escada da Teimosia** | Bugui dobra a aposta -> consequência física escala -> `BS.props.bodyVitalHUD` entra em modo crítico (`BPM` disparando, `alarm`, `heartbeat`). **Máximo 1 palavrão leve pontual apenas no clímax real.** |
| **38–48 s** | **Colapso + Pausa Dramática + Open-Loop** | Micro-silêncio de `60–100 ms` antes do `bassDrop`/`crunch`. A última frase fecha em **gancho semântico que emenda direto na frase 1** (sem *"curte e comenta"*, *"tchau"* ou corte seco). |

### Checklist de Escrita para Google TTS 3.8 Flash
- Grafia **sempre `Bugui`** no texto enviado ao TTS (para pronunciar com G duro).
- **Números por extenso** no texto falado (`vinte e cinco`, `oitenta quilômetros por hora`).
- Micro-turnos curtos em formato **ping-pong** (`Puck` = Bugui confiante/teimoso; `Charon` = Narrador calmo/irônico) alternando a cada `2.5–5.5 s`.

---

## 3. Meta Visual: Letras Amarelas, Profundidade e Câmera

### Tipografia Amarela de Alta Atração
1. **`B.hookBanner(g, W, H, T, titleYellow, subText, opts)`** (`engine/runtime/bugui_rig.js`)
   - Exibe o gancho principal em `#ffd23f` (com contorno `#090c1d` grosso + sombra sólida) e faixa secundária contrastante.
   - Mantém `instant: true` por padrão (começa em `0.76 + 0.24 * sp` no frame `0.00` para garantir miniatura legível no scroll).
   - `y` padrão em `290` para vertical (`H > W`) ou `140` em widescreen (template usa `y: 270`, respeitando Safe Zone superior >= 192 px).
2. **`B.captions(g, W, H, T, words, opts)` em modo `'viral'` (padrão V7)**
   - Destaca automaticamente números (`\d`), palavras de impacto/risco e termos passados em `opts.yellowWords: [...]` em **amarelo `#ffd23f`** com `1.06x` de pop na palavra ativa dentro da pílula.
   - Use `maxWords: 4` (blocos de 3–5 palavras, 1–2 linhas) acima da Safe Zone inferior (`y: 1390..1440`, mantendo `y >= 1490` livre para UI do YouTube Shorts).
   - Para desativar em cenas específicas, passe `{ highlightMode: 'plain' }`.

### Profundidade 2.5D & Props Explicativos (`bugui_scenes.js` & `bugui_rig.js`)
- **Profundidade multi-plano:** `BS.mats.parallaxDust(g, W, H, T)` atrás + sujeito no meio + `BS.mats.foregroundSilhouette(g, W, H, T)` na frente (`scrollX` com velocidade superior à câmera).
- **Comparação física imediata:** `BS.props.scaleCompare(g, x, y, w, h, T, { labelA, valA, pctA, colA, labelB, valB, pctB, colB, verdict, t0 })`.
- **Estado vital do Bugui:** `BS.props.bodyVitalHUD(g, x, y, T, { bpm, o2, title, critical, rightMetric })`.
- **Visão interna / Raio-X:** `BS.props.xrayLens(g, cx, cy, r, T, innerDrawFn, { scale, color, label })`.
- **Novos modificadores e poses em `B.bugui(g, o)`:**
  - `squashX`, `squashY`, `squash` (deformação com conservação aproximada de volume nos impactos e saltos)
  - `shiver` (tremor de alta frequência em congelamento, pânico ou sobrecarga G)
  - `sweatDrops` (gotículas animadas de esforço/calor)
  - Novas poses: `'point_argue'` (argumentando/apontando teimoso) e `'flail_panic'` (braços agitados em pânico/queda), além das poses clássicas (`'idle'`, `'smug'`, `'confident'`, `'wave'`, `'present'`, `'panic'`, `'dizzy'`, `'shock'`, `'celebrate'`, `'tumble'`, `'splat'`, `'sit'`, `'think'`).
- **Overdrive gráfico:** `B.fx.vignettePulse(g, W, H, T)` (alerta/tensão nas bordas) e `B.fx.speedLines(g, W, H, T)` (velocidade/queda radial ou direcional).
- **Seta corrigida (`D.arrow` em `draw.js`):** Aceita tanto `(g, x1, y1, x2, y2, color, lw, head)` quanto `(g, x1, y1, x2, y2, { color, stroke, lw, head })` com contorno opcional.

### Movimentos de Câmera (`BP.cam` & `BP.motion` em `bugui_presets.js`)
- `BP.cam.snapZoom(g, W, H, T, tHit, { fromZoom, toZoom, fx, fy, spring, rot })` — micro punch-in instantâneo em palavras-chave ou impactos.
- `BP.cam.dolly(g, W, H, T, dur, from, to)` — aproximação/afastamento contínuo motivado entre pontos `(x, y, zoom, rot)`.
- `BP.cam.whipPan(g, W, H, T, tCut, opts)` + `BP.motion.whipStreak(g, W, H, T, tCut, opts)` — chicote de câmera com borrão direcional nas viradas de cenário (`>= 5` enquadramentos alternados e cortes `<= 3.9s`).

---

## 4. Meta de Áudio, Foley & Silêncio Pré-Impacto (`synth.js`)

Além dos SFX já existentes, `engine/runtime/synth.js` possui **5 sínteses determinísticas** pensadas para retenção:
1. **`heartbeat`** — duplo pulso grave (`lub-dub`) para tensão crescente / `bodyVitalHUD` crítico.
2. **`bassDrop`** — impacto sub-grave cinematográfico para viradas de tese e revelações.
3. **`alarm`** — bipe duplo de alerta técnico para falhas mecânicas/físicas.
4. **`crunch`** — estalo/colisão visceral com estalo metálico/osso para impactos.
5. **`rewind`** — fita voltando rápido (`toca ao contrário` para transições de mito vs realidade ou reset de cenário).

**Regra de OURO do impacto:** Abra **60–100 ms de silêncio** (reduza música e ambiente) imediatamente antes de `bassDrop` ou `crunch`. O contraste multiplica a percepção de peso sem estourar o alvo de **`-14 LUFS`**.

---

## 5. Fluxo Prático de Produção V7 & Gates de QA

1. **Scaffold:** `node tools/new.mjs <slug> --preset bugui --dur <seg>`
   - Já cria `voice_envelope.js` com `window.VOICE_FPS = 60;`, `script.json` em 7 micro-turnos ping-pong, `docs/shotlist.md` com Matriz V7 (0–25 pts) e `index.html` com o template V7 completo (`B.hookBanner`, `B.captions` `'viral'`, `scaleCompare`, `bodyVitalHUD`, `xrayLens`, `snapZoom`, `dolly`, `whipPan`, `whipStreak`, `floorY <= 1325`).
2. **TTS Real + Sync Apertado:**
   - Gere no Google AI Studio (`Charon` + `Puck`, `gemini-3.8-flash-tts`) e execute:
   - `python tools/sync_audio.py --narr narrador.wav --bugui bugui.wav --script projects/<slug>/script.json --fps 60 --max-pause 0.18 --keep-pause 0.10 --turn-pause 0.08 --out projects/<slug>`
3. **Stills & Inspeção Visual Obrigatória:**
   - `node tools/snap.mjs projects/<slug> --times 0,1.5,5,12,24,36 --phone`
   - Verifique frame `0.00` (texto amarelo visível!), modo `--phone` (~360px de largura para legibilidade mobile) e colisão zero com a Safe Zone.
4. **Render Paralelo & QA Final:**
   - `node tools/render.mjs projects/<slug> --workers 6`
   - `node tools/check.mjs projects/<slug> --v6`
   - Cheque a emenda do **Open-Loop** com:
     `ffmpeg -stream_loop 1 -i projects/<slug>/out/final.mp4 -t 8 -ss <dur-4> ...` para ouvir e ver a transição do final de volta ao frame `0.00`.

---

## 6. Evolução V8 — Atuação Física, Lua Ativa, Escada 40–48s e Props Diegéticos (Obrigatório nos Próximos Episódios)

Com base na auditoria dos episódios anteriores (`elevador-caindo`, `aviao-porta`, `raio-no-carro`), o runtime V7 foi estendido para o padrão **V8** mantendo compatibilidade retroativa total:

1. **Atuação 3/4, Inclinação de Coluna (`lean`) & IK de Contato Real (`B.bugui`):**
   - `turn` (`-1..1`): rotaciona o rosto e o átomo no peito em perspectiva `3/4` preservando a geometria canônica V4.
   - `lean` (radianos, ex.: `-0.30..+0.30`): inclina o tronco e a cabeça juntos com linha de ação real ao correr, puxar, empurrar ou recuar.
   - `handTarget: [x, y]` / `leftHandTarget: [x, y]` (`handSpace: 'world' | 'local'`, `gripStrain: true`): IK de 2 ossos para a mão do Bugui agarrar fisicamente maçanetas, alavancas, cabos ou objetos da cena com faíscas de esforço.
2. **Estados Físicos no Próprio Corpo (`B.bugui` — *Show, Don't Just Tag*):**
   - `airborne: true`: estado real de queda livre / flutuação no ar com sombra reduzida e pernas chutando.
   - `xrayFlash` (`0..1`): revela o esqueleto piscando por cima do corpo em descargas elétricas ou grandes impactos.
   - `gForceSquish` (`0..1`): achata verticalmente o corpo e puxa as bochechas sob pressão/gravidade extrema.
   - `windBlast` (`-1..1`): linhas de vento, cabelo esticado e inclinação contra ventania.
   - `freezeCrust` (`0..1`) & `charredSmoke` (`0..1`): crosta de gelo congelada nos ombros/cabelo ou fuligem + fumaça após colisões/raios.
3. **Lua Ativa (`B.moon`) — Fora do Cantinho Fixo:**
   - Alternar cantinho superior (`scale ~ 1.0`) com **Close-Ups dramáticos** (`scale >= 1.8`, `rimLight: P.cyan`), **Divisor Diagonal VS** (`B.fx.splitVsBanner`) e props na Lua (`prop: 'glasses' | 'stopwatch' | 'pointer'`, `laserTarget: [tx, ty]` mirando direto no ponto que falha na cena).
4. **Gancho `0.00s–1.80s` em Crise Imediata + Medidor Vivo:**
   - Combinar `B.hookBanner` (`instant: true`) com `B.fx.splitVsBanner` (*"O QUE VOCÊ ACHA vs O QUE ACONTECE"*) ou `B.fx.dangerMeter(g, x, y, pct, T, { valText, label })` já vibrando no vermelho no frame `0.00`.
5. **Props Diegéticos na Cena (`bugui_scenes.js`):**
   - `BS.props.crushingWeight`: bigorna/peso físico esmagando o ponto da cena com setas e rachaduras reais.
   - `BS.props.dimensionRuler`: cota de engenharia tracejada conectando dois pontos reais da cena sem depender só de card isolado.
6. **Roteiro V8 (`40–48s`) — Escada de 3 Tentativas + Micro-Interrupções:**
   - *Tentativa 1 (Mito Clássico)* ➔ *Tentativa 2 ("Jeitinho" Pior Ainda com corte rápido de 1–2 palavras)* ➔ *Clímax Corporal + Regra Real + Open-Loop direto na frase 1*.
7. **Parallax Contínuo a 60 FPS (`BS.mats.foregroundBeams`):**
   - Usar `BS.mats.foregroundBeams(g, W, H, T)` nas bordas mesmo em planos de diálogo para garantir movimento rico sub-frame a `60 FPS` sem bloquear personagem nem legendas.
