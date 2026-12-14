# Soluções Registradas para Problemas de Render & Sincronização

Registro vivo de incidentes reais encontrados na produção do *E Se Bugasse?* e do *Motion Studio Pack*, com suas soluções permanentes no código.

---

### 1. Bordas Pretas Durante Câmera Viva / Tremor (`check.mjs: "sem bordas pretas"`)
- **Causa:** Aplicar zoom `< 1.0`, shake ou pan quando o fundo é desenhado exatamente de `(0, 0)` até `(W, H)` expõe pixels vazios pretos nas extremidades.
- **Solução Aplicada:**
  1. Todos os fundos de `bugui_scenes.js` (`BS.env.*`) e `B.fx.sunburst` são pintados com **overscan de -300px a +600px** além de `W` e `H`.
  2. Em `BP.cam.shot`, `tx` e `ty` são limitados matematicamente com `M.clamp` para manter o enquadramento dentro da área segura do overscan.

### 2. Boca Vertical ou Distorcida no Bugui
- **Causa:** Desenhar boca em altura maior que largura ou subir o `cy` em direção ao nariz faz a boca parecer fenda estranha no rosto.
- **Solução Aplicada:** Em `B.bugui()` (`bugui_rig.js`), a boca é travada como **elipse horizontal (`rx > ry`) ancorada em `cy = 34`** abaixo do nariz canônico, com recorte interno (`clip`) para a fileira superior de dentes e língua vermelha na base.

### 3. Erro "Salto de Frame Não Planejado" no `check.mjs`
- **Causa:** Trocar de cena ou acionar wipe/flash repentino altera >12% dos pixels entre dois frames consecutivos e o auditor bloqueia achando que foi bug visual.
- **Solução Aplicada:** Toda mudança intencional de plano/cenário dentro de uma mesma `Film.scene` deve registrar `Film.cut(tempoEmSegundos)`. O início de cada `Film.scene` já registra corte automaticamente no `stage.js`.

### 4. "Bugui" Transcrito Errado pelo Whisper (`"Bug"`, `"Boogie"`, `"Buge"`)
- **Causa:** Modelos STT traduzem ou aproximam o nome próprio "Bugui" para palavras em inglês.
- **Solução Aplicada:**
  1. Nos prompts enviados ao **Google TTS 3.8 Flash**, sempre grafar **`Bugui`** (garante G duro `/gi/`).
  2. No `engine/tools/sync_audio.py`, um filtro de proteção normaliza automaticamente variações fonéticas para `"Bugui"` preservando a pontuação original.

### 5. Texto Vazando em Telas Pequenas (`360px` no Celular)
- **Causa:** Rótulos largos dentro de tags ou cartões com largura fixa estouram a tela.
- **Solução Aplicada:** `B.tag()` mede o texto real e reduz dinamicamente o `fontSize` via `D.fit()`, além de limitar `maxWidth` em `920px` para `1080x1920`.

### 6. Movimento Plano (Apenas 2 Picos Escondendo 30s Lentos)
- **Causa:** Confiar apenas na média global de diferença entre quadros ou usar só respiração lenta por 8–10 segundos seguidos.
- **Solução Aplicada:**
  - `check.mjs --v6` audita **cada janela deslizante de 6s** exigindo $\ge 40\%$ de contraste entre momentos calmos e picos.
  - Alternar planos em `BP.cam.shot()` a cada $\le 4$s e ações em `B.bugui()` a cada $\le 2$s.

### 7. Erro de CORS / `fetch()` em Preview Local (`file://`)
- **Causa:** Abrir `index.html` diretamente no navegador bloqueia `fetch('words.json')` e `<script type="module">`.
- **Solução Aplicada:** Usar exclusivamente `<script src="words.js">` e `<script src="voice_envelope.js">` com scripts IIFE clássicos (`window.WORDS`, `window.VOICE_AMP`).

### 8. Playwright / Dependências Não Encontradas Após Copiar a Pasta
- **Causa:** Copiar apenas os fontes de `motion-studio-pack` pode deixar `engine/node_modules` vazio.
- **Solução Aplicada:** Rodar `cd engine && npm install --no-audit --no-fund` e validar com `node tools/doctor.mjs`. Se o Chromium do sistema (`ms-playwright` ou Chrome) já existir no Windows, `lib.mjs` o reutiliza sem precisar baixar novamente.

### 9. Erros do `faster-whisper` no Windows (`av.open metadata_errors` e `cublas64_12.dll`)
- **Causa:** Passar o caminho do WAV diretamente ao `WhisperModel.transcribe` aciona PyAV (`metadata_errors='ignore'` incompatível) e `compute_type="auto"` tenta carregar CUDA sem DLL `cublas64_12.dll`.
- **Solução Aplicada:** Em `sync_audio.py`, ler WAV nativamente via módulo `wave` + reamostragem linear para array NumPy `float32` 16 kHz e instanciar `WhisperModel(model_name, device="cpu", compute_type="int8")`.

### 10. Assinaturas do Engine (`Film.scene`, `M.sp`, `D.dateCard`, `B.captions`, Emoji Tofu)
- **Causa:** `Film.scene(from, to, (g, t, d) => ...)` fornece o tempo global em `d.T` (não como 4º parâmetro); `M.sp(t - t0, 'snappy')` recebe delta de tempo e nome do preset; `D.dateCard(g, label, t, t0, x, y)` recebe o texto antes de `(t, t0)`; emojis no Canvas viram caixas tofu sem glifo na fonte display.
- **Solução Aplicada:** Extrair `const T = d.T`, posicionar chão dos personagens acima da zona de legenda (`floorY <= 1320`, deitado `<= 1260`), substituir emojis em tags por símbolos compatíveis (`★`, `✓`, `!`) e validar frames com `snap.mjs --strip` e `--phone`.

### 11. Boca Travada (`B.voiceState(T, 0..6)`, `V.moonOpen` inexistente e clamp em `scream/shock`)
- **Causa:** Passar índice de cena no lugar de `fps` (`B.voiceState(T, 1)`), passar `V.moonOpen` quando só havia `V.narratorOpen`, zona morta `open > 0.08` comendo sílabas leves, e `mood: 'scream'/'shock'/'pain'` travando a abertura da boca sem acompanhar o envelope acústico.
- **Solução Aplicada:**
  1. `B.voiceState(T, FPS)` em `bugui_rig.js` passa a auto-corrigir `(!fps || fps < 12)` para `root.VOICE_FPS || 60` e retornar tanto `narratorOpen` quanto o alias `moonOpen`.
  2. `B.bugui()` e `B.moon()` baixam o limiar de fala para `open > 0.04`, modulam sílabas com o envelope real até em `scream`/`shock`/`pain`/`frozen`, e ganham `speechBounce` enquanto falam.
  3. Usar sempre `const V = B.voiceState(T, FPS);` e enviar `open: V.buguiOpen` / `open: V.narratorOpen` em todas as cenas.

### 12. Cores `undefined` (`#000`), `D.arrow` com Objeto e `D.cumulus` Minúscula
- **Causa:** `P.lime` e `P.amber` não existiam em `B.PALETTE`, pintando badges como `"POUSO EM DAEGU"` de preto; passar objeto `{ color, lw }` em `D.arrow` (que espera parâmetros posicionais `(g, x1, y1, x2, y2, color, lw, head)`) também produzia setas pretas; passar `0.55` em `D.cumulus` (onde o 4º argumento é raio em pixels `60..180`) sumia com as nuvens; e `D.arc` não existia em `draw.js`.
- **Solução Aplicada:** Adicionados `lime: '#84cc16'` e `amber: '#f59e0b'` em `B.PALETTE` (`bugui_rig.js`), corrigidas chamadas de `D.arrow` / `D.cumulus` e substituído `D.arc` por `g.arc(...)` nativo em `bugui_scenes.js`.

### 13. TTS com Pausas Mortas + Render CPU Lento em 60 FPS
- **Causa:** Espaços vazios de `0.4–0.8s` entre frases no WAV derrubavam o ritmo; além disso, `render.mjs` capturava PNGs em thread única enquanto `BS.env.airplaneCabin` recalculava gradientes e assentos estáticos em todo frame.
- **Solução Aplicada:**
  1. Adicionado `tighten_segment_silences()` e flags `--max-pause`, `--keep-pause` e `--turn-pause` em `sync_audio.py`, mais exportação de `window.VOICE_FPS`.
  2. Adicionado `getEnvLayer` (cache offscreen estático determinístico) em `bugui_scenes.js` e modo multi-worker `--workers 6` com concatenação lossless em `render.mjs` (`168.3s` para `4104` frames PNG `1080x1920`).

### 14. Colisão de Personagens com Legendas e Repetição de Enquadramento Único
- **Causa:** `floorY` em `1450–1500` invadia `B.captions(..., { y: H - 460 })` e `16/20` beats ficavam presos no mesmo plano aberto da cabine.
- **Solução Aplicada:** Trava de `floorY <= 1365` nos planos verticais com legenda e biblioteca de câmeras/ângulos em `bugui_scenes.js` (`airplaneHandleCloseUp`, `airplaneExterior`, `splitBanter`, `cabinCeilingLowAngle`), alternando `26` beats (`<= 3.93s`) sem repetir o mesmo cenário em sequência longa.
