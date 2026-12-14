# Padrão V17 — Fluidez Pose-a-Pose, SFX Satisfatórios & Nova Linguagem (Shorts + Longo)

Este guia define a evolução **V17** do motor `motion-studio-pack`, criada para eliminar definitivamente o aspecto de *"personagem estátua com zoom"* ou *"cara de vídeo feito por IA"* nos episódios do canal **E Se Bugasse?**.

---

## 1. Os 6 Pilares da Fluidez Orgânica ("Zero Cara de IA")

1. **Pose-a-Pose com Antecipação + Overshoot (`B.choreo` & `M.anticipation`):**
   - Nunca interpolar de forma linear nem deixar o braço/corpo balançando em `Math.sin` eterno.
   - Use **`B.choreo(t, keyframes)`** em toda cena com o Bugui: antes de pegar uma lata, pular ou recuar, o personagem **recua levemente (`ant: 0.16`)**, dispara o movimento rápido com **Smear de Velocidade** automático (`smear`), **passa do ponto (overshoot)** e **assenta com peso**.
2. **Deslocamento Real no Palco (Proibido Personagem Cravado):**
   - O Bugui precisa **andar, recuar, tropeçar, agachar ou entrar/sair do quadro** ao longo dos beats. `B.choreo` detecta `velX` automaticamente e alterna pernas (`walk`/`run`) e inclinação (`lean`).
   - Use **`BP.cam.follow(g, W, H, pose.x, ...)`** para a câmera respirar e acompanhar o personagem sem parecer presa num tripé.
3. **Mãos Articuladas & Follow-Through Secundário:**
   - As mãos do `B.bugui` agora assumem automaticamente dedos expressivos (`grip`, `point`, `panic`, `pinch`, `fist`, `open`) — **zero mão bolinha** genérica.
   - Os **cordões do moletom** e o **topete** atrasam `3–5 frames` atrás de `velX`/`velY`, e os olhos fazem **sacadas rápidas (`M.saccade`)** com piscadas assimétricas (`M.blink`).
4. **Regra do 3º Plano: "Saia da Frente da Ciência" (Cutaways Macro Puros):**
   - A cada **2 planos** com o Bugui em tela, o **3º plano DEVE mergulhar 100% dentro do fenômeno** (sem o Bugui plantado na frente): sinapses, receptores celulares, válvulas cardíacas, pressão hidráulica ou visão em 1ª pessoa (POV).
5. **Zoom-Through & Crash-Zoom (`BP.cam.zoomThrough` / `BP.cam.crashZoom` + `B.fx.zoomTunnel`):**
   - Ao entrar num órgão/objeto, puxe o zoom exponencialmente nos últimos `0.30 s` com `BP.cam.zoomThrough` + `B.fx.zoomTunnel` + som `zoom_tunnel` em pre-lap de `0.15 s`.
   - Use **contraste radical de escala** no corte (`>= 40%`): *Close extremo nos olhos ➔ Plano aberto de reação corporal ➔ Macro celular interno*.
6. **Menos Caixas de PowerPoint, Mais Dado Diegético (`B.fx.floatingStat` / `kineticWordPop`):**
   - Reduza `B.card` retangulares pesados. Anexe números diretamente no alvo (`B.fx.floatingStat(..., { target: [x, y] })`) ou dispare palavras soltas elásticas no pico da fala (`B.fx.kineticWordPop`).

---

## 2. Engenharia de SFX Satisfatórios ("Ear Candy" & Foley Tátil)

Som não serve apenas para sublinhar cortes secos (`boom`/`whoosh`). O motor V17 combina **Synth + Foley WAV 48kHz (`engine/assets/sfx/`) + Pitch-Scaling por cue** em `audio.mjs`:

| Categoria | Tipos de Cue (`Film.cue`) | Como usar para Momento Satisfatório |
|---|---|---|
| **Tátil / Objeto** | `can_open`, `gulp`, `fizz`, `plug_snap` | Sempre ancore no frame exato de contato físico (`lacre estala ➔ gás assobia ➔ gole borbulhante ➔ plugue trava`). |
| **Escala Musical (`pitch`)** | `bubble_pop`, `count_tick`, `ding` | Passe `{ pitch: 1.0 }`, `{ pitch: 1.12 }`, `{ pitch: 1.26 }`, `{ pitch: 1.50 }` em contagens (`1, 2, 3, 4 latas!`) para gerar prazer dopamínico progressivo. |
| **Fluidez de Movimento** | `smear_zip`, `whoosh`, `swish` | Sincronize `smear_zip` com o pico de velocidade do `B.choreo` ou `BP.cam.crashZoom`. |
| **Transição Visceral (J-Cut)** | `zoom_tunnel`, `riser` | Inicie `0.15–0.25 s` **antes** do corte visual (`zoomThrough`) para colar o olho e o ouvido do espectador. |
| **Biologia & Clímax** | `ecg_beep`, `heartbeat`, `power_down`, `bassDrop` | Use `ecg_beep` acompanhando o `bpm` da tela (`pitch` subindo `1.0 -> 1.4`) e corte música/ambiente por `80–140 ms` (`music.dips`) antes de `bassDrop` ou `power_down`. |

---

## 3. Dois Modelos de Linguagem Separados (Shorts V17 vs. Vídeo Longo V17)

**Regra Inegociável:** **NUNCA** anuncie jargões de engenharia de roteiro na boca dos personagens (proibido falar *"Lógica Torta #1"*, *"Falso Alívio"*, *"Cadeado Nível 6"* como quem lê um manual técnico). A retenção deve ser **sentida na narrativa**.

### A. Modelo SHORTS V17 (`9:16` · `35–48 s` · Conversa de Alta Tensão)
- **Tom:** Diálogo vivo, humano e ácido — parece dois amigos discutindo uma aposta perigosa, nunca aula expositiva.
- **Frases:** Curtas, orais e diretas (**4 a 9 palavras** por unidade), com interrupções rápidas do Bugui no meio da frase.
- **Arco em 4 Movimentos:**
  1. **0–2.5 s (Choque + Ação já rolando):** Começa no gesto físico concreto (*"Quarta lata de energético seguida, Bugui? Tu tá querendo travar o coração?!"*).
  2. **2.5–12 s (Promessa da Virada + Mito Cotidiano):** Bugui dá uma desculpa que todo espectador pensa (*"Relaxa, Lua! Me dá só mais foco!"*), já abrindo a lata com SFX tátil.
  3. **12–30 s (Mergulho Microscópico + Escalada em 3 Degraus):** Câmera entra dentro do corpo em cortes macro (`Zoom-Through`): *Adenosina travada ➔ Adrenalina + Coração disparando ➔ O limite exato em miligramas (`400 mg`)*. Bugui passa do *"superpoder"* ao tremor real com frases curtas (*"Tô enxergando o som!"*).
  4. **30–45 s (Consequência Irônica / Crash + Loop Inconclusivo):** O efeito cobra a conta (*crash* / taquicardia), **no máximo 1 palavrão pontual se o clímax pedir**, e a última frase emenda **sem despedida fria** direto no gancho do frame 0.

### B. Modelo VÍDEO LONGO V17 (`16:9` · `4–8 min` · "Simulador em 4 Estágios")
- **Tom:** Documentário animado imersivo estilo *Kurzgesagt* + teste experimental de dupla (*MythBusters*). Respiro para explicar *por quê* através de **analogias visuais concretas** que ganham vida no cenário.
- **Ritmo:** Em vez de picotar a mesma sala 80 vezes a cada 2s, alternar:
  - **Planos vivos de 3.0–5.0 s** onde a câmera **viaja** pelo fenômeno (`dolly`, `follow`, `zoomThrough`) e a cena **muda por dentro** em 2–3 sub-eventos contínuos.
  - **4 Estágios Progressivos:** *Estágio 1 (A Dose "Inofensiva" & O Erro Comum)* ➔ *Estágio 2 (Invasão Interna — Bloqueio Químico)* ➔ *Estágio 3 (Zona Vermelha & Efeito Rebote)* ➔ *Estágio 4 (O Limite Biológico Real & Como Resolver Certo)*.
- **Encerramento (Ponte de Maratona):** Em vez de *"tchau pessoal"*, a última cena abre a curiosidade do próximo experimento na Tela Final (`B.long16x9.nextEpisodeBridge`).


---

## 4. Padrão Cromático V17.2 — Direção de Cor Cel-Animated & Alto Contraste

Para evitar fundos escuros "lodo" que apagam o cabelo (`#231f38`) e o contorno (`#1d1b2e`) do Bugui ou reduzem legibilidade no celular:

1. **Regra "Zero Escuro-no-Escuro" na Silhueta do Bugui**:
   - Fundos atrás do personagem usam gradientes luminosos com valor claro/médio e **backlight suave atrás da silhueta** (`BS.env.energyStore9x16` usa cobalto-turquesa `#1e3a8a → #0891b2` no estado normal, pôr-do-sol âmbar-coral `#9a3412 → #ef4444` no calor e índigo-violeta `#311068 → #6d28d9` no crash de adenosina).
   - Props atrás do personagem que tocam o contorno usam materiais claros/prateados (`#e2e8f0` na geladeira frost-silver) em vez de cinza/azul quase pretos.
2. **Harmonias Complementares por Mundo Macro**:
   - **Loja / Calor (`energyStore9x16`)**: frio ciano-cobalto no gancho → âmbar-coral + amarelo `#fde047` na sobrecarga → violeta crepuscular no crash (`crash: 0..1`).
   - **Sinapse Neural (`adenosineSynapse9x16`)**: índigo-violeta luminoso + adenosina rosa/magenta (`SONO`) × tampas de cafeína verde-lima/ouro (`CAF`) com bordas contrastantes.
   - **Macro Cardíaco (`heartPumpMacro9x16`)**: fundo royal-índigo/berry com coração coral vibrante (`#fb7185`) e traço ECG ciano-neon (`#22d3ee`) / ouro (`#fde047`), garantindo leitura imediata sem vermelho-sobre-bordô.
3. **Coesão de Luz Ambiente (`envTint` / `envTintAmt`) & `faceHeat` Calibrado**:
   - Passar `envTint` alinhado à cor dominante da cena com `envTintAmt` suave (`0.12` a `0.18`) em `B.bugui(...)` para integrar pele e roupa ao ambiente sem chapar o personagem.
   - Limitar `faceHeat` a **`<= 0.50`** (`0.38–0.48` em close/clímax) para criar rubor quente legível sem transformar o rosto inteiro em vermelho sólido contra fundos quentes.
