# Prompt Mestre V2 — Vídeos Longos `16:9` ("Videogame Narrado" · Pilares 2 & 3 · 8–12 Min)

Guia prático e template de engenharia narrativa + direção Studio V2 para criar episódios longos de **alta retenção (`50%+`)** em `1920x1080` (`60 FPS`).

---

## 1. Como Criar o Projeto Longo V2

```bash
# Pilar 2 ("Quantos X Você Aguenta?"):
node engine/tools/new.mjs meu-episodio-longo --preset bugui --format 16:9 --pillar 2 --dur 540 --fps 60

# Pilar 3 ("E Se..." Absurdos & Física Caótica):
node engine/tools/new.mjs meu-episodio-longo --preset bugui --format 16:9 --pillar 3 --dur 540 --fps 60
```

---

## 2. Estrutura Dramática Adaptada & Melhorada (Anti-Queda de Meio de Vídeo)

### A) Engenharia do Gancho em 3 Batidas (`0:00` a `0:20`)
1. **Frame `0.00` no Caos (Flashforward):** Comece já com o Bugui no ápice visual (`damageLevel: 3.8..4.5`, `traumaShake` exponencial, `bassDrop` ou `record_scratch`). Proibido cumprimentar ou apresentar o canal.
2. **Quebra do Senso Comum:** Desmonte imediatamente a resposta óbvia (*"Quase todo mundo acha que o limite tá em X. Errado — na metade do caminho acontece Y"*).
3. **Promessa da Escala:** Crave a régua completa da simulação (*"Hoje vamos testar no Bugui da dose 1 até o limite exato, miligrama por miligrama"*).

---

### B) Motor A — Pilar 2: *"Quantos X Você Aguenta?"* (Escada de 5 Estágios + Twist Central)
- **HUD Único:** `B.longV2.counterHud(g, 100, 82, { icon, count, unit, bpm, dangerPct, popT, T })`.
- **Estágio 1 (`0:20 – 2:00`) — Zona Segura (`damageLevel: 0.0 -> 1.0`, Marcha 1):** Doses iniciais, Bugui confiante achando fácil; a Lua mostra o primeiro ajuste silencioso do corpo.
- **Estágio 2 (`2:00 – 3:45`) — O Falso Alívio / Euforia (`damageLevel: 1.2 -> 2.2`, Marcha 1 -> 2):** Bugui sente pico de energia/foco ou alívio enganoso (`DS.splitScreenVS`: festa por fora × sobrecarga começando por dentro).
- **Estágio 3 (`3:45 – 5:45`) — O Twist da Curva Dupla + Gambiarra do Bugui (`damageLevel: 2.5 -> 3.6`, Marcha 2):**
  - *Melhoria Anti-Previsibilidade:* Não suba apenas em linha reta! Introduza o **efeito oculto secundário** (ex.: meia-vida acumulada, queda osmótica de sódio, rebote térmico) **e** faça o Bugui tentar a **gambiarra clássica que todo mundo tenta em casa** (*beber água pra diluir, tomar banho gelado, correr pra suar*) — cortando seco com `record_scratch` + `CameraRig.bulletTime` para mostrar por que a gambiarra acelera o colapso!
- **Estágio 4 (`5:45 – 7:45`) — Ponto Sem Volta (`damageLevel: 3.8 -> 4.6`, Marcha 3):** Corte seco de música (`320ms`), entra `body_pulse` + `tinnitus` sutil, mergulho microscópico (`BS.science`) nos órgãos no limite.
- **Estágio 5 (`7:45 – Fim`) — O Limite Exato + Ponte de Sessão de 5s (`damageLevel: 5.0`):** Crave o número real com rigor científico, mostre a distinção entre risco real vs. mito exagerado, e nos últimos **5 segundos** entre direto em `B.longV2.endBridgeCard` puxando a próxima loucura adjacente!

---

### C) Motor B — Pilar 3: *"E Se..." Absurdos & Física Caótica* (Dominó Cronológico + Dupla Escala)
- **HUD Único:** `B.longV2.chronoHud(g, 100, 82, { timeLabel, metricLabel, dangerPct, T })`.
- **Bloco 1 (`0:20 – 2:00`) — Hollywood vs. Física Real (`DS.splitScreenVS`, Marcha 1):** Mostre em paralelo a cena clássica de cinema × o que as leis da termodinâmica/inércia/pressão realmente fazem no segundo `00:00.1s`.
- **Bloco 2 (`2:00 – 5:15`) — Efeito Dominó em Dupla Escala (`00:01s -> 00:15s -> 01:00m`, Marcha 2):**
  - *Melhoria Anti-Monotonia:* A cada salto do cronômetro, alterne entre **Escala Micro (dentro do corpo do Bugui)** e **Escala Macro (a rua/cidade/planeta ao redor reagindo)**.
- **Bloco 3 (`5:15 – 7:30`) — "E Se o Bugui Tentasse Burlar?" (`damageLevel: 3.5 -> 4.8`, `CameraRig.bulletTime`, Marcha 3):** Bugui inventa uma proteção aparentemente genial (pular no último segundo, usar traje improvisado, segurar o fôlego). Congela em *Bullet-Time*, a Lua calcula o impacto e solta o desastre 10× pior!
- **Bloco 4 (`7:30 – Fim`) — O Desfecho em `24:00h` + Ponte de Sessão de 5s (`B.longV2.endBridgeCard`).**

---

## 3. Regras de Ouro de Câmera, Som & Thumbnail `16:9`

- **Troca de Estímulo a cada `8s–15s`:** Alterne continuamente entre *Plano de Atuação 2.5D*, *Split-Screen*, *ZoomDive Microscópico* e *Bullet-Time Analítico*.
- **L-Cut / J-Cut & Timing Cômico:** Use `overlapMs: -120` a `-160` nas interrupções do `script.json`, dispare o SFX do próximo ambiente `0.15s` antes do corte visual (`CameraRig.cueTransition`), e use `record_scratch` + silêncio seco quando o Bugui falar besteira confiante.
- **Thumbnail `16:9` (Regra dos 3 Elementos):**
  1. **Expressão Extrema do Bugui** ocupando `40%–50%` do quadro (olhos arregalados, suando/congelando/flutuando).
  2. **Objeto/Ameaça em Escala Exagerada** com contraste cromático quente × frio.
  3. **Texto Curto (`0 a 3 palavras`) que NÃO repete o título:** Ex.: `LATA 14?!`, `NÃO AFUNDA!`, `6 LITROS = FIM`.
