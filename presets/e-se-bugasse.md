# Preset · E Se Bugasse? (Bugui & Lua — Padrão V6 Melhorado)

**Sensação:** Explainer cômico-científico de altíssima retenção onde o jovem cartoon **Bugui** vive na pele as consequências absurdas de hipóteses físicas/biológicas, enquanto a **Lua Narradora (com monóculo)** explica a ciência rigorosa com sarcasmo elegante.

**Comando rápido:** `node tools/new.mjs <nome> --preset bugui --format 9:16 --dur 45`

---

## Paleta Oficial (`B.PALETTE`)
| Papel | Hex | Uso |
|---|---|---|
| Contorno Canônico | `#1d1b2e` | Contornos de personagens, cards e tags (`lw = 6–8`) |
| Moletom Bugui (Teal) | `#2ec4b6` / `#249e92` | Corpo do Bugui e destaques de ciência |
| Pele / Calça / Cabelo | `#ffd6ba` / `#2d3142` / `#231f38` | Pele e vestuário canônicos |
| Fundo Noturno Base | `#0b0e29` → `#1a1f4b` | Céus noturnos, cards `#14183ef2` |
| Ciência / Ciano | `#22d3ee` / `#38bdf8` | Dados de O₂, medidores, falas da Lua |
| Destaque / Impacto | `#ffd23f` | Selos, tags de gancho, átomo no peito |
| Alerta / Clímax / Bugui | `#ff6b50` / `#ef4444` | Reações de pânico, X vermelho, falas do Bugui |
| Positivo / Alerta Secundário | `#84cc16` (`P.lime`) / `#f59e0b` (`P.amber`) | Pouso/controle seguro, selos de aviso |

> Guia completo de escrita de falas, tabela de beats, lip-sync V6.2 e render paralelo em `docs/12-workflow-v62-roteiro-lipsync.md`.
> Padrão completo **Meta Viral V7** (matriz de tema `0–25 pts`, packaging/títulos, letras amarelas `B.hookBanner`/`B.captions`, Open-Loop, X-Ray/escala, câmera `snapZoom`/`dolly`/`whipPan` e novos SFX) em `docs/13-meta-viral-engine-v7.md` e `prompts/16-meta-viral-v7.md`.

---

## Identidade de Voz & Linguagem (Obrigatório)
- **Vozes Oficiais (Google Gemini 3.8 Flash TTS):**
  - **Narrador / Lua:** Voz `Charon` (tom calmo, elegante, professoral sem ser pedante, irônico e pontual).
  - **Bugui:** Voz `Puck` (energia jovem adulta, confiante, folgado, sarcástico, reativo).
- **Grafia Obrigatória & Números por Extenso nos Roteiros TTS:** Sempre escrever **Bugui** (com `u-i` para G duro `/gi/`) e escrever números/datas por extenso (*onze toneladas*, *cinquenta graus negativos*) para alinhamento preciso e leitura natural.
- **Estilo das Falas & Regra do Palavrão Calibrado:** Frases curtas faladas (7–15 palavras), micro-turnos alternando Lua × Bugui (sem monólogos longos sem corte visual) e atrito cômico constante. Permitido **no máximo 1 palavrão pontual** no vídeo inteiro, reservado exclusivamente ao **clímax de choque físico/existencial do Bugui**.
- **Estrutura Dramática (7 Batimentos):**
  `T0 Gancho In-Media-Res + Aposta Binária (0–3s)` → `T1 Gabolice egoísta do Bugui` → `T2 Dado físico visceral da Lua` → `T3 Re-Hook (Plano B ainda pior nos ~25s)` → `T4 Cascata física com escala/cronômetro` → `T5 Clímax + Objeção real do espectador` → `T6 Virada factual + Volta ao gancho + CTA polarizador`.

---

## Regras Visuais & Padrão V6.2
1. **O Áudio Define a Timeline Sem Silêncios Mortos:** Processe a narração via `python engine/tools/sync_audio.py --fps 60 --max-pause 0.18 --keep-pause 0.10 --turn-pause 0.08`, gere `words.js` e `voice_envelope.js`, e ancore cortes/cues às palavras reais (`at('palavra')`).
2. **Lip-Sync Real & Rig Protegido (`B.voiceState(T, FPS)`, `B.bugui`, `B.moon`):** Chame sempre `const V = B.voiceState(T, FPS);` (nunca passe índice do turno no 2º parâmetro) e passe `open: V.buguiOpen` / `open: V.narratorOpen` em todas as cenas. Nunca redesenhe cabeça/boca do Bugui. Utilize o elenco secundário (`B.scientist`, `B.bystander`).
3. **Janela Deslizante de 6s & Cortes Rápidos:** Cortes `<= 3.9 s` com `Film.cut(t)`, mínimo de 2 eventos reais e contraste `>= 40%` em toda janela de 6 s (`check.mjs --v6`).
4. **Variedade Real de Planos (`>= 5` Cenários/Ângulos):** Alterne macro exterior, ECU detalhe de prop/mão, split-screen de atrito, contra-plano baixo e raio-X esquemático (`BP.cam.shot` com overscan `-300..W+600`), nunca repetindo o mesmo enquadramento por mais de 2 beats seguidos.
5. **Safe Zone Shorts:** Tags a partir de `y >= 210 px`. Personagens em **`floorY <= 1365`** para não colidirem com legendas curtas `B.captions(..., { y: H - 460, maxWords: 4 })`.

---

## Som & Mixagem
- `Film.voice('voice.wav')` + `Film.music({ style:'doc', bpm:105, root:'D', scale:'major', gain:0.24 })`.
- Mix final validado automaticamente em **−14 LUFS** pelo `render.mjs` + `check.mjs`.
