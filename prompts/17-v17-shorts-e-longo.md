# Prompt Mestre V17 — Episódios Ultra-Fluidos (`Shorts 9:16` e `Longo 16:9`)

Use este prompt para criar qualquer novo episódio no padrão **V17 (Zero Cara de IA + Foley Satisfatório + Linguagem Natural)**. Leia `docs/14-v17-fluidez-sfx-linguagem.md` antes.

---

## Parte 1 · Escolha do Modelo pelo Objetivo

1. **Se for Teste de Retenção / Descoberta Rápida / Tema de Choque Direto ➔ Use SHORTS V17 (`9:16`, `38–46 s`, 60 FPS).**
2. **Se for Tema Multi-Camadas / Escalada Temporal / Mistério Profundo ➔ Use LONGO V17 (`16:9`, `4–6 min`, 60 FPS).**

---

## Parte 2 · Regras de Roteiro para TTS (`Charon` = Lua · `Puck` = Bugui)

- **Zero Jargão de Manual na Fala:** Proibido falar *"Lógica Torta"*, *"Falso Alívio"* ou *"Cadeado Nível Seis"* como rótulo artificial. Crie curiosidade e atrito humano real.
- **Grafia Obrigatória:** Escreva sempre **`Bugui`** (para som de `/gi/` duro) e **todos os números por extenso** (*"quatrocentos miligramas"*, *"cento e noventa batimentos"*).
- **SHORTS V17 (6 a 10 micro-turnos ping-pong):**
  - Turno 0 (`0–2.5 s`): Ação já em curso no ápice + dúvida imediata.
  - Turnos intermediários: Alternar entre gabolice/ação física do Bugui (máx. 8 palavras por punch) e revelação visual da Lua dentro do corpo.
  - Turno final: Clímax físico irônico (máx. 1 palavrão leve **se** o choque pedir) + frase de gancho semântico que emenda de volta ao segundo `0.00`.
- **LONGO V17 (4 Estágios do Simulador):**
  - Quebrar em 4 blocos contínuos (~60–90 s cada), sem repetições didáticas vazias; cada bloco tem uma **analogia física animada** e termina numa pergunta que puxa o próximo estágio.

---

## Parte 3 · Checklist Técnico de Direção V17 no `index.html`

1. **Coreografia Pose-a-Pose (`B.choreo`):**
   - Em toda cena com Bugui, anime `x`, `y`, `turn`, `lean`, `lookX`, `handTarget` via `B.choreo(t, [...])` para ele andar, recuar, pegar objetos e reagir com antecipação e smear real.
2. **Regra do 3º Plano (Cutaway Macro):**
   - Nunca faça 3 cenas seguidas só mostrando o Bugui falando no mesmo cenário. No máximo a cada 2 planos, mergulhe 100% dentro do processo (`BP.cam.zoomThrough` + `B.fx.zoomTunnel` na saída da cena anterior).
3. **Câmera Viva e Contraste de Escala:**
   - Use `BP.cam.follow`, `BP.cam.crashZoom`, `BP.cam.whipPan` e `BP.cam.zoomThrough`. Varie escalas (`> 40%` entre cortes) entre Close Extremo, Plano Aberto de ação e Macro Interno.
4. **Foley Satisfatório & Pitch-Scaling (`synth.js` + `audio.mjs`):**
   - Ancore SFX táteis (`can_open`, `gulp`, `fizz`, `plug_snap`, `smear_zip`, `zoom_tunnel`, `ecg_beep`, `power_down`) no frame exato de cada contato ou gesto.
   - Em contagens/escaladas (1, 2, 3, 4...), dispare `bubble_pop` ou `count_tick` com `pitch` crescente (`1.0`, `1.12`, `1.26`, `1.50`).
   - Faça **J-Cut** de `0.15 s` em `zoom_tunnel`/`whoosh` antes do corte visual e abra `80–120 ms` de silêncio (`music.dips`) antes de `bassDrop`/`power_down`.
5. **Safe Zone & Legendas:**
   - Legenda `B.captions(..., { y: 1415, maxWords: 2, size: 66, style: 'center_giant', highlightMode: 'viral' })`, `floorY <= 1365`, topo útil `y >= 198`.
6. **Validação:**
   - `node tools/check.mjs projects/<slug> --v6` (100% das janelas de 6s `>= 40%`, zero quadros parados, loudness `-13.2 LUFS`) + inspeção visual de `snap.mjs` (`--phone`).
