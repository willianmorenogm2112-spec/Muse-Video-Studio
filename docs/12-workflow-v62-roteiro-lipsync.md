# 12 · Workflow Oficial Bugui V6.2 (Roteiro, Falas, Lip-Sync, Enquadramento & Render Paralelo)

Este workflow consolida todas as evoluções de retenção, escrita de falas, sincronização labial, direção de câmera e performance de renderização validadas em `projects/aviao-porta` dentro do `motion-studio-pack`.

---

## Parte 1 · Engenharia de Roteiro & Falas (Máxima Retenção & Humor)

O melhor motor de animação falha se o roteiro for expositivo, lento ou educado demais. Todo episódio do canal **E Se Bugasse?** deve seguir estas **8 Regras de Ouro de Roteiro e Falas**:

### 1. Gancho In-Media-Res + Aposta Binária (0–3 s)
- **Proibido começar com "Você sabia que..." ou aula de física.** Comece no susto ou no ato imprudente já acontecendo e apresente duas consequências extremas logo na 1ª frase.
- *Exemplo aprovado (`aviao-porta`):* *"Se der a louca no Bugui e ele puxar a porta do avião a dez mil metros de altura... ele suga todo mundo pra fora ou só passa a maior vergonha do voo?"*

### 2. Micro-Turnos Tipo Ping-Pong (7 a 10 turnos por Short)
- Evite blocos solitários de 15–20 s sem resposta do outro personagem.
- **Alvo ideal de ritmo:** alternar entre **Lua (`Charon`)** e **Bugui (`Puck`)** a cada **3–10 s** (com cortes visuais ainda mais rápidos, **<= 3.5 s por sub-frase**).
- Em explicações de consequência em cascata (como 3 efeitos seguidos), **cada frase precisa mudar o cenário, o zoom ou a câmera**, e idealmente ter uma micro-reação ou corte do Bugui logo após o dado chocante.

### 3. Escada da Teimosia + Duplo Re-Hook (Retenção aos 25–35 s)
Nunca deixe o Bugui aceitar a derrota fácil. Estruture a dramaturgia em **7 batimentos obrigatórios**:
1. **T0 — Gancho Dual (0–4 s):** Hipótese absurda em ação + aposta ("morre ou passa vergonha?").
2. **T1 — Gabolice Egoísta do Bugui (2.5–4.5 s):** Motivo fútil + excesso de confiança (*"Ah, por favor, Lua! Eu faço supino todo dia, quero só pegar um arzinho fresco!"*).
3. **T2 — Fato Físico Visceral (5–8 s):** A Lua desmonta a bravata com comparação palpável (*"quase zero"* vs *"onze toneladas esmagando essa porta"*).
4. **T3 — Re-Hook: Plano B Ainda Pior (4–6 s):** O Bugui dobra a aposta com uma alternativa mais idiota (*"Onze toneladas?! Tudo bem, então eu quebro a janelinha de acrílico com o cotovelo!"*). Segurar quem ia sair no meio do vídeo.
5. **T4 — Cascata Física com Contagem/Escala (8–11 s):** Efeito dominó em 3 a 4 cortes rápidos (`< 1 s` explosão ➔ `-50 °C` ➔ `15 s` para apagar).
6. **T5 — Clímax Físico + Objeção Real do Espectador (4–5 s):** O Bugui toma o impacto na pele, solta **o único palavrão calibrado do episódio**, e faz a pergunta cética que o público pensaria (*"Mas e aquele cara que abriu a porta na Coreia do Sul?!"*).
7. **T6 — Virada Factual + Volta ao Gancho + CTA Polarizador (6–8 s):** Valida o caso real com o dado científico faltante (*"200 metros da pista, pressão já igual"*), fecha a resposta do gancho (*"aqui em cima nem guindaste abre"*) e termina com pergunta de escolha/opinião curta.

### 4. Oralidade Real, Frases Curtas & Pontuação de Atuação
- **Tamanho da frase:** 7 a 15 palavras por unidade de sentido. Se uma frase tiver 25 palavras, quebre em duas batidas dramáticas.
- **Zero texto de enciclopédia:** Troque *"Em razão do diferencial barométrico externo..."* por *"Lá fora a pressão é quase zero, mas aqui dentro tem ar comprimido."*
- **Química de atrito nas falas:**
  - **Lua (`Charon`):** ironia seca, calma e superior (*"Vai lá, campeão."*, *"Parabéns, gênio."*, *"Sim, em dois mil e vinte e três..."*).
  - **Bugui (`Puck`):** impulsivo, folgado, orgulhoso, defensivo (*"Ah, por favor, Lua!"*, *"Problema resolvido!"*, *"Eu vi no jornal, não era mentira!"*).
- **Palavrão Calibrado (Teto = 1):** Máximo **1** palavrão pontual em todo o vídeo, reservado exclusivamente ao clímax de choque físico. Nunca espalhe palavrões gratuitos em turnos comuns.

### 5. Regras Específicas para Google TTS 3.8 Flash & WhisperX
- **Grafia obrigatória do mascote:** Escreva sempre **`Bugui`** (nunca `Bugi` ou `Bughi`) para forçar `/gi/` duro na pronúncia do TTS.
- **Números e datas por extenso no roteiro:** Escreva *"dez mil metros"*, *"onze toneladas"*, *"cinquenta graus negativos"*, *"dois mil e vinte e três"*. Isso evita leitura robótica de algarismos e melhora o alinhamento sílaba-a-sílaba no `faster-whisper`.
- **Alvo de densidade verbal:** **180–215 palavras/min** (~170–225 palavras totais para **50–68 s** pós-corte de silêncios).
- **Diretriz Vocal para o Gemini TTS:**
  - **Charon (Lua):** *"Português brasileiro natural, ritmo ágil de YouTube Shorts sem pausas longas, tom calmo, irônico e didático, como um narrador sarcástico se divertindo com o erro de um amigo."*
  - **Puck (Bugui):** *"Português brasileiro jovem, expressivo, ritmo rápido e cheio de atitude, alternando confiança exagerada, deboche e pânico súbito."*

### 6. Formato Obrigatório de Roteiro em Tabela de Beats (Antes do Código)
Todo roteiro aprovado deve mapear cada frase a um plano visual concreto antes de gerar código:

| Turno | Falante | Fala (TTS / por extenso) | Enquadramento / Cenário (`BS.env`) | Prop & Ação Física |
|---|---|---|---|---|
| `N1-A` | Lua | *"Se der a louca no Bugui..."* | Exterior (`airplaneExterior`) | Câmera fora do avião entre cúmulos |
| `N1-B` | Lua | *"...e ele puxar a porta..."* | ECU (`airplaneHandleCloseUp`) | Mão tremendo na alavanca + alerta |

---

## Parte 2 · Pipeline Áudio & Lip-Sync (Sem Voz Morta e Sem Boca Travada)

### 1. Compressão Inteligente de Silêncios (`sync_audio.py`)
O TTS frequentemente insere pausas de `0.4s–0.8s` entre frases, derrubando a retenção inicial e criando sensação de vídeo arrastado. Sempre rodar `sync_audio.py` com corte automático de pausas internas e ajuste entre turnos:

```bash
python engine/tools/sync_audio.py --narr narrador.wav --bugui bugui.wav --script script.json --lang pt --model small --fps 60 --max-pause 0.18 --keep-pause 0.10 --turn-pause 0.08 --out projects/<slug>
```

- `tighten_segment_silences()` reduz vácuos internos maiores que `0.18 s` para `0.10 s` com crossfade sem clique e recalcula automaticamente todos os timestamps de palavras e turnos.
- `--turn-pause 0.08` elimina o atraso robótico na troca de falante entre Lua e Bugui.
- `voice_envelope.js` exporta `window.AUDIO_DUR`, `window.VOICE_FPS = 60`, `window.SPEAKER_TURNS` e `window.VOICE_AMP` em 60 FPS reais.

### 2. Contrato de Lip-Sync no HTML (`bugui_rig.js`)
Erro fatal antigo: passar o índice do turno (`0, 1, 2...`) no lugar do FPS para `B.voiceState(T, fps)`, ou passar `V.moonOpen` quando só existia `narratorOpen`. Siga rigorosamente:

1. **FPS obrigatório:** Chame sempre `const V = B.voiceState(T, FPS);` dentro de toda `Film.scene`. (`bugui_rig.js` já auto-corrige `fps < 12` para `VOICE_FPS || 60`, mas mantenha `FPS` explícito).
2. **Passar a abertura nos dois personagens:**
   - Bugui: `open: V.buguiOpen` (ou `V.speaker === 'bugui' ? V.amp : 0`).
   - Lua: `open: V.narratorOpen` (equivalente a `V.moonOpen`).
3. **Articulação mesmo em emoções extremas:** `B.bugui` e `B.moon` agora modulam a boca por envelope acústico (`open > 0.04`) sem congelar durante `mood: 'scream'`, `'shock'`, `'pain'` ou `'frozen'`, além de aplicarem `speechBounce` sutil enquanto falam.

---

## Parte 3 · Direção Visual V6.2 (Variedade Real, Legendas Limpas & Segurança)

### 1. Proibição de Cenário Único Repetido
- **Regra máxima de repetição:** Nunca usar o mesmo enquadramento/cenário em mais de **2 beats seguidos**.
- **Mínimo de 5 ambientes/ângulos distintos por Short**, alternando obrigatoriamente entre:
  1. **Plano Macro / Exterior** (`airplaneExterior`, céu e escala real) — ótimo para o segundo `0.00` e o payoff;
  2. **Close Extremo / Inserto (ECU)** (`airplaneHandleCloseUp`, mão no prop, manômetro, termômetro);
  3. **Split-Screen de Atrito** (`splitBanter`, Bugui embaixo vs Lua em cima) — ideal para discussões rápidas e re-hooks;
  4. **Contra-Plano / Ângulo Dramático** (`cabinCeilingLowAngle`, câmera baixa olhando pro teto);
  5. **Esquemático / Corte Raio-X** (`airplaneCrossSection`, `runwayLanding`, vetores e dados físicos animados).

### 2. Cadência Rígida de Cortes & Janela Deslizante de 6s
- Todo plano dura entre **`1.5 s` e `3.9 s`** (teto absoluto `< 4.0 s`).
- Registre cada troca seca de plano com `Film.cut(tempo)` para que `check.mjs` não acuse salto não planejado e `SFX` (`whoosh`, `hit`, `boom`, `zap`, `pop`) entrem exatamente na palavra/corte.
- Mude pose, olhar (`lookX`, `lookY`), prop físico e texto diegético a cada beat para garantir **>= 40% de contraste de movimento em 100% das janelas de 6s** no `check.mjs --v6`.

### 3. Safe Zone Vertical, Paleta & Assinaturas do Motor
- **Chão dos personagens vs Legendas:** Com `B.captions(g, W, H, T, WORDS, { y: H - 460, maxWords: 4, showSpeaker: true })` (`y = 1460`), posicione o piso normal dos personagens em **`floorY <= 1365`** (`1260` quando deitado/caído) para pés e texto nunca colidirem.
- **Tags superiores:** Sempre abaixo da área crítica superior (`y >= 210 px`), deixando os **22% inferiores livres** para a UI do YouTube Shorts/Reels.
- **Paleta completa (`B.PALETTE`):** Use `P.lime`, `P.amber`, `P.cyan`, `P.coral`, `P.yellow`, `P.red`, `P.green`. Nunca referencie uma cor inexistente (`undefined` cai em preto `#000`).
- **Assinaturas exatas de `draw.js`:**
  - `D.arrow(g, x1, y1, x2, y2, color, lw, head)` — **nunca** passar objeto `{}` no 6º argumento.
  - `D.cumulus(g, x, y, r, alpha)` — o 4º argumento é o **raio em pixels** (ex.: `60..180`), nunca escala decimal (`0.55`).
  - Em gráficos de arco no Canvas, use `g.beginPath(); g.arc(...)` nativo (não existe `D.arc`).
- **Cache Offscreen Determinístico (`getEnvLayer`):** Em novos cenários de `bugui_scenes.js`, pinte fundo estático (céu, paredes, assentos sem movimento) uma única vez em `canvas` offscreen via `getEnvLayer(key, W+600, H+600, drawFn)` e só redesenhe por frame o que se move (nuvens, ponteiros, alarmes, pessoas). Mantém `seek(t)` 100% puro e acelera o render CPU em várias vezes.

---

## Parte 4 · Portões Rápidos de Render Paralelo & QA Visual

Sempre executar a partir da pasta `engine/`:

1. **Validação rápida de script/erros e duração antes de renderizar:**
   ```bash
   node tools/check.mjs projects/<slug> --v6 --quick
   ```
2. **Stills + Conferência de Lip-Sync & Enquadramento (antes do MP4):**
   ```bash
   node tools/snap.mjs projects/<slug> --every 2.5
   node tools/snap.mjs projects/<slug> --strip 11.45 --n 8
   ```
   Abra `out/review/contact.png` e a tira com `read_file` para checar textos, cores, contraste e abertura de boca real frame a frame.
3. **Render Paralelo Multi-Worker (`6 workers` em CPU 12-core):**
   - Teste rápido de ritmo: `node tools/render.mjs projects/<slug> --fast --workers 6`
   - Master final 60 FPS PNG lossless + mixagem `-14 LUFS`:
     ```bash
     node tools/render.mjs projects/<slug> --workers 6
     ```
4. **Portão Final Inegociável (`--v6` + `ffprobe` + Folha de Contato do MP4):**
   ```bash
   node tools/check.mjs projects/<slug> --v6
   ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,sample_rate,channels -show_entries format=duration,size,bit_rate -of default=noprint_wrappers=1 ../projects/<slug>/out/final.mp4
   ffmpeg -y -i ../projects/<slug>/out/final.mp4 -vf "fps=0.55,scale=320:-1,tile=6x6" -frames:v 1 ../projects/<slug>/out/review/final_contact.png
   ```
   - Exige: **11/11 checks verdes**, **100% das janelas de 6s >= 40%**, **loudness `-14 LUFS (±1.5)`**, e inspeção visual da folha de contato + tiras de lip-sync do MP4 final comprovando boca viva tanto no Bugui quanto na Lua.
