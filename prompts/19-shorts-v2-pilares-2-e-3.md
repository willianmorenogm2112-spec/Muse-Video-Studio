# Prompt Mestre V2 — Shorts `9:16` ("Videogame Narrado" · Pilares 2 & 3 · 35–50 s)

Guia prático para roteirizar, dirigir e sincronizar Shorts verticais (`1080×1920`, `60 FPS`) no motor **Pilares 2 & 3** com estética "videogame narrado", visando retenção acima de `70%` e envio de tráfego direto para o vídeo longo correspondente.

---

## 1. Como Criar o Short Pillar V2

```bash
# Pilar 2 ("Quantos X Você Aguenta?" em 40-45 s):
node engine/tools/new.mjs meu-short-pilar2 --preset bugui --format 9:16 --pillar 2 --dur 42 --fps 60

# Pilar 3 ("E Se..." Absurdos & Física Caótica em 40-45 s):
node engine/tools/new.mjs meu-short-pilar3 --preset bugui --format 9:16 --pillar 3 --dur 42 --fps 60
```

> Sem `--pillar`, `new.mjs --preset bugui` continua gerando o template padrão (`project-bugui.html`).

---

## 2. Roteiro Ping-Pong Ultra-Comprimido (6 a 8 Micro-Turnos)

- **Vozes:** Lua (`Charon`) × Bugui (`Puck`), sempre com `Bugui` (grafado correto no texto; `phonetic_dictionary.py` converte automaticamente para o TTS) e números **por extenso**.
- **Frases curtas (`<= 14 palavras`)** e **`overlapMs` negativo (`-120` a `-160 ms`)** em toda interrupção.
- **Arco narrativo em 42 segundos:**
  1. **Turnos `N1` + `B1` (`0–3.2 s` e `3.2–12 s`):** Gancho em 3 batidas nos primeiros `2 s` (Frame `0.00` no flashforward de caos ➔ quebra do senso comum ➔ aposta confiante do Bugui).
  2. **Turno `N2` (`8–12 s`):** Contraste imediato no **Split-Screen Horizontal**: Bugui comemorando em cima × física real explodindo embaixo.
  3. **Turnos `B2` + `N3` (`12–23 s`):** Bugui tenta a gambiarra clássica ➔ som de `record_scratch` + **`Bullet-Time` (`<= 2.5 s`)** ➔ efeito secundário oculto piora tudo.
  4. **Turnos `B3` + `N4` (`23–42 s`):** Pânico (`energy: "panic"`, `speed: 1.08`), `damageLevel: 5.0` no limite exato e último turno fechando em **Open-Loop** (puxa de volta pro segundo `0.00` enquanto `B.pillarV2.loopBridge` pisca no rewind).

---

## 3. Regras Técnicas Obrigatórias de Direção 9:16

- **Safe Zones Invioláveis (`1080×1920`):**
  - `SAFE_TOP = 220`, `SAFE_BOTTOM = 380`, `SAFE_RIGHT = 190` (`x <= 890`), `SAFE_LEFT = 60`.
  - **HUD Único em `(80, 236)`:** Use `B.pillarV2.counterHud` (Pilar 2) ou `B.pillarV2.chronoHud` (Pilar 3). Nunca desenhe tags/elementos por cima da área `(80..436, 236..312)`.
  - **Split-Screen Horizontal (`DS.splitScreenVS`):** Em `9:16`, divide automaticamente no eixo vertical (`topo = O QUE PARECE`, `baixo = DENTRO DO CORPO`); posicione a tag superior à direita (`leftTagX: 685, leftTagY: 274`) para manter o HUD do topo esquerdo 100% livre.
  - **Legendas:** `B.captions(g, WORDS, T, W, H, { style: 'v2_clean', maxWords: 3 })` na faixa exclusiva `SUBTITLE_LANE` (`y: 1320..1460`).
- **Ritmo V6 & Degradação:** Cortes planejados (`Film.cut`) a cada `<= 4 s`, trocas de pose do Bugui a cada `<= 2 s`, `damageLevel` evoluindo continuamente de `0.2` até `5.0`, e **zero palavras banidas** (`NÍVEL 1/2/3`, `TERMO DO CANAL`, CTA longo).

---

## 4. Funil Short ➔ Vídeo Longo ("Vídeo Relacionado")

- Produza o Short **Pilar 2 ou 3** como recorte explosivo ou teste rápido do tema correspondente no vídeo longo `16:9`.
- No YouTube Studio, vincule o episódio longo `16:9` no campo **`Vídeo relacionado`** do Short para transformar retenção vertical de `70%+` em sessões de `8–12 minutos` no canal!
