# Shotlist & Matriz Viral V7 — __TITLE__ (__W__x__H__ · __DUR__s · __BPM__ BPM)

> **Regra de Ouro:** O usuário (ou revisão de plano) valida a tabela abaixo ANTES de codar. Nenhum plano fica sem mudança visual por mais de `3.5s`.

## Pontuação Rápida do Tema (Alvo >= 20/25)
- **Ameaça Corporal / Física Imediata (0–5):**
- **Comparação de Escala / Quebra de Mito (0–5):**
- **Potencial de Raio-X / Corte Interno (0–5):**
- **Caso Real ou Objeção Polarizadora (0–5):**
- **Gancho Amarelo de 2–4 palavras (0–5):**

## Título, #Hashtags & Gancho Amarelo
- **Título (<= 50 car.):**
- **Texto Amarelo Frame 0 (`B.hookBanner`):**
- **Descrição / Hashtags:** `#Shorts #ESeBugasse #Ciencia ...`
- **Ponte de Loop Infinito (Última frase ➔ 1ª frase):**

## Tabela de Beats (Fala x Plano x Meta Visual x Som)

| # | Tempo | Batimento (T0–T6) | Falante | Fala (por extenso, oral, curta) | Enquadramento / `BS.env` | Meta Visual (`scaleCompare` / `xrayLens` / `bodyVitalHUD`) | Som / Micro-silêncio |
|---|---|---|---|---|---|---|---|
| 1 | 0.0–2.5 | T0 Gancho In-Media-Res | Lua | | Exterior / Macro | `B.hookBanner` amarelo + `snapZoom` | `bassDrop @0.06` |
| 2 | 2.5–5.5 | T1 Gabolice Bugui | Bugui | | ECU / Cabine | `point_argue` + `smug` | `pop` |
| 3 | 5.5–9.0 | T2 Fato Visceral | Lua | | Corte Esquemático | `BS.props.scaleCompare` | `whoosh` + `ding` |
| 4 | ... | T3 Re-Hook (Plano B Pior) | Bugui | | `splitBanter` | Bugui dobra aposta | `rewind` + `zap` |
| 5 | ... | T4 Cascata + Cronômetro | Lua | | `xrayLens` / Contra-plano | `bodyVitalHUD` + `vignettePulse` | `alarm` + `heartbeat` |
| 6 | ... | T5 Clímax + Objeção Real | Bugui | | Clímax / News | 1 palavrão pontual + dúvida do público | `60ms silêncio` ➔ `boom` |
| 7 | ... | T6 Payoff + Open-Loop | Lua | | Macro / Runway | Volta ao gancho sem "tchau" | `chime` |

## Verificações Obrigatórias Pós-Render
- [ ] `node tools/check.mjs projects/__SLUG__ --v6` (100% janelas >= 40%, `-14 LUFS`)
- [ ] Frame `0.00s` tem letra amarela forte visível (`snap --times 0,0.8`)
- [ ] Tiras de lip-sync 8 frames (`snap --strip`) provam boca articulando no Bugui e na Lua
- [ ] Legibilidade em 360px (`snap --phone`) sem colisão entre personagens (`floorY <= 1365`) e `B.captions`
- [ ] Loop `ffmpeg -stream_loop 1` fecha suavemente sem quebra brusca
